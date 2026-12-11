using Microsoft.AspNetCore.Identity;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using TRPGHelper.Api.Contracts;
using TRPGHelper.Api.Extensions;
using TRPGHelper.Api.Services;
using TRPGHelper.Domain.Entities;
using TRPGHelper.Infrastructure.Auth;
using TRPGHelper.Infrastructure.Data;

namespace TRPGHelper.Api.Endpoints;

public static class AuthEndpoints
{
    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var anonymous = app.MapGroup("/api/auth")
            .WithTags("Auth")
            .AllowAnonymous();

        anonymous.MapPost("/register", RegisterAccountAsync);
        anonymous.MapPost("/login", LoginWithPasswordAsync);

        var authorized = app.MapGroup("/api/auth")
            .WithTags("Auth")
            .RequireAuthorization();

        authorized.MapGet("/me", GetMeAsync)
            .WithName("GetCurrentUser")
            .WithSummary("当前用户资料");

        authorized.MapPut("/me", UpdateMeAsync)
            .WithName("UpdateCurrentUser")
            .WithSummary("更新昵称 / 头像");

        return app;
    }

    private static async Task<IResult> RegisterAccountAsync(
        AccountRequest request,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        JwtTokenService jwt,
        CancellationToken cancellationToken)
    {
        var name = request.AccountName?.Trim();
        if (name is not { Length: >= 3 and <= 32 }
            || !name.All(c => char.IsAsciiLetterOrDigit(c) || c == '_'))
        {
            return Results.Problem("账号需为 3–32 位字母、数字或下划线。", statusCode: 400);
        }

        if (request.Password is not { Length: >= 8 and <= 128 } || string.IsNullOrWhiteSpace(request.Password))
        {
            return Results.Problem("密码需为 8–128 个字符，且不能全为空格。", statusCode: 400);
        }

        var user = new User { AccountName = name, NickName = name };
        user.PasswordHash = hasher.HashPassword(user, request.Password);
        db.Users.Add(user);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is SqliteException { SqliteExtendedErrorCode: 2067 })
        {
            return Results.Problem("这个账号已被使用。", statusCode: 409);
        }

        return await BuildLoginResponseAsync(user, db, jwt, cancellationToken);
    }

    private static async Task<IResult> LoginWithPasswordAsync(
        AccountRequest request,
        AppDbContext db,
        IPasswordHasher<User> hasher,
        JwtTokenService jwt,
        CancellationToken cancellationToken)
    {
        var name = request.AccountName?.Trim();
        if (name is not { Length: >= 3 and <= 32 } || request.Password is not { Length: >= 8 and <= 128 })
        {
            return Results.Problem("账号或密码错误。", statusCode: 401);
        }

        var user = await db.Users.SingleOrDefaultAsync(u => u.AccountName == name, cancellationToken);
        var result = user?.PasswordHash is string hash
            ? hasher.VerifyHashedPassword(user, hash, request.Password)
            : PasswordVerificationResult.Failed;
        if (user is null || result == PasswordVerificationResult.Failed)
        {
            return Results.Problem("账号或密码错误。", statusCode: 401);
        }

        if (result == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = hasher.HashPassword(user, request.Password);
        }

        user.LastLoginAt = DateTime.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return await BuildLoginResponseAsync(user, db, jwt, cancellationToken);
    }

    private static async Task<IResult> GetMeAsync(
        AppDbContext db,
        System.Security.Claims.ClaimsPrincipal principal,
        CancellationToken cancellationToken)
    {
        var user = await db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == principal.GetUserId(), cancellationToken);

        if (user is null)
        {
            return Results.NotFound();
        }

        var (total, highestLevel) = await UserStats.GetAsync(db, user.Id, cancellationToken);
        return Results.Ok(Mappings.ToUserDto(user, total, highestLevel));
    }

    private static async Task<IResult> UpdateMeAsync(
        UpdateProfileRequest request,
        AppDbContext db,
        System.Security.Claims.ClaimsPrincipal principal,
        CancellationToken cancellationToken)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == principal.GetUserId(), cancellationToken);
        if (user is null)
        {
            return Results.NotFound();
        }

        var nickName = NormalizeNickName(request.NickName);
        if (nickName is null)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["nickName"] = ["昵称不能为空，最多 32 个字符。"],
            });
        }

        user.NickName = nickName;
        if (request.AvatarUrl is not null)
        {
            user.AvatarUrl = string.IsNullOrWhiteSpace(request.AvatarUrl) ? null : request.AvatarUrl.Trim();
        }

        await db.SaveChangesAsync(cancellationToken);

        var (total, highestLevel) = await UserStats.GetAsync(db, user.Id, cancellationToken);
        return Results.Ok(Mappings.ToUserDto(user, total, highestLevel));
    }

    private static async Task<IResult> BuildLoginResponseAsync(
        User user,
        AppDbContext db,
        JwtTokenService jwt,
        CancellationToken cancellationToken)
    {
        var (total, highestLevel) = await UserStats.GetAsync(db, user.Id, cancellationToken);
        var (token, expiresAt) = jwt.CreateToken(user);
        return Results.Ok(new LoginResponse(token, expiresAt, Mappings.ToUserDto(user, total, highestLevel)));
    }

    private static string? NormalizeNickName(string? nickName)
    {
        if (string.IsNullOrWhiteSpace(nickName))
        {
            return null;
        }

        var trimmed = nickName.Trim();
        return trimmed.Length <= 32 ? trimmed : null;
    }
}
