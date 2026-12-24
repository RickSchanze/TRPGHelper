using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TRPGHelper.Api.Contracts;
using TRPGHelper.Api.Extensions;
using TRPGHelper.Domain.Entities;
using TRPGHelper.Domain.Enums;
using TRPGHelper.Infrastructure.Data;

namespace TRPGHelper.Api.Endpoints;

internal static class AdminCharacters
{
    private static readonly string[] Classic = ["谨慎法术", "远程法术", "强效法术", "延效法术", "升阶法术", "瞬发法术", "精妙法术", "孪生法术"];
    private static readonly string[] Revised = [.. Classic, "追踪法术", "转化法术"];

    public static void MapAdminCharacters(this RouteGroupBuilder group)
    {
        group.MapGet("/characters", ListAsync);
        group.MapGet("/characters/{id:guid}", GetAsync);
        group.MapPut("/characters/{id:guid}", SaveAsync);
    }

    private static async Task<IResult> ListAsync(AppDbContext db, string? keyword, CancellationToken ct, int page = 1)
    {
        var query = db.CharacterCards.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var pattern = "%" + keyword.Trim().Replace("!", "!!").Replace("%", "!%").Replace("_", "!_") + "%";
            query = query.Where(c => EF.Functions.Like(c.Name, pattern, "!") ||
                EF.Functions.Like(c.Owner.AccountName, pattern, "!"));
        }
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(c => c.UpdatedAt).ThenBy(c => c.Id)
            .Skip(Math.Clamp(page - 1, 0, int.MaxValue / 20) * 20).Take(20)
            .Select(c => new { c.Id, c.Name, c.Owner.AccountName, SystemName = c.System.Name,
                c.ClassName, c.Occupation, c.Level }).ToListAsync(ct);
        return Results.Ok(new { total, items });
    }

    private static bool IsMagic(string key) => key.StartsWith("metamagic:") || key.StartsWith("超魔法 · ");
    private static bool Editable(string key) => !key.StartsWith("5r:") && key != "职业等级";

    private static async Task<IResult> GetAsync(Guid id, AppDbContext db, CancellationToken ct)
    {
        var card = await db.CharacterCards.AsNoTracking().Include(c => c.System)
            .SingleOrDefaultAsync(c => c.Id == id, ct);
        if (card is null) return Results.NotFound();
        var logs = await db.CardLogs.AsNoTracking().Where(l => l.CharacterCardId == id)
            .OrderByDescending(l => l.CreatedAt).Take(100).ToListAsync(ct);
        return Results.Ok(new {
            card = Mappings.ToDetail(card, logs) with { ShareId = null },
            metamagic = card.System.Code == "dnd5r" ? Revised : Classic,
            editableKeys = card.Sheet.FeatureChoices.Keys.Where(Editable),
            magicKeys = card.Sheet.FeatureChoices.Keys.Where(IsMagic)
        });
    }

    internal sealed record Edit(DateTimeOffset ExpectedUpdatedAt, Dictionary<string, string>? FeatureChoices,
        List<SheetSkillDto>? Skills, List<SheetSpellDto>? Spells);

    private static bool ValidFeat(string value)
    {
        try
        {
            using var json = JsonDocument.Parse(value);
            var root = json.RootElement;
            return root.ValueKind == JsonValueKind.Object && root.TryGetProperty("id", out var id)
                && id.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(id.GetString())
                && root.TryGetProperty("choices", out var choices) && choices.ValueKind == JsonValueKind.Object
                && choices.EnumerateObject().All(p => p.Value.ValueKind == JsonValueKind.Array &&
                    p.Value.EnumerateArray().All(x => x.ValueKind == JsonValueKind.String));
        }
        catch (JsonException) { return false; }
    }

    private static async Task<IResult> SaveAsync(Guid id, Edit edit, AppDbContext db, ClaimsPrincipal user, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var card = await db.CharacterCards.Include(c => c.System).SingleOrDefaultAsync(c => c.Id == id, ct);
        if (card is null) return Results.NotFound();
        if (card.UpdatedAt != edit.ExpectedUpdatedAt.UtcDateTime)
            return Results.Conflict(new { message = "角色卡已更新，请关闭后重新打开。" });
        var sheet = card.Sheet;
        if (card.System.Code is not ("dnd5e" or "dnd5r") || sheet.Investigator is not null)
            return Results.BadRequest(new { message = "仅支持修改 D&D 角色卡。" });

        var changes = new List<string>();
        foreach (var (key, value) in edit.FeatureChoices ?? [])
        {
            if (!Editable(key) || !sheet.FeatureChoices.TryGetValue(key, out var old))
                return Results.BadRequest(new { message = "只能调整已有的选择。" });
            if (value == old) continue;
            if (string.IsNullOrWhiteSpace(value) || value.Length > 4096 || (key.StartsWith("feat:") && !ValidFeat(value)))
                return Results.BadRequest(new { message = $"{key} 的格式无效。" });
            if (IsMagic(key))
            {
                var separator = key.StartsWith("metamagic:") ? '|' : '、';
                var picks = value.Split(separator);
                var options = card.System.Code == "dnd5r" ? Revised : Classic;
                if (picks.Length != old.Split(separator).Length || picks.Any(p => !options.Contains(p)))
                    return Results.BadRequest(new { message = "请保留超魔数量并选择有效选项。" });
            }
            sheet.FeatureChoices[key] = value;
            changes.Add($"{key}：{old} → {value}");
        }
        if (edit.FeatureChoices?.Keys.Any(IsMagic) == true && sheet.FeatureChoices.Where(p => IsMagic(p.Key))
            .SelectMany(p => p.Value.Split(['|', '、'])).GroupBy(x => x).Any(g => g.Count() > 1))
            return Results.BadRequest(new { message = "超魔法不能重复选择。" });

        if (edit.Skills is { } skills)
        {
            if (skills.Count > 256 || skills.Any(s => s is null || string.IsNullOrWhiteSpace(s.Name) || s.Name.Length > 128 || s.Note?.Length > 512))
                return Results.BadRequest(new { message = "请检查技能名称和备注。" });
            RecordChanges("技能", sheet.Skills.Select(s => new SheetSkillDto(s.Name, s.Value, s.Note)), skills, changes);
            sheet.Skills = skills.Select(s => new Domain.Cards.SheetSkill { Name = s.Name, Value = s.Value, Note = s.Note }).ToList();
        }
        if (edit.Spells is { } spells)
        {
            if (spells.Count > 1024 || spells.Any(s => s is null || string.IsNullOrWhiteSpace(s.Name) || s.Name.Length > 128 || s.Note?.Length > 512 || s.Level is < 0 or > 9))
                return Results.BadRequest(new { message = "请检查法术名称、环阶和备注。" });
            RecordChanges("法术", sheet.Spells.Select(s => new SheetSpellDto(s.Name, s.Level, s.Note)), spells, changes);
            sheet.Spells = spells.Select(s => new Domain.Cards.SheetSpell { Name = s.Name, Level = s.Level, Note = s.Note }).ToList();
        }
        if (changes.Count == 0) return Results.NoContent();
        card.UpdatedAt = DateTime.UtcNow;
        foreach (var change in changes)
        {
            db.CardLogs.Add(new CardLog { CharacterCardId = id, Action = CardAction.Updated,
                Note = $"管理员 {user.GetUserId()} 修改{change}", CreatedAt = card.UpdatedAt });
        }
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Results.NoContent();
    }

    private static void RecordChanges<T>(string label, IEnumerable<T> before, List<T> after, List<string> changes) where T : class
    {
        var old = before.ToList();
        for (var i = 0; i < Math.Max(old.Count, after.Count); i++)
        {
            var a = old.ElementAtOrDefault(i);
            var b = after.ElementAtOrDefault(i);
            if (!Equals(a, b)) changes.Add($"{label} #{i + 1}：{Describe(a)} → {Describe(b)}");
        }
    }

    private static string Describe(object? item) => item switch
    {
        SheetSkillDto s => $"{s.Name}（{s.Value}）{s.Note}",
        SheetSpellDto s => $"{s.Name}（{s.Level} 环）{s.Note}",
        _ => "空"
    };
}
