using TRPGHelper.Domain.Cards;

namespace TRPGHelper.Tests;

public sealed class InvestigatorTests
{
    private sealed class Dice(params int[] values) : Random
    {
        private readonly Queue<int> _values = new(values);
        public override int Next(int minValue, int maxValue)
        {
            var value = _values.Dequeue();
            Assert.InRange(value, minValue, maxValue - 1);
            return value;
        }
    }

    [Fact]
    public void DevelopmentClearsChecksPreservesPointsAndAwardsSanityOnce()
    {
        var investigator = Journalist();
        var sheet = new CharacterSheet();
        Assert.Null(investigator.Apply(sheet));
        SheetSkill Skill() => sheet.Skills.Single(s => s.Name == "侦查");
        var initial = Skill().Value;
        investigator.Checks.Add("侦查");
        investigator.Develop(sheet, new Dice(initial));
        Assert.Empty(investigator.Checks);
        Assert.Equal(initial, Skill().Value);
        investigator.Improvements["侦查"] = 89 - initial;
        Assert.Null(investigator.Apply(sheet));
        sheet.ResourceValues["san"] = 98;
        investigator.Checks.Add("侦查");
        investigator.Develop(sheet, new Dice(90, 10, 4, 5));
        Assert.Equal(99, sheet.ResourceValues["san"]);
        Assert.Equal(99, Skill().Value);
        investigator.Checks.Add("侦查");
        investigator.Develop(sheet, new Dice(96, 3));
        Assert.Null(investigator.Apply(sheet));
        Assert.Equal(102, Skill().Value);
        Assert.Equal(30, investigator.Profession["侦查"]);
        Assert.False(Investigator.CanCheck("信用评级"));
        Assert.False(Investigator.CanCheck("克苏鲁神话"));
    }

    private static Investigator Journalist(int age = 25, string method = "roll", int budget = 460,
        string job = "记者", string[]? choices = null) => new()
    {
        Age = age, Method = method, PointBudget = budget,
        BaseScores = new()
        {
            ["STR"] = 55, ["CON"] = 55, ["SIZ"] = 55, ["DEX"] = 55, ["APP"] = 55,
            ["INT"] = 55, ["POW"] = 55, ["EDU"] = 75, ["Luck"] = 30
        },
        Education = [76, 10, 85, 2, 100, 10, 96, 6],
        SecondLuck = 70,
        Job = job, Basis = "EDU",
        Choices = choices ?? ["艺术与手艺（摄影）", "历史", "图书馆使用", "其他语言（西班牙语）", "说服", "心理学", "侦查", "聆听"],
        Extra = ["其他语言（西班牙语）"],
        Profession = new() { ["信用评级"] = 15, ["侦查"] = 30 },
        Interest = new() { ["侦查"] = 5 },
        Story = new() { ["形象描述"] = "圆框眼镜", ["思想与信念"] = "凡事求证", ["重要之人"] = "妹妹" },
        Key = "重要之人"
    };

    [Fact]
    public void MissionaryIncludesFirstAidAndLegacySheetsCanStillBeLoaded()
    {
        string[] skills = ["艺术与手艺（摄影）", "急救", "机械维修", "医学", "博物学", "说服", "侦查", "聆听"];
        var current = Journalist(job: "传教士", choices: skills);
        current.Profession["急救"] = 10;
        Assert.Null(current.Apply(new CharacterSheet()));
        var legacy = Journalist(job: "传教士", choices: skills.Where(s => s != "急救").ToArray());
        Assert.Null(legacy.Apply(new CharacterSheet()));
        current.Choices[1] = "游泳";
        Assert.Contains("本职技能", current.Apply(new CharacterSheet()));
    }

    [Fact]
    public void SkillCapsUseTheOccupationAndIncludeBaseAndBothPools()
    {
        var c = Journalist();
        c.Profession["侦查"] = 50;
        c.Interest["游泳"] = 40;
        var sheet = new CharacterSheet();
        Assert.Null(c.Apply(sheet));
        Assert.Equal(80, sheet.Skills.Single(s => s.Name == "侦查").Value);
        Assert.Equal(60, sheet.Skills.Single(s => s.Name == "游泳").Value);
        c.Interest["侦查"]++;
        Assert.Contains("侦查", c.Apply(sheet));
        c.Interest["侦查"]--;
        c.Interest["游泳"]++;
        Assert.Contains("游泳", c.Apply(sheet));
        c.Choices[7] = "游泳";
        Assert.Null(c.Apply(sheet));
    }

    [Fact]
    public void HighNaturalSkillKeepsItsBaseButCannotReceiveExtraPoints()
    {
        var c = Journalist();
        var sheet = new CharacterSheet();
        Assert.Null(c.Apply(sheet));
        Assert.Equal(85, sheet.Skills.Single(s => s.Name == "母语").Value);
        c.Interest["母语"] = 1;
        Assert.Contains("母语", c.Apply(sheet));
    }

    [Theory]
    [InlineData(90, 70, true)]
    [InlineData(89, 70, false)]
    [InlineData(90, 69, false)]
    [InlineData(100, 70, false)]
    [InlineData(90, 100, false)]
    [InlineData(0, 70, false)]
    [InlineData(90, 0, false)]
    public void AppliesPlayerSelectedCaps(int professionCap, int interestCap, bool valid)
    {
        var c = Journalist();
        c.ProfessionCap = professionCap;
        c.InterestCap = interestCap;
        c.Profession["侦查"] = 60;
        c.Interest["游泳"] = 50;
        Assert.Equal(valid, c.Apply(new CharacterSheet()) is null);
    }

    [Theory]
    [InlineData(15, 5, 70, 70, 8)]
    [InlineData(19, 5, 70, 70, 8)]
    [InlineData(20, 0, 85, 30, 8)]
    [InlineData(39, 0, 85, 30, 8)]
    [InlineData(40, 5, 85, 30, 7)]
    [InlineData(50, 10, 95, 30, 6)]
    [InlineData(60, 20, 99, 30, 5)]
    [InlineData(70, 40, 99, 30, 4)]
    [InlineData(89, 80, 99, 30, 3)]
    public void AppliesAgeOnceAndRecalculatesTheSheet(int age, int cost, int edu, int luck, int mov)
    {
        var c = Journalist(age);
        c.Loss["STR"] = Math.Min(50, cost);
        if (cost > 50) c.Loss["CON"] = cost - 50;
        var sheet = new CharacterSheet();
        Assert.Null(c.Apply(sheet));
        Assert.Null(c.Apply(sheet));
        Assert.Equal(edu, sheet.Attributes.Single(a => a.Key == "EDU").Value);
        Assert.Equal(luck, sheet.Attributes.Single(a => a.Key == "Luck").Value);
        Assert.Equal(edu, sheet.Skills.Single(s => s.Name == "母语").Value);
        Assert.Equal(27, sheet.Skills.Single(s => s.Name == "闪避").Value);
        Assert.Equal(60, sheet.Skills.Single(s => s.Name == "侦查").Value);
        Assert.Equal(1, sheet.Skills.Single(s => s.Name == "其他语言（西班牙语）").Value);
        Assert.Equal(mov, sheet.Combat.Speed);
        Assert.Equal(cost > 50 ? 8 : 11, sheet.Combat.HitPoints);
        Assert.Equal(55, sheet.Combat.Initiative);
    }

    [Fact]
    public void RejectsInvalidChoicesAndOverspending()
    {
        Action<Investigator>[] changes =
        [
            c => c.Loss["STR"] = 1,
            c => c.BaseScores["EDU"] = 35,
            c => c.BaseScores["POW"] = 56,
            c => c.Choices[4] = "游泳",
            c => c.Choices[7] = "侦查",
            c => c.Interest["计算机使用"] = 5,
            c => c.Interest["克苏鲁神话"] = 1,
            c => c.Profession["游泳"] = 10,
            c => c.Profession["信用评级"] = 31,
            c => c.Profession["侦查"] = 70,
            c => { c.Interest["游泳"] = 40; c.Interest["跳跃"] = 40; c.Interest["急救"] = 30; },
            c => { foreach (var key in c.Choices) c.Profession[key] = 50; },
            c => c.Story.Remove("重要之人")
        ];
        foreach (var change in changes)
        {
            var c = Journalist();
            change(c);
            Assert.NotNull(c.Apply(new CharacterSheet()));
        }
    }

    [Fact]
    public void OldCardsDefaultTo460() => Assert.Equal(460, new Investigator().PointBudget);

    [Theory]
    [InlineData(420)]
    [InlineData(460)]
    [InlineData(487)]
    public void PointBuyExcludesLuckAndRequiresChosenBudget(int budget)
    {
        var c = Journalist(method: "buy", budget: budget);
        c.BaseScores["CON"] += budget - 460;
        c.BaseScores["Luck"] = 90;
        Assert.Null(c.Apply(new CharacterSheet()));
        c.BaseScores["CON"]++;
        Assert.NotNull(c.Apply(new CharacterSheet()));
    }
}
