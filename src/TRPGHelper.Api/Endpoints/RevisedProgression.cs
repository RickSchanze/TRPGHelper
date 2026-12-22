using System.Text.Json;
using TRPGHelper.Api.Contracts;
using TRPGHelper.Domain.Entities;

namespace TRPGHelper.Api.Endpoints;

internal static class RevisedProgression
{
    private const string LevelKey = "5r:level:";
    private const string PathKey = "5r:sub:";
    private sealed record Job(string[] Primary, int Die, HashSet<string> Paths);
    private static readonly Dictionary<string, Job> Jobs = LoadJobs();

    // Share the wizard's class identifiers, prerequisites and subclass lists.
    private static Dictionary<string, Job> LoadJobs()
    {
        static JsonElement Read(string file)
        {
            using var stream = typeof(RevisedProgression).Assembly.GetManifestResourceStream(file)!;
            return JsonSerializer.Deserialize<JsonElement>(stream);
        }
        var books = Read("books.json");
        var progression = Read("progression.json").GetProperty("classes");
        var result = new Dictionary<string, Job>();
        foreach (var item in Read("catalog.json").GetProperty("classes").EnumerateArray().Append(books.GetProperty("artificer")))
        {
            var name = item.GetProperty("name").GetString()!;
            var paths = progression.TryGetProperty(name, out var career)
                ? career.GetProperty("paths").EnumerateObject().Select(x => x.Name).ToHashSet()
                : new HashSet<string>();
            result.Add(name, new Job(item.GetProperty("primary").Deserialize<string[]>()!, item.GetProperty("hd").GetInt32(), paths));
        }
        foreach (var path in books.GetProperty("paths").EnumerateArray())
            result[path.GetProperty("job").GetString()!].Paths.Add(path.GetProperty("name").GetString()!);
        return result;
    }

    private static Dictionary<string, int>? Levels(string primary, int total, Dictionary<string, string> choices)
    {
        var result = new Dictionary<string, int>();
        foreach (var (key, value) in choices)
        {
            if (!key.StartsWith(LevelKey, StringComparison.Ordinal)) continue;
            var name = key[LevelKey.Length..];
            if (name == primary || !Jobs.ContainsKey(name) || !int.TryParse(value, out var level) ||
                level is < 1 or > 19 || value != level.ToString()) return null;
            result.Add(name, level);
            total -= level;
        }
        if (total < 1 || !Jobs.ContainsKey(primary)) return null;
        result.Add(primary, total);
        return result;
    }

    public static int DiceLimit(CharacterCard card, string key)
    {
        var primary = card.ClassName ?? "";
        var levels = Levels(primary, card.Level, card.Sheet.FeatureChoices);
        if (levels is null) return card.Level;
        return levels.Where(t => (Jobs[t.Key].Die == Jobs[primary].Die ? "dice" : $"dice:{Jobs[t.Key].Die}") == key)
            .Sum(t => t.Value);
    }

    public static string? Validate(CharacterCard card, UpdateCharacterRequest request)
    {
        var primary = card.ClassName ?? "";
        var total = request.Level ?? card.Level;
        if (request.ClassName is not null && request.ClassName.Trim() != primary) return "升级时不能更改初始职业。";
        if (total != card.Level && (total != card.Level + 1 || request.Sheet is null || request.ExpectedUpdatedAt is null))
            return "请逐级升级并提交最新卡面。";
        var old = card.Sheet.FeatureChoices;
        var choices = request.Sheet is null ? old : request.Sheet.FeatureChoices ?? new();
        var before = Levels(primary, card.Level, old);
        var after = Levels(primary, total, choices);
        if (before is null || after is null || before.Any(t => after.GetValueOrDefault(t.Key) < t.Value))
            return "请保留已有职业等级，每次只提升一个职业一级。";
        if (after.Count > before.Count)
        {
            foreach (var name in after.Keys)
            {
                bool Meets(string key) => card.Sheet.Attributes.Any(a => a.Key == key && a.Value >= 13);
                var keys = Jobs[name].Primary;
                if (!(name == "战士" ? keys.Any(Meets) : keys.All(Meets))) return $"{name}未满足兼职属性要求。";
            }
        }
        if (choices.Keys.Any(k => k.StartsWith(PathKey, StringComparison.Ordinal) &&
            (k[PathKey.Length..] == primary || !after.ContainsKey(k[PathKey.Length..])))) return "子职所属职业无效。";
        foreach (var (name, level) in after)
        {
            var previous = name == primary ? card.SubclassName : old.GetValueOrDefault(PathKey + name);
            var path = name == primary ? request.SubclassName?.Trim() ?? previous : choices.GetValueOrDefault(PathKey + name);
            if ((level < 3 ? !string.IsNullOrEmpty(path) : path is null || !Jobs[name].Paths.Contains(path))
                || (!string.IsNullOrEmpty(previous) && previous != path))
                return $"{name}在该职业达到 3 级时选择子职，之后不可更换。";
        }
        return null;
    }
}
