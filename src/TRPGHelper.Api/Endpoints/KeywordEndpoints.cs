using Microsoft.EntityFrameworkCore;
using TRPGHelper.Api.Contracts;
using TRPGHelper.Api.Services;
using TRPGHelper.Infrastructure.Data;

namespace TRPGHelper.Api.Endpoints;

/// <summary>
/// 关键词词条：前端文本里 [关键词] 被点击时，用这里的解释弹窗展示。
/// 没有对应词条的关键词在前端会原样显示 [关键词]。
/// </summary>
public static class KeywordEndpoints
{
    public static IEndpointRouteBuilder MapKeywordEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/keywords", async (AppDbContext db, GeneratorCatalogService catalog, CancellationToken cancellationToken) =>
            {
                var keywords = await db.Keywords
                    .AsNoTracking()
                    .OrderBy(keyword => keyword.SortOrder)
                    .ThenBy(keyword => keyword.Key)
                    .ToListAsync(cancellationToken);

                var result = keywords.Where(keyword => keyword.IsEnabled)
                    .Select(keyword => new KeywordDto(keyword.Code, keyword.Key, keyword.Title, keyword.Summary, keyword.Content, keyword.ImageUrl))
                    .ToList();
                // A disabled editorial entry must not reappear as a generated fallback.
                var reserved = keywords.Select(k => k.Key).ToHashSet(StringComparer.OrdinalIgnoreCase);
                void Add(string name, string kind, string content, string? image = null)
                {
                    if (!string.IsNullOrWhiteSpace(name) && !string.IsNullOrWhiteSpace(content) && reserved.Add(name))
                        result.Add(new KeywordDto($"5E/{kind}/{name}", name, name, $"5E · {kind}", content, image));
                }

                const string system = "dnd5e";
                var classes = await catalog.ClassesAsync(system, cancellationToken);
                var features = await db.ClassLevelFeatures.AsNoTracking()
                    .Where(f => f.SystemCode == system && f.IsEnabled)
                    .OrderBy(f => f.Level).ThenBy(f => f.SortOrder)
                    .Select(f => new { f.ClassCode, f.Level, f.Title, f.Description })
                    .ToListAsync(cancellationToken);
                foreach (var job in classes)
                {
                    var progression = features.Where(f => f.ClassCode == job.Code).GroupBy(f => f.Level)
                        .Select(g => $"{g.Key} 级　{string.Join("、", g.Select(f => f.Title))}");
                    Add(job.Name, "职业", string.Join("\n", new[] {
                        job.Description, $"生命骰　{job.HitDie}", $"主要属性　{job.PrimaryAbility}",
                        string.IsNullOrEmpty(job.SavingThrows) ? "" : $"豁免熟练　{job.SavingThrows}"
                    }.Where(s => s.Length > 0).Concat(progression)), job.ImageUrl);
                }
                foreach (var group in features.Join(classes, f => f.ClassCode, c => c.Code,
                             (f, c) => new { f.Title, Body = $"{c.Name} {f.Level} 级　{f.Description}" }).GroupBy(f => f.Title))
                    Add(group.Key, "职业特性", string.Join("\n", group.Select(f => f.Body)));
                foreach (var subrace in await catalog.SubracesAsync(system, null, cancellationToken))
                    Add(subrace.Name, "亚种", string.Join("\n", subrace.Traits.Prepend(subrace.Description)));
                foreach (var background in await catalog.BackgroundsAsync(system, cancellationToken))
                {
                    Add(background.Name, "背景", string.Join("\n", background.Detail,
                        $"技能　{string.Join("、", background.Skills)}", background.Tools, background.Equipment, background.FeatureName));
                    Add(background.FeatureName, background.Name + " · 背景特性", background.FeatureText);
                }
                foreach (var language in await catalog.LanguagesAsync(system, cancellationToken))
                    Add(language.Name, language.Kind, string.IsNullOrWhiteSpace(language.Description)
                        ? $"掌握{language.Name}后，通常能说、读、写这门语言。" +
                            (language.Kind == "标准语" ? "" : "自选此语言时请先与 DM 确认。")
                        : language.Description);
                return Results.Ok(result);
            })
            .WithTags("Keywords")
            .WithSummary("关键词词条（启用中的，供前端弹窗）")
            .AllowAnonymous();

        return app;
    }
}
