using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TRPGHelper.Api.Contracts;
using TRPGHelper.Api.Services;
using TRPGHelper.Infrastructure.Data;

namespace TRPGHelper.Api.Endpoints;

/// <summary>
/// 车卡流程：由管理台配置步骤数量和顺序，前端按步骤渲染。
/// 选规则书（DND / COC）是流程的前置条件，不算步骤，所以不在这里返回。
/// </summary>
public static class CreationFlowEndpoints
{
    public static IEndpointRouteBuilder MapCreationFlowEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/creation-flow", async (
                string? systemCode,
                AppDbContext db,
                GeneratorCatalogService catalog,
                CancellationToken cancellationToken) =>
            {
                var system = await catalog.ResolveSystemAsync(systemCode, cancellationToken);
                if (system?.Code == "dnd5r")
                {
                    return Results.Ok(new CreationFlowDto(system.Code, system.Name, [
                        new("5r-class", "revisedClass", "选择职业", null),
                        new("5r-species", "revisedSpecies", "选择物种", null),
                        new("5r-lineage", "revisedLineage", "血系与传承", null),
                        new("5r-origin", "revisedOrigin", "决定背景", null),
                        new("5r-scores", "revisedScores", "决定属性", null),
                        new("5r-details", "revisedDetails", "技能与特性", null),
                        new("5r-gear", "revisedGear", "起始装备", null)
                    ]));
                }
                if (system?.Code == "coc7")
                {
                    // Each step consumes the previous step's results. Do not use the D&D class flow.
                    return Results.Ok(new CreationFlowDto(system.Code, system.Name, [
                        new("coc-scores", "investigatorScores", "属性与年龄", null),
                        new("coc-job", "investigatorJob", "决定职业", null),
                        new("coc-skills", "investigatorSkills", "分配技能", null),
                        new("coc-story", "investigatorStory", "创造背景", null),
                        new("coc-gear", "investigatorGear", "资产与装备", null)
                    ]));
                }
                var steps = await db.CreationSteps
                    .AsNoTracking()
                    .Where(step => step.IsEnabled
                        && (step.SystemCode == null || (system != null && step.SystemCode == system.Code)))
                    .OrderBy(step => step.SortOrder)
                    .ThenBy(step => step.Title)
                    .ToListAsync(cancellationToken);

                return Results.Ok(new CreationFlowDto(
                    system?.Code,
                    system?.Name,
                    steps.Select(step => new CreationStepDto(
                        step.Id.ToString(),
                        JsonNamingPolicy.CamelCase.ConvertName(step.Kind.ToString()),
                        step.Title,
                        step.Description)).ToList()));
            })
            .WithTags("CreationFlow")
            .WithSummary("车卡流程配置（步骤列表，规则书选择不计入步骤）")
            .AllowAnonymous();

        return app;
    }
}
