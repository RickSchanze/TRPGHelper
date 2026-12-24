using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using TRPGHelper.Api.Contracts;
using TRPGHelper.Api.Extensions;
using TRPGHelper.Domain.Cards;
using TRPGHelper.Domain.Entities;
using TRPGHelper.Domain.Enums;
using TRPGHelper.Infrastructure.Data;

namespace TRPGHelper.Api.Endpoints;

public static class CharacterEndpoints
{
    public static IEndpointRouteBuilder MapCharacterEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/characters")
            .WithTags("Characters")
            .RequireAuthorization();

        group.MapGet("", ListAsync)
            .WithName("ListCharacters")
            .WithSummary("卡库列表（规则 / 关键词 / 收藏过滤，分页）");

        group.MapGet("/stats", GetStatsAsync)
            .WithName("CharacterStats")
            .WithSummary("卡库统计（总数、最高等级、近 30 天新增）");

        group.MapPost("", CreateAsync)
            .WithName("CreateCharacter")
            .WithSummary("新建角色卡（不传属性时按规则自动掷一组）");

        group.MapGet("/{id:guid}", GetAsync)
            .WithName("GetCharacter")
            .WithSummary("角色卡详情（含操作记录）");

        group.MapPut("/{id:guid}/share", ShareAsync);
        group.MapDelete("/{id:guid}/share", UnshareAsync);
        group.MapGet("/shared/{shareId:guid}", GetSharedAsync).AllowAnonymous();

        group.MapPut("/{id:guid}", UpdateAsync)
            .WithName("UpdateCharacter")
            .WithSummary("更新角色卡资料 / 卡面（升级也走这里）");

        group.MapPost("/{id:guid}/development", DevelopAsync)
            .WithName("DevelopInvestigator")
            .WithSummary("标记调查员技能或结算成长阶段");

        group.MapPut("/{id:guid}/resources", UpdateResourceAsync)
            .WithName("UpdateCharacterResource")
            .WithSummary("手动记录角色卡的一项当前资源");

        group.MapDelete("/{id:guid}", DeleteAsync)
            .WithName("DeleteCharacter")
            .WithSummary("删除角色卡");

        group.MapPost("/{id:guid}/notes", AddNoteAsync)
            .WithName("AddCharacterNote")
            .WithSummary("给角色卡加一条备注");

        return app;
    }

    private static async Task<IResult> ShareAsync(
        Guid id, AppDbContext db, ClaimsPrincipal principal, CancellationToken cancellationToken)
    {
        var ownerId = principal.GetUserId();
        var owned = db.CharacterCards.Where(c => c.Id == id && c.OwnerId == ownerId);
        var shareId = Guid.NewGuid();
        await owned.Where(c => c.ShareId == null)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.ShareId, shareId), cancellationToken);
        var current = await owned.Select(c => c.ShareId).SingleOrDefaultAsync(cancellationToken);
        return current is null ? Results.NotFound() : Results.Ok(new { shareId = current });
    }

    private static async Task<IResult> UnshareAsync(
        Guid id, AppDbContext db, ClaimsPrincipal principal, CancellationToken cancellationToken)
    {
        var ownerId = principal.GetUserId();
        var count = await db.CharacterCards.Where(c => c.Id == id && c.OwnerId == ownerId)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.ShareId, (Guid?)null), cancellationToken);
        return count == 0 ? Results.NotFound() : Results.NoContent();
    }

    private static async Task<IResult> GetSharedAsync(
        Guid shareId, AppDbContext db, HttpResponse response, CancellationToken cancellationToken)
    {
        response.Headers.CacheControl = "no-store";
        var card = await db.CharacterCards.AsNoTracking().Include(c => c.System)
            .SingleOrDefaultAsync(c => c.ShareId == shareId, cancellationToken);
        if (card is null) return Results.NotFound();

        return Results.Ok(Mappings.ToDetail(card, []) with { IsFavorite = false });
    }

    private static async Task<IResult> ListAsync(
        AppDbContext db,
        ClaimsPrincipal principal,
        string? systemCode = null,
        string? keyword = null,
        bool? favorite = null,
        string? sort = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var userId = principal.GetUserId();
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = db.CharacterCards
            .AsNoTracking()
            .Include(card => card.System)
            .Where(card => card.OwnerId == userId);

        if (!string.IsNullOrWhiteSpace(systemCode))
        {
            var code = systemCode.Trim().ToLowerInvariant();
            query = query.Where(card => card.System.Code == code);
        }

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var literal = keyword.Trim().Replace("!", "!!").Replace("%", "!%").Replace("_", "!_");
            var pattern = $"%{literal}%";
            query = query.Where(card =>
                EF.Functions.Like(card.Name, pattern, "!")
                || EF.Functions.Like(card.ClassName, pattern, "!")
                || EF.Functions.Like(card.SubclassName, pattern, "!")
                || EF.Functions.Like(card.RaceName, pattern, "!")
                || EF.Functions.Like(card.SubraceName, pattern, "!")
                || EF.Functions.Like(card.Occupation, pattern, "!")
                || EF.Functions.Like(card.Summary, pattern, "!"));
        }

        if (favorite is true)
        {
            query = query.Where(card => card.IsFavorite);
        }

        var ordered = sort?.Trim().ToLowerInvariant() switch
        {
            "created" or "createdat" => query.OrderByDescending(card => card.CreatedAt),
            "name" => query.OrderBy(card => card.Name),
            "level" => query.OrderByDescending(card => card.Level).ThenByDescending(card => card.UpdatedAt),
            _ => query.OrderByDescending(card => card.UpdatedAt),
        };

        var total = await query.CountAsync(cancellationToken);
        // 时间戳或排序字段相同时，仍须保证相邻两页的顺序稳定。
        var cards = await ordered.ThenBy(card => card.Id)
            .Skip((int)Math.Min(total, (long)(page - 1) * pageSize))
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return Results.Ok(new PagedResult<CharacterSummaryDto>(
            cards.Select(Mappings.ToSummary).ToList(),
            total,
            page,
            pageSize));
    }

    private static async Task<IResult> GetStatsAsync(
        AppDbContext db,
        ClaimsPrincipal principal,
        CancellationToken cancellationToken)
    {
        var userId = principal.GetUserId();
        var cards = db.CharacterCards.Where(card => card.OwnerId == userId);

        var total = await cards.CountAsync(cancellationToken);
        var highestLevel = await cards.Where(card => card.System.Code == "dnd5e" || card.System.Code == "dnd5r")
            .MaxAsync(card => (int?)card.Level, cancellationToken) ?? 0;

        var createdLast30Days = await cards
            .CountAsync(card => card.CreatedAt >= DateTime.UtcNow.AddDays(-30), cancellationToken);

        return Results.Ok(new CharacterStatsDto(total, highestLevel, createdLast30Days));
    }

    private static async Task<IResult> CreateAsync(
        CreateCharacterRequest request,
        AppDbContext db,
        ClaimsPrincipal principal,
        CancellationToken cancellationToken)
    {
        var userId = principal.GetUserId();
        var errors = ValidateName(request.Name);
        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        if (request.Occupation?.Trim().Length > 40)
        {
            errors["occupation"] = ["职业最多 40 个字符。"];
        }

        if (request.ClassName?.Trim().Length > 40)
        {
            errors["className"] = ["职业最多 40 个字符。"];
        }

        if (request.SubclassName?.Trim().Length > 40)
        {
            errors["subclassName"] = ["子职最多 40 个字符。"];
        }

        if (request.RaceName?.Trim().Length > 40)
        {
            errors["raceName"] = ["种族最多 40 个字符。"];
        }

        if (request.SubraceName?.Trim().Length > 40)
        {
            errors["subraceName"] = ["亚种最多 40 个字符。"];
        }

        if (request.AlignmentName?.Trim().Length > 40)
        {
            errors["alignmentName"] = ["阵营最多 40 个字符。"];
        }

        if (request.Summary?.Trim().Length > 500)
        {
            errors["summary"] = ["简介最多 500 个字符。"];
        }

        if (request.Age is < 0 or > 9999)
        {
            errors["age"] = ["年龄超出合理范围。"];
        }

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var system = await GeneratorEndpoints.ResolveSystemAsync(
            db,
            request.SystemId,
            request.SystemCode,
            cancellationToken);

        if (system is null)
        {
            return Validation("system", "找不到对应的规则系统，请先选择规则系统。");
        }

        var level = request.Level ?? 1;
        if (level is < 1 or > 20)
        {
            return Validation("level", "等级必须在 1 到 20 之间。");
        }

        var sheet = request.Sheet is null ? new CharacterSheet() : Mappings.FromDto(request.Sheet);
        if (system.Code == "dnd5r" && (level != 1 || !string.IsNullOrWhiteSpace(request.SubclassName) ||
            sheet.FeatureChoices.Keys.Any(k => k.StartsWith("5r:", StringComparison.Ordinal))))
            return Validation("level", "5R 从初始职业 1 级开始，请通过升级选择兼职和子职。");
        if (system.Code == "coc7" && sheet.Investigator is { } investigator)
        {
            investigator.Checks = [];
            investigator.Improvements = [];
            if (investigator.Job == "传教士" && investigator.Choices?.Length == 7)
                return Validation("investigator", "传教士的本职技能包括急救，请补全八项技能。");
            if (level != 1 || investigator.Age != request.Age || investigator.Occupation != request.Occupation?.Trim())
                return Validation("investigator", "调查员年龄或职业与卡面不一致。");
            if (investigator.Apply(sheet) is { } error) return Validation("investigator", error);
        }
        else if (sheet.Investigator is not null)
            return Validation("system", "调查员需要使用 COC7 规则。");
        if (sheet.Attributes.Count == 0)
        {
            var templates = AttributeTemplateParser.Parse(system.AttributeTemplateJson);
            if (templates.Count > 0)
            {
                sheet.Attributes = AttributeGenerator.Generate(templates).ToList();
            }
        }

        if (StartingAttributeError(system.Code, level, sheet) is { } attributeError)
        {
            return attributeError;
        }

        var now = DateTime.UtcNow;
        var card = new CharacterCard
        {
            OwnerId = userId,
            SystemId = system.Id,
            System = system,
            Name = request.Name.Trim(),
            Occupation = NormalizeOptional(request.Occupation),
            ClassName = NormalizeOptional(request.ClassName),
            SubclassName = NormalizeOptional(request.SubclassName),
            RaceName = NormalizeOptional(request.RaceName),
            SubraceName = NormalizeOptional(request.SubraceName),
            AlignmentName = NormalizeOptional(request.AlignmentName),
            Age = request.Age,
            Summary = NormalizeOptional(request.Summary),
            PortraitUrl = NormalizeOptional(request.PortraitUrl),
            Level = level,
            IsFavorite = request.IsFavorite ?? false,
            Sheet = sheet,
            CreatedAt = now,
            UpdatedAt = now,
        };

        card.Logs.Add(new CardLog
        {
            CharacterCardId = card.Id,
            Action = CardAction.Created,
            Note = $"在「{system.Name}」下创建角色卡",
            CreatedAt = now,
        });

        db.CharacterCards.Add(card);
        await db.SaveChangesAsync(cancellationToken);

        return Results.Created($"/api/characters/{card.Id}", Mappings.ToDetail(card, card.Logs));
    }

    private static async Task<IResult> GetAsync(
        Guid id,
        AppDbContext db,
        ClaimsPrincipal principal,
        CancellationToken cancellationToken)
    {
        var card = await LoadOwnedAsync(db, id, principal.GetUserId(), cancellationToken);
        if (card is null)
        {
            return Results.NotFound();
        }

        var logs = await LoadLogsAsync(db, card.Id, cancellationToken);
        return Results.Ok(Mappings.ToDetail(card, logs));
    }

    private static async Task<IResult> UpdateAsync(
        Guid id,
        UpdateCharacterRequest request,
        AppDbContext db,
        ClaimsPrincipal principal,
        CancellationToken cancellationToken)
    {
        // 资源也在卡面 JSON 中。整卡写入与资源写入使用同一套事务，避免覆盖手动记录。
        await using var transaction = request.ExpectedUpdatedAt.HasValue || request.Sheet is not null
            ? await db.Database.BeginTransactionAsync(cancellationToken)
            : null;
        var card = await LoadOwnedAsync(db, id, principal.GetUserId(), cancellationToken);
        if (card is null)
        {
            return Results.NotFound();
        }

        if (request.ExpectedUpdatedAt is { } expected && expected.UtcDateTime != card.UpdatedAt)
        {
            return Results.Conflict(new { message = "角色卡已更新，请刷新后重试。" });
        }

        if (card.System.Code == "dnd5r" && RevisedProgression.Validate(card, request) is { } progressionError)
            return Validation("level", progressionError);

        var errors = new Dictionary<string, string[]>();
        if (request.Name is not null)
        {
            errors = ValidateName(request.Name);
        }

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var changed = false;
        var leveledUp = false;
        var now = DateTime.UtcNow;

        if (request.Name is not null)
        {
            var name = request.Name.Trim();
            if (name != card.Name)
            {
                card.Name = name;
                changed = true;
            }
        }

        if (request.Occupation is not null)
        {
            var occupation = NormalizeOptional(request.Occupation);
            if (occupation?.Length > 40)
            {
                return Validation("occupation", "职业最多 40 个字符。");
            }

            if (occupation != card.Occupation)
            {
                card.Occupation = occupation;
                changed = true;
            }
        }

        if (request.ClassName is not null)
        {
            var className = NormalizeOptional(request.ClassName);
            if (className?.Length > 40)
            {
                return Validation("className", "职业最多 40 个字符。");
            }

            if (className != card.ClassName)
            {
                card.ClassName = className;
                changed = true;
            }
        }

        if (request.SubclassName is not null)
        {
            var subclassName = NormalizeOptional(request.SubclassName);
            if (subclassName?.Length > 40)
            {
                return Validation("subclassName", "子职最多 40 个字符。");
            }

            if (subclassName != card.SubclassName)
            {
                card.SubclassName = subclassName;
                changed = true;
            }
        }

        if (request.RaceName is not null)
        {
            var raceName = NormalizeOptional(request.RaceName);
            if (raceName?.Length > 40)
            {
                return Validation("raceName", "种族最多 40 个字符。");
            }

            if (raceName != card.RaceName)
            {
                card.RaceName = raceName;
                changed = true;
            }
        }

        if (request.SubraceName is not null)
        {
            var subraceName = NormalizeOptional(request.SubraceName);
            if (subraceName?.Length > 40)
            {
                return Validation("subraceName", "亚种最多 40 个字符。");
            }

            if (subraceName != card.SubraceName)
            {
                card.SubraceName = subraceName;
                changed = true;
            }
        }

        if (request.AlignmentName is not null)
        {
            var alignmentName = NormalizeOptional(request.AlignmentName);
            if (alignmentName?.Length > 40)
            {
                return Validation("alignmentName", "阵营最多 40 个字符。");
            }

            if (alignmentName != card.AlignmentName)
            {
                card.AlignmentName = alignmentName;
                changed = true;
            }
        }

        if (request.Age is not null && request.Age != card.Age)
        {
            if (request.Age is < 0 or > 9999)
            {
                return Validation("age", "年龄超出合理范围。");
            }

            card.Age = request.Age;
            changed = true;
        }

        if (request.Summary is not null)
        {
            var summary = NormalizeOptional(request.Summary);
            if (summary?.Length > 500)
            {
                return Validation("summary", "简介最多 500 个字符。");
            }

            if (summary != card.Summary)
            {
                card.Summary = summary;
                changed = true;
            }
        }

        if (request.PortraitUrl is not null)
        {
            var portrait = NormalizeOptional(request.PortraitUrl);
            if (portrait != card.PortraitUrl)
            {
                card.PortraitUrl = portrait;
                changed = true;
            }
        }

        if (request.IsFavorite is { } favorite && favorite != card.IsFavorite)
        {
            card.IsFavorite = favorite;
            changed = true;
        }

        if (request.Level is { } level)
        {
            if (level is < 1 or > 20)
            {
                return Validation("level", "等级必须在 1 到 20 之间。");
            }

            if (level != card.Level)
            {
                leveledUp = level > card.Level;
                card.Level = level;
                changed = true;
            }
        }

        if (request.Sheet is not null)
        {
            if (card.Sheet.Investigator is not null && request.Sheet.Investigator is null)
                return Validation("sheet", "请保留调查员资料。");
            var resourceValues = card.Sheet.ResourceValues;
            var previousInvestigator = card.Sheet.Investigator;
            card.Sheet = Mappings.FromDto(request.Sheet);
            card.Sheet.ResourceValues = resourceValues;
            if (card.Sheet.Investigator is { } edited)
            {
                edited.Checks = previousInvestigator?.Checks ?? [];
                edited.Improvements = previousInvestigator?.Improvements ?? [];
            }
            changed = true;
        }

        if (card.Sheet.Investigator is { } investigator)
        {
            if (card.System.Code != "coc7" || card.Level != 1 || investigator.Age != card.Age || investigator.Occupation != card.Occupation)
                return Validation("investigator", "请使用正确的调查员年龄与职业，COC7 不使用等级升级。");
            // Metadata edits should also work for investigators saved before skill caps were introduced.
            if (request.Sheet is not null && investigator.Apply(card.Sheet) is { } error)
                return Validation("investigator", error);
        }
        if ((request.Sheet is not null || request.Level is not null) &&
            StartingAttributeError(card.System.Code, card.Level, card.Sheet) is { } attributeError)
        {
            return attributeError;
        }

        // 一次施法、重置回合或休息涉及多项资源，沿用整卡的版本检查和事务。
        var resourceOnly = !changed && request.ResourceChanges is { Count: > 0 };
        if (request.ResourceChanges is { } changes)
        {
            if (card.System.Code is not ("dnd5r" or "dnd5e") || request.ExpectedUpdatedAt is null || changes.Count > 128)
                return Validation("resourceChanges", "请提供 5E 或 5R 角色卡的最新版本。");
            foreach (var (key, value) in changes)
            {
                var maximum = key switch
                {
                    "hp" or "hit-points" => card.Sheet.Combat.HitPoints,
                    "hit-dice" => card.Level,
                    _ when key.StartsWith("fx:", StringComparison.Ordinal) => 5256000,
                    _ when key == "dice" || key.StartsWith("dice:", StringComparison.Ordinal) => RevisedProgression.DiceLimit(card, key),
                    "speed" or "movement" => card.Sheet.Combat.Speed,
                    "action" or "reaction" or "bonus" or "bonus-action" or "focus" or "inspiration"
                        or "cast:slot" or "cast:bonus" or "cast:other" => 1,
                    "death-ok" or "death-fail" => 3,
                    "exhaustion" => 6,
                    _ => 9999
                };
                if (string.IsNullOrWhiteSpace(key) || key.Length > 120 || key.Any(char.IsControl)
                    || value < 0 || value > maximum)
                    return Validation("resourceChanges", "资源名称或数值超出范围。");
                if (value == 0 && (key.StartsWith("fx:", StringComparison.Ordinal) || key.StartsWith("cast:", StringComparison.Ordinal)))
                    card.Sheet.ResourceValues.Remove(key);
                else
                    card.Sheet.ResourceValues[key] = value;
                changed = true;
            }
        }

        if (!changed)
        {
            return Results.Ok(Mappings.ToDetail(card, await LoadLogsAsync(db, card.Id, cancellationToken)));
        }

        card.UpdatedAt = now;
        if (!resourceOnly)
        {
            db.CardLogs.Add(new CardLog
            {
                CharacterCardId = card.Id,
                Action = leveledUp ? CardAction.LeveledUp : CardAction.Updated,
                Note = leveledUp ? $"升到 {card.Level} 级" : "更新角色卡资料",
                CreatedAt = now,
            });
        }

        await db.SaveChangesAsync(cancellationToken);
        if (transaction is not null) await transaction.CommitAsync(cancellationToken);
        var logs = await LoadLogsAsync(db, card.Id, cancellationToken);
        return Results.Ok(Mappings.ToDetail(card, logs));
    }

    public sealed record DevelopmentRequest(DateTimeOffset ExpectedUpdatedAt, string? Skill, bool Resolve = false);

    private static async Task<IResult> DevelopAsync(Guid id, DevelopmentRequest request, AppDbContext db,
        ClaimsPrincipal principal, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var card = await LoadOwnedAsync(db, id, principal.GetUserId(), cancellationToken);
        if (card is null) return Results.NotFound();
        if (card.System.Code != "coc7" || card.Sheet.Investigator is not { } investigator)
            return Validation("investigator", "此卡没有可成长的调查员资料。");
        if (request.ExpectedUpdatedAt.UtcDateTime != card.UpdatedAt)
            return Results.Conflict(new { message = "角色卡已更新，请刷新后重试。" });
        var now = DateTime.UtcNow;
        List<string> results = [];
        if (request.Resolve)
        {
            if (request.Skill is not null || investigator.Checks.Count == 0)
                return Validation("skill", "请先标记本次需要成长检定的技能。");
            results = investigator.Develop(card.Sheet, Random.Shared);
            foreach (var note in results)
                db.CardLogs.Add(new CardLog
                {
                    CharacterCardId = id, Action = CardAction.Updated, Note = note, CreatedAt = now,
                });
        }
        else
        {
            if (request.Skill is not { } skill || !Investigator.CanCheck(skill) ||
                !card.Sheet.Skills.Any(s => s.Name == skill))
                return Validation("skill", "此技能不可标记成长。");
            if (!investigator.Checks.Add(skill)) investigator.Checks.Remove(skill);
        }
        card.UpdatedAt = now;
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Ok(new { card = Mappings.ToDetail(card, await LoadLogsAsync(db, id, cancellationToken)), results });
    }

    private static async Task<IResult> UpdateResourceAsync(
        Guid id,
        UpdateResourceRequest request,
        AppDbContext db,
        ClaimsPrincipal principal,
        CancellationToken cancellationToken)
    {
        if (request.Key is not { Length: > 0 and <= 120 } ||
            request.Key.Any(character => char.IsControl(character)) ||
            request.Key.Trim() != request.Key)
        {
            return Validation("key", "资源名称无效。");
        }

        if (request.Reset ? request.Value is not null : request.Value is null or < 0)
        {
            return Validation("value", "当前资源必须为零或正整数。");
        }

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var card = await LoadOwnedAsync(db, id, principal.GetUserId(), cancellationToken);
        if (card is null)
        {
            return Results.NotFound();
        }

        if (card.Sheet.Investigator is not null && request.Value is { } amount)
        {
            var maximum = request.Key switch
            {
                "hp" => card.Sheet.Combat.HitPoints,
                "mp" => card.Sheet.Attributes.First(a => a.Key == "POW").Value / 5,
                "san" => 99 - card.Sheet.Skills.First(s => s.Name == "克苏鲁神话").Value,
                "luck" => 99,
                _ => -1
            };
            if (amount > maximum) return Validation("value", "资源名称无效或当前值超出上限。");
        }
        var resources = card.Sheet.ResourceValues;
        var exists = resources.TryGetValue(request.Key, out var previous);
        if (request.Value is { } value && (!exists || previous != value))
        {
            resources[request.Key] = value;
        }
        else if (request.Reset && exists)
        {
            resources.Remove(request.Key);
        }
        else
        {
            return Results.Ok(new CharacterResourcesDto(resources, new DateTimeOffset(card.UpdatedAt, TimeSpan.Zero)));
        }

        card.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Ok(new CharacterResourcesDto(resources, new DateTimeOffset(card.UpdatedAt, TimeSpan.Zero)));
    }

    private static async Task<IResult> AddNoteAsync(
        Guid id,
        AddNoteRequest request,
        AppDbContext db,
        ClaimsPrincipal principal,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Note))
        {
            return Validation("note", "备注不能为空。");
        }

        var card = await LoadOwnedAsync(db, id, principal.GetUserId(), cancellationToken);
        if (card is null)
        {
            return Results.NotFound();
        }

        var note = request.Note.Trim();
        if (note.Length > 500)
        {
            return Validation("note", "备注最多 500 个字符。");
        }

        var now = DateTime.UtcNow;
        db.CardLogs.Add(new CardLog
        {
            CharacterCardId = card.Id,
            Action = CardAction.Note,
            Note = note,
            CreatedAt = now,
        });

        await db.SaveChangesAsync(cancellationToken);
        var logs = await LoadLogsAsync(db, card.Id, cancellationToken);
        return Results.Ok(Mappings.ToDetail(card, logs));
    }

    private static async Task<IResult> DeleteAsync(
        Guid id,
        AppDbContext db,
        ClaimsPrincipal principal,
        CancellationToken cancellationToken)
    {
        var card = await db.CharacterCards
            .FirstOrDefaultAsync(card => card.Id == id && card.OwnerId == principal.GetUserId(), cancellationToken);

        if (card is null)
        {
            return Results.NotFound();
        }

        db.CharacterCards.Remove(card);
        await db.SaveChangesAsync(cancellationToken);
        return Results.NoContent();
    }

    private static Task<CharacterCard?> LoadOwnedAsync(
        AppDbContext db,
        Guid id,
        Guid ownerId,
        CancellationToken cancellationToken)
        => db.CharacterCards
            .Include(card => card.System)
            .FirstOrDefaultAsync(card => card.Id == id && card.OwnerId == ownerId, cancellationToken);

    private static Task<List<CardLog>> LoadLogsAsync(
        AppDbContext db,
        Guid characterId,
        CancellationToken cancellationToken)
        => db.CardLogs
            .AsNoTracking()
            .Where(log => log.CharacterCardId == characterId)
            .OrderByDescending(log => log.CreatedAt)
            .Take(100)
            .ToListAsync(cancellationToken);

    private static IResult? StartingAttributeError(string systemCode, int level, CharacterSheet sheet)
    {
        if (systemCode is not ("dnd5e" or "dnd5r") || level != 1) return null;
        var overLimit = sheet.Attributes.FirstOrDefault(attribute => attribute.Value > 20);
        return overLimit is null ? null : Validation("sheet.attributes", $"一级角色的{overLimit.Label}计入加值后不能超过 20。");
    }

    private static Dictionary<string, string[]> ValidateName(string? name)
    {
        var errors = new Dictionary<string, string[]>();
        var trimmed = name?.Trim() ?? string.Empty;

        if (trimmed.Length == 0)
        {
            errors["name"] = ["角色名不能为空。"];
        }
        else if (trimmed.Length > 40)
        {
            errors["name"] = ["角色名最多 40 个字符。"];
        }

        return errors;
    }

    private static string? NormalizeOptional(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static IResult Validation(string field, string message)
        => Results.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });
}
