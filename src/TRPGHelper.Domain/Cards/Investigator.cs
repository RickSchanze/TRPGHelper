using System.Text.Json;
using System.Text.Json.Serialization;

namespace TRPGHelper.Domain.Cards;

/// <summary>COC7 creation choices and the original rolls, stored in the existing sheet JSON.</summary>
public sealed class Investigator
{
    public bool Modern { get; init; }
    public int Age { get; init; }
    public string Method { get; init; } = "roll";
    // Cards created before configurable point buy used 460 points.
    public int PointBudget { get; init; } = 460;
    public Dictionary<string, int> BaseScores { get; init; } = [];
    public Dictionary<string, int> Loss { get; init; } = [];
    public int[] Education { get; init; } = [];
    public int SecondLuck { get; init; }
    public string Job { get; init; } = "";
    public string Basis { get; init; } = "";
    public string[] Choices { get; init; } = [];
    public string CustomName { get; init; } = "";
    public int Low { get; init; }
    public int High { get; init; }
    public int ProfessionCap { get; set; } = Rules.ProfessionCap;
    public int InterestCap { get; set; } = Rules.InterestCap;
    public Dictionary<string, int> Profession { get; init; } = [];
    public Dictionary<string, int> Interest { get; init; } = [];
    public string[] Extra { get; init; } = [];
    public string MotherTongue { get; init; } = "";
    public string Home { get; init; } = "";
    public string Birth { get; init; } = "";
    public Dictionary<string, string> Story { get; init; } = [];
    public string Key { get; init; } = "";
    public string Assets { get; init; } = "";
    public string Companions { get; init; } = "";

    [JsonIgnore]
    public string? Occupation => Job == "自定义" ? CustomName?.Trim() : Job;

    private record JobRule(string Name, int Min, int Max, string[] Attributes, string[] Slots);
    private record Catalog(Dictionary<string, int> Skills, Dictionary<string, int> Specialties,
        Dictionary<string, string[]> Groups, string[] Modern, JobRule[] Jobs, int ProfessionCap, int InterestCap);

    private static readonly Catalog Rules = ReadCatalog();
    private static Catalog ReadCatalog()
    {
        using var input = typeof(Investigator).Assembly.GetManifestResourceStream("coc7.catalog.json")!;
        return JsonSerializer.Deserialize<Catalog>(input, JsonSerializerOptions.Web)!;
    }

    private static readonly Dictionary<string, string> Labels = new()
    {
        ["STR"] = "力量", ["CON"] = "体质", ["SIZ"] = "体型", ["DEX"] = "敏捷",
        ["APP"] = "外貌", ["INT"] = "智力", ["POW"] = "意志", ["EDU"] = "教育", ["Luck"] = "幸运"
    };

    private static bool Matches(string slot, string name)
    {
        if (name is "信用评级" or "克苏鲁神话") return false;
        if (slot is "自选" or "专业") return true;
        var options = Rules.Groups.GetValueOrDefault(slot) ?? slot.Split('/');
        return options.Any(s => name == s || name.StartsWith(s + "（", StringComparison.Ordinal));
    }

    // Rebuild totals on the server. Client-supplied final percentages are not authoritative.
    public string? Apply(CharacterSheet sheet)
    {
        if (Age is < 15 or > 89 || Method is not ("roll" or "buy") || BaseScores is null ||
            Loss is null || Education is not { Length: 8 } || SecondLuck is < 15 or > 90 || SecondLuck % 5 != 0)
            return "调查员年龄或属性生成记录无效。";
        var scores = new Dictionary<string, int>();
        foreach (var key in Labels.Keys)
        {
            var value = BaseScores.GetValueOrDefault(key);
            var floor = key is "INT" or "SIZ" || key == "EDU" && Method == "roll" ? 40 : 15;
            if (value < floor || value > 90 || ((Method == "roll" || key == "Luck") && value % 5 != 0))
                return $"{key} 初始属性无效。";
            scores[key] = value;
        }
        if (Method == "buy" && scores.Values.Sum() - scores["Luck"] != PointBudget)
            return $"购点制八项基础属性须合计 {PointBudget}，幸运单独掷骰。";
        var tier = Math.Max(Age / 10 - 3, 0);
        var cost = Age < 20 ? 5 : new[] { 0, 5, 10, 20, 40, 80 }[tier];
        string[] targets = Age < 20 ? ["STR", "SIZ"] : ["STR", "CON", "DEX"];
        foreach (var (key, n) in Loss)
        {
            if (!targets.Contains(key) || n < 0 || n >= scores[key]) return "年龄扣点无效。";
            scores[key] -= n;
        }
        if (Loss.Values.Sum() != cost) return "未完成年龄扣点。";
        scores["APP"] = Math.Max(0, scores["APP"] - tier * 5);
        if (Age < 20)
        {
            scores["EDU"] -= 5;
            scores["Luck"] = Math.Max(scores["Luck"], SecondLuck);
        }
        else
        {
            for (var i = 0; i < Math.Min(4, tier + 1); i++)
            {
                var roll = Education[i * 2];
                var gain = Education[i * 2 + 1];
                if (roll is < 1 or > 100 || gain is < 1 or > 10) return "教育增强检定无效。";
                if (roll > scores["EDU"]) scores["EDU"] = Math.Min(99, scores["EDU"] + gain);
            }
        }
        var job = Rules.Jobs.FirstOrDefault(j => j.Name == Job);
        if (job is null || !job.Attributes.Contains(Basis) || Job == "黑客" && !Modern ||
            string.IsNullOrWhiteSpace(Occupation) || Choices is null || Extra is null ||
            Profession is null || Interest is null) return "请核对职业、年代及技能选择。";

        var bases = new Dictionary<string, int>(Rules.Skills)
        {
            ["母语"] = scores["EDU"], ["闪避"] = scores["DEX"] / 2, ["信用评级"] = 0
        };
        if (!Modern) foreach (var name in Rules.Modern) bases.Remove(name);
        foreach (var name in Extra)
        {
            if (string.IsNullOrWhiteSpace(name) || name.Length > 40 ||
                name.IndexOf('（') is not (> 0) || !name.EndsWith('）') ||
                !Rules.Specialties.TryGetValue(name.Split('（')[0], out var value) || !bases.TryAdd(name, value))
                return "专攻名称无效或重复。";
        }
        if (Choices.Length != job.Slots.Length || Choices.Distinct().Count() != Choices.Length ||
            Choices.Where((name, i) => name is null || !bases.ContainsKey(name) || !Matches(job.Slots[i], name)).Any())
            return "本职技能选择不符合职业要求。";
        if (ProfessionCap is < 1 or > 99 || InterestCap is < 1 or > 99)
            return "技能上限请填写 1–99 的整数。";
        bool Invalid(KeyValuePair<string, int> p) => !bases.ContainsKey(p.Key) ||
            p.Key == "克苏鲁神话" || p.Value is < 0 or > 99;
        if (Profession.Any(p => Invalid(p) || p.Key != "信用评级" && !Choices.Contains(p.Key))
            || Interest.Any(Invalid) || Profession.Values.Sum() > 2 * (scores["EDU"] + scores[Basis])
            || Interest.Values.Sum() > 2 * scores["INT"]) return "本职或兴趣技能点分配无效。";
        var min = Job == "自定义" ? Low : job.Min;
        var max = Job == "自定义" ? High : job.Max;
        var skills = new List<SheetSkill>();
        foreach (var (name, start) in bases)
        {
            var work = Profession.GetValueOrDefault(name);
            var hobby = Interest.GetValueOrDefault(name);
            var total = start + work + hobby;
            if (name == "信用评级")
            {
                if (min < 0 || max > 99 || total < min || total > max)
                    return "信用评级超出职业范围。";
            }
            else
            {
                var cap = Choices.Contains(name) ? ProfessionCap : InterestCap;
                if (total > Math.Max(start, cap)) return $"{name} 超出技能上限 {cap}%。";
            }
            skills.Add(new() { Name = name, Value = total, Note = $"基础 {start} · 本职 {work} · 兴趣 {hobby}" });
        }
        string[] fields = ["形象描述", "思想与信念", "重要之人", "意义非凡之地", "宝贵之物", "特质"];
        if (Story is null || !fields.Contains(Key) || string.IsNullOrWhiteSpace(Story.GetValueOrDefault(Key))
            || fields.Count(k => !string.IsNullOrWhiteSpace(Story.GetValueOrDefault(k))) < 3)
            return "请写下至少三项背景，并标记关键背景连接。";
        sheet.Attributes = Labels.Select(p => new SheetAttribute
            { Key = p.Key, Label = p.Value, Value = scores[p.Key] }).ToList();
        sheet.Skills = skills;
        sheet.Combat = new SheetCombat
        {
            HitPoints = (scores["SIZ"] + scores["CON"]) / 10,
            Initiative = scores["DEX"], ProficiencyBonus = 0,
            Speed = (scores["STR"] < scores["SIZ"] && scores["DEX"] < scores["SIZ"] ? 7 :
                scores["STR"] > scores["SIZ"] && scores["DEX"] > scores["SIZ"] ? 9 : 8) - tier
        };
        return null;
    }
}
