using System.Security.Claims;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using TRPGHelper.Api.Extensions;
using TRPGHelper.Domain.Entities;
using TRPGHelper.Infrastructure.Data;

namespace TRPGHelper.Api.Endpoints;

public static class KeeperEndpoints
{
    public record WriteRequest(int Revision, JsonElement Document);

    public static void MapKeeperEndpoints(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api/keeper").RequireAuthorization().WithTags("Keeper");
        api.MapGet("/workspace", async (AppDbContext db, ClaimsPrincipal user, CancellationToken ct) =>
        {
            var workspace = await db.KeeperWorkspaces.AsNoTracking()
                .SingleOrDefaultAsync(row => row.OwnerId == user.GetUserId(), ct);
            return workspace is null
                ? Results.NoContent()
                : Results.Ok(new { workspace.Revision, document = JsonSerializer.Deserialize<JsonElement>(workspace.Document) });
        });
        api.MapPut("/workspace", Save);
        api.MapGet("/media/{id:guid}/{part:int}", async (Guid id, int part, AppDbContext db,
            ClaimsPrincipal user, CancellationToken ct) =>
        {
            var row = await db.KeeperMedia.FindAsync([user.GetUserId(), id, part], ct);
            return row is null ? Results.NotFound() : Results.Bytes(row.Data);
        });
        // Immutable chunks keep large audio out of the frequently updated workspace.
        api.MapPut("/media/{id:guid}/{part:int}", async (Guid id, int part, HttpRequest request,
            AppDbContext db, ClaimsPrincipal user, CancellationToken ct) =>
        {
            if (part is < 0 or >= 128 || request.ContentLength is not (> 0 and <= 524288))
                return Results.BadRequest();
            var bytes = new byte[request.ContentLength.Value];
            await request.Body.ReadExactlyAsync(bytes, ct);
            var owner = user.GetUserId();
            var previous = await db.KeeperMedia.FindAsync([owner, id, part], ct);
            if (previous is not null)
                return previous.Data.SequenceEqual(bytes) ? Results.NoContent() : Results.Conflict();
            db.KeeperMedia.Add(new KeeperMediaPart { OwnerId = owner, AssetId = id, Part = part, Data = bytes });
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });
    }

    private static async Task<IResult> Save(WriteRequest request, AppDbContext db, ClaimsPrincipal user, CancellationToken ct)
    {
        var doc = request.Document;
        if (doc.ValueKind != JsonValueKind.Object || !doc.TryGetProperty("books", out var books)
            || books.ValueKind != JsonValueKind.Array || !doc.TryGetProperty("runs", out var runs)
            || runs.ValueKind != JsonValueKind.Array)
            return Results.BadRequest();
        var owner = user.GetUserId();
        var row = await db.KeeperWorkspaces.FindAsync([owner], ct);
        if ((row?.Revision ?? 0) != request.Revision) return Results.Conflict();
        if (row is null)
        {
            row = new KeeperWorkspace { OwnerId = owner, Document = doc.GetRawText() };
            db.KeeperWorkspaces.Add(row);
        }
        else row.Document = doc.GetRawText();
        row.Revision++;
        try
        {
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { row.Revision });
        }
        catch (DbUpdateConcurrencyException) { return Results.Conflict(); }
        catch (DbUpdateException ex) when (ex.InnerException is SqliteException { SqliteExtendedErrorCode: 1555 })
        {
            return Results.Conflict();
        }
    }
}
