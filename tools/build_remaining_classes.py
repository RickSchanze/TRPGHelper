#!/usr/bin/env python3
"""补上 PHB 2014 里还缺的 7 个职业与它们的子职（先只补文字，配图后续再生成）。

用法：
    python tools/build_remaining_classes.py           # 追加缺的职业/子职到 data/职业.xlsx、data/子职.xlsx
    python tools/build_remaining_classes.py --check   # 只校验是否已经存在

覆盖：野蛮人、吟游诗人、牧师、游荡者、术士、邪术师、法师，以及各自的 PHB 子职：
- 野蛮人：狂战士 / 图腾武士
- 吟游诗人：学识学院 / 勇气学院
- 牧师：生命 / 知识 / 光明 / 自然 / 风暴 / 诡术 / 战争 七个领域
- 游荡者：盗贼 / 刺客 / 奥术诡术师
- 术士：龙族血脉 / 狂野魔法
- 邪术师：邪魔宗主 / 古神宗主 / 妖精宗主
- 法师：防护 / 咒法 / 预言 / 附魔 / 塑能 / 幻术 / 死灵 / 变化 八个学派

imageUrl 先指向约定好的未来文件名（/static/classes/<id>.jpg、/static/subclasses/<class>-<sub>.jpg），
图还没生成时前端会显示主色块兜底。正文里的 [关键词] 只使用已有词条（豁免 / 魅惑 / 恐慌 / 法术位 等），
新职业的专有特性词条下一轮再补。
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import openpyxl

REPO_ROOT = Path(__file__).resolve().parent.parent
CLASS_FILE = REPO_ROOT / "data" / "职业.xlsx"
SUBCLASS_FILE = REPO_ROOT / "data" / "子职.xlsx"

ALL_SKILLS = "运动,体操,巧手,隐匿,奥秘,历史,调查,自然,宗教,驯兽,洞悉,医药,察觉,生存,欺瞒,威吓,表演,说服"

B = "[狂暴]"
CLASSES: list[dict[str, object]] = [
    {
        "id": "barbarian",
        "name": "野蛮人",
        "description": "靠怒火与肉体硬碰硬的战士。狂暴时伤害与抗性齐飞，血越少越难缠。",
        "hitDie": "d12",
        "primaryAbility": "力量",
        "features": (
            "[狂暴]：附赠动作进入狂暴 10 分钟，伤害 +2、力量检定与[豁免]有优势、受钝击 / 穿刺 / 挥砍伤害减半；短休恢复。\n"
            "[无甲防御]：未穿甲时 AC = 10 + [敏捷] + [体质]。\n"
            "鲁莽攻击：2 级起可放弃防御，本回合攻击有优势，敌人攻击你也有优势。\n"
            "危险感知：2 级起躲避陷阱的[敏捷][豁免]有优势。\n"
            "[额外攻击]：5 级起一回合可以攻击两次。\n"
            "快速移动：5 级起不穿重甲时速度 +10 尺。"
        ),
        "accent": "#8a3f2f",
        "savingThrows": "力量,体质",
        "spellcastingAbility": "",
        "skillChoiceCount": 2,
        "skillOptions": "驯兽,运动,威吓,自然,察觉,生存",
        "armor": "轻甲,中甲,盾",
        "weapons": "简易武器,军用武器",
    },
    {
        "id": "bard",
        "name": "吟游诗人",
        "description": "以音乐与言辞施法的多面手。激励同伴、拆穿敌人，关键法术随手就来。",
        "hitDie": "d8",
        "primaryAbility": "魅力",
        "features": (
            "[施法]：以[魅力]施放吟游诗人法术。\n"
            "吟游激励：附赠动作给 60 尺内同伴 1 枚激励骰（d6 起），可加到攻击 / 检定 / [豁免]。\n"
            "万事通：2 级起不含熟练的检定加一半熟练加值。\n"
            "休憩曲：2 级起短休时为同伴恢复额外生命。\n"
            "专精：3 级起两项技能获得专精。\n"
            "反制魅力：6 级起动作结束 30 尺内的[魅惑]与[恐慌]。\n"
            "魔法秘密：10 级起从任意职业法术里选学。"
        ),
        "accent": "#7a3f6b",
        "savingThrows": "敏捷,魅力",
        "spellcastingAbility": "魅力",
        "skillChoiceCount": 3,
        "skillOptions": ALL_SKILLS,
        "armor": "轻甲",
        "weapons": "简易武器,手弩,长剑,刺剑,短剑",
    },
    {
        "id": "cleric",
        "name": "牧师",
        "description": "神祇的代行者。用领域神术治疗、驱散与打击，队伍里的信仰支柱。",
        "hitDie": "d8",
        "primaryAbility": "感知",
        "features": (
            "[施法]：以[感知]准备并施放牧师法术。\n"
            "神圣领域：1 级选择领域，获得领域法术与特性。\n"
            "[引导神力]：2 级起引导神力效用，短休恢复。\n"
            "驱散亡灵：引导神力：30 尺内亡灵作[感知][豁免]，失败被驱散 1 分钟。\n"
            "神圣干预：10 级起可请求神祇直接干预。"
        ),
        "accent": "#c8a86a",
        "savingThrows": "感知,魅力",
        "spellcastingAbility": "感知",
        "skillChoiceCount": 2,
        "skillOptions": "历史,洞悉,医药,说服,宗教",
        "armor": "轻甲,中甲,盾",
        "weapons": "简易武器",
    },
    {
        "id": "rogue",
        "name": "游荡者",
        "description": "靠技巧与时机取胜的潜行者。偷袭、开锁、潜行，什么都懂一点，什么都做得漂亮。",
        "hitDie": "d8",
        "primaryAbility": "敏捷",
        "features": (
            "专精：1 级起两项技能获得专精。\n"
            "偷袭：1 级起每回合一次，对有优势或同伴在侧的目标追加伤害。\n"
            "盗贼黑话：1 级起掌握盗贼暗语与暗号。\n"
            "灵巧动作：2 级起附赠动作疾走、撤离或躲藏。\n"
            "狡猾闪避：5 级起被命中时用反应将伤害减半。\n"
            "可靠天赋：11 级起熟练技能检定低于 10 按 10 算。"
        ),
        "accent": "#4a4a5a",
        "savingThrows": "敏捷,智力",
        "spellcastingAbility": "",
        "skillChoiceCount": 4,
        "skillOptions": "体操,运动,欺瞒,洞悉,威吓,调查,察觉,表演,说服,巧手,隐匿",
        "armor": "轻甲",
        "weapons": "简易武器,手弩,长剑,刺剑,短剑",
    },
    {
        "id": "sorcerer",
        "name": "术士",
        "description": "血脉里流着魔法的天生施法者。用术法点扭曲法术，把有限的法术位用出花样。",
        "hitDie": "d6",
        "primaryAbility": "魅力",
        "features": (
            "[施法]：以[魅力]施放术士法术。\n"
            "术法起源：1 级选择血脉来源。\n"
            "术法点：2 级起获得术法点，可转化为[法术位]或反之。\n"
            "超魔法：3 级起消耗术法点强化法术（如瞬发、强效、孪生法术）。\n"
            "术法复苏：20 级起短休恢复 4 点术法点。"
        ),
        "accent": "#7a2f4a",
        "savingThrows": "体质,魅力",
        "spellcastingAbility": "魅力",
        "skillChoiceCount": 2,
        "skillOptions": "奥秘,欺瞒,洞悉,威吓,说服,宗教",
        "armor": "无",
        "weapons": "匕首,飞镖,投石索,长棍,轻弩",
    },
    {
        "id": "warlock",
        "name": "邪术师",
        "description": "与强大存在立约的施法者。法术位少但短休就回，靠魔能祈唤与契约恩赐打出花样。",
        "hitDie": "d8",
        "primaryAbility": "魅力",
        "features": (
            "[施法]：以[魅力]施放契约魔法，[法术位]短休恢复。\n"
            "玄秘奥秘：1 级选择宗主。\n"
            "魔能祈唤：2 级起学习魔能祈唤。\n"
            "契约恩赐：3 级起选择链契、刃契或书契。\n"
            "玄秘大师：11 级起获得额外[法术位]。"
        ),
        "accent": "#4a2f6b",
        "savingThrows": "感知,魅力",
        "spellcastingAbility": "魅力",
        "skillChoiceCount": 2,
        "skillOptions": "奥秘,欺瞒,历史,威吓,调查,自然,宗教",
        "armor": "轻甲",
        "weapons": "简易武器",
    },
    {
        "id": "wizard",
        "name": "法师",
        "description": "把魔法写进书里的学者。法术最多、最灵活，靠准备与奥术传统应对一切。",
        "hitDie": "d6",
        "primaryAbility": "智力",
        "features": (
            "[施法]：以[智力]施放法师法术，法术抄进法术书。\n"
            "奥术恢复：1 级起短休恢复部分[法术位]。\n"
            "奥术传统：2 级起选择学派。\n"
            "法术精通：18 级起选一个 1 环法术随意施展。\n"
            "法术大师：20 级起选两个 3 环法术随意施展。"
        ),
        "accent": "#3a4a8a",
        "savingThrows": "智力,感知",
        "spellcastingAbility": "智力",
        "skillChoiceCount": 2,
        "skillOptions": "奥秘,历史,洞悉,调查,医药,宗教",
        "armor": "无",
        "weapons": "匕首,飞镖,投石索,长棍,轻弩",
    },
]

SUBCLASSES: list[dict[str, object]] = [
    # 野蛮人
    {
        "id": "berserker",
        "classId": "barbarian",
        "name": "狂战士",
        "description": "以狂怒撕碎敌人的范型。狂暴时越打越凶，代价是战后的疲惫。",
        "accent": "#8a3f2f",
        "features": (
            "3 级：狂怒 —— 狂暴中可用附赠动作额外发动一次近战攻击；狂暴结束后获得一级疲劳。\n"
            "6 级：无我 —— 狂暴中免疫[魅惑]与[恐慌]。\n"
            "10 级：恐吓 —— 动作，30 尺内一个生物作[感知][豁免]，失败陷入[恐慌] 1 分钟。\n"
            "14 级：报复 —— 5 尺内生物攻击你时，可用反应反击。"
        ),
    },
    {
        "id": "totem-warrior",
        "classId": "barbarian",
        "name": "图腾武士",
        "description": "与兽灵结盟的范型。图腾赐予不同的战斗与生存能力。",
        "accent": "#5a6b3a",
        "features": (
            "3 级：兽魂 —— 选择熊（狂暴中除心灵外全部伤害有[抗性]）、鹰（狂暴中借机攻击有劣势、附赠动作疾走）或狼（狂暴中同伴攻击有优势）。\n"
            "6 级：图腾精魂 —— 选择熊（负重翻倍）、鹰（可看清 1 英里内细节）或狼（可追踪 1 英里内足迹）。\n"
            "10 级：魂行者 —— 仪式施展野兽知觉，可与动物交谈。\n"
            "14 级：图腾调和 —— 熊（5 尺内敌人对你攻击有劣势）、鹰（狂暴中可飞行）或狼（狂暴中附赠动作击倒）。"
        ),
    },
    # 吟游诗人
    {
        "id": "lore",
        "classId": "bard",
        "name": "学识学院",
        "description": "博学多闻的学院。用切割话语削弱敌人，偷学各职业法术。",
        "accent": "#7a3f6b",
        "features": (
            "3 级：额外熟练 —— 任选三项技能；切割话语 —— 反应消耗激励骰，从敌人检定中减去。\n"
            "6 级：额外魔法秘密 —— 从任意职业法术中选两个。\n"
            "14 级：无懈可击 —— 用激励骰强化自己的检定。"
        ),
    },
    {
        "id": "valor",
        "classId": "bard",
        "name": "勇气学院",
        "description": "以战歌鼓舞同伴的学院。能穿甲持盾，激励骰也能加伤害。",
        "accent": "#8a5a2b",
        "features": (
            "3 级：额外熟练 —— 中甲、盾与军用武器；战斗激励 —— 激励骰也可加到武器伤害或 AC。\n"
            "6 级：[额外攻击] —— 一回合攻击两次。\n"
            "14 级：战斗魔法 —— 施法后可用附赠动作发动一次武器攻击。"
        ),
    },
    # 牧师领域
    {
        "id": "life",
        "classId": "cleric",
        "name": "生命领域",
        "description": "以治疗与守护为核心。治疗法术效果更强，能引导神力恢复大量生命。",
        "accent": "#5a8a4a",
        "features": (
            "1 级：领域法术；生命门徒 —— 治疗法术额外恢复 2 + 法术环阶 点生命。\n"
            "2 级：[引导神力]：守护者 —— 恢复 5 × 牧师等级 的生命，分配给 30 尺内生物（不超过上限一半）。\n"
            "6 级：祝福治疗 —— 你治疗他人时自己也恢复 2 + 法术环阶 点生命。\n"
            "8 级：神圣打击 —— 武器命中追加 1d8 [光耀伤害]（14 级 2d8）。\n"
            "17 级：至善治疗 —— 治疗法术取最大值。"
        ),
    },
    {
        "id": "knowledge",
        "classId": "cleric",
        "name": "知识领域",
        "description": "博学与洞悉的领域。读心、预言，擅长知识检定。",
        "accent": "#4a5a8a",
        "features": (
            "1 级：领域法术；知识祝福 —— 任选两项知识技能（奥秘 / 历史 / 自然 / 宗教）并获得专精，另学两门语言。\n"
            "2 级：[引导神力]：知识之力 —— 10 分钟内某项技能检定视为熟练满值。\n"
            "6 级：读心 —— 可阅读 30 尺内生物的表层思维。\n"
            "8 级：神圣打击。\n"
            "17 级：洞察过去 —— 冥想 1 分钟，看到某物或某地的历史片段。"
        ),
    },
    {
        "id": "light",
        "classId": "cleric",
        "name": "光明领域",
        "description": "火焰与光耀的领域。用闪光与黎明之光灼烧敌人。",
        "accent": "#b8862f",
        "features": (
            "1 级：领域法术；守护闪光 —— 30 尺内生物攻击你时，用反应使其攻击有劣势。\n"
            "2 级：[引导神力]：黎明之光 —— 30 尺强光，敌对生物作[感知][豁免]，失败受 2d10 + 等级 [光耀伤害]。\n"
            "6 级：强化闪光 —— 守护闪光可对友军使用。\n"
            "8 级：神圣打击。\n"
            "17 级：光明冠冕 —— 60 尺强光，敌人对抗你的火焰与光耀法术有劣势。"
        ),
    },
    {
        "id": "nature",
        "classId": "cleric",
        "name": "自然领域",
        "description": "与自然结盟的领域。驾驭动植物、元素与草药。",
        "accent": "#3f6b4a",
        "features": (
            "1 级：领域法术；自然门徒 —— 学一个德鲁伊戏法与一项技能熟练。\n"
            "2 级：[引导神力]：自然之魅 —— [魅惑] 30 尺内动物与植物 1 分钟。\n"
            "6 级：抑制元素 —— 反应让 30 尺内生物受到的火焰、寒冷、闪电或酸蚀伤害减半。\n"
            "8 级：神圣打击。\n"
            "17 级：自然大师 —— 魅惑 30 尺内动物与植物并可命令其行动。"
        ),
    },
    {
        "id": "tempest",
        "classId": "cleric",
        "name": "风暴领域",
        "description": "雷霆与风暴的领域。重击与闪电，把敌人轰开。",
        "accent": "#3a5a8a",
        "features": (
            "1 级：领域法术；风暴门徒 —— 被攻击时用反应，让 5 尺内攻击者受 1d8 闪电 / 雷鸣伤害。\n"
            "2 级：[引导神力]：毁灭狂怒 —— 让一次闪电或雷鸣伤害取最大值。\n"
            "6 级：雷霆打击 —— 闪电伤害击中大型或更小生物时推开 10 尺。\n"
            "8 级：神圣打击。\n"
            "17 级：风暴之怒 —— 获得 60 尺飞行速度。"
        ),
    },
    {
        "id": "trickery",
        "classId": "cleric",
        "name": "诡术领域",
        "description": "欺骗与幻象的领域。分身、隐形，替同伴制造优势。",
        "accent": "#6b3f7a",
        "features": (
            "1 级：领域法术；诡术祝福 —— 让 30 尺内一个生物在隐匿检定上有优势。\n"
            "2 级：[引导神力]：召唤分身 —— 30 尺内制造幻影分身 1 分钟，可从其位置施法。\n"
            "6 级：斗篷之影 —— 强光 / 微光中用动作隐形到下一回合。\n"
            "8 级：神圣打击。\n"
            "17 级：强化分身 —— 可同时维持四个分身。"
        ),
    },
    {
        "id": "war",
        "classId": "cleric",
        "name": "战争领域",
        "description": "战斗与荣耀的领域。附赠动作额外攻击，引导神力保证命中。",
        "accent": "#8a3a2f",
        "features": (
            "1 级：领域法术；战争祭司 —— 攻击动作后可用附赠动作再发动一次武器攻击（感知调整值次 / 长休）。\n"
            "2 级：[引导神力]：战争指引 —— 攻击检定 +10。\n"
            "6 级：战争之神祝福 —— 让 30 尺内生物的攻击检定 +10。\n"
            "8 级：神圣打击。\n"
            "17 级：战争化身 —— 对非魔法武器伤害有[抗性]，攻击命中敌人时对方攻击你有劣势。"
        ),
    },
    # 游荡者
    {
        "id": "thief",
        "classId": "rogue",
        "name": "盗贼",
        "description": "靠手艺与身手吃饭的范型。开锁、扒窃、用魔法装置，动作快到不讲道理。",
        "accent": "#4a4a5a",
        "features": (
            "3 级：快速手法 —— 灵巧动作可额外用巧手、使用物品或开锁 / 解除陷阱。\n"
            "3 级：攀爬者 —— 获得攀爬速度，跳跃更远。\n"
            "9 级：极顶潜行 —— 半速移动时隐匿检定 +5。\n"
            "13 级：使用魔法装置 —— 可无视种族 / 职业要求使用魔法物品。\n"
            "17 级：盗贼反射 —— 首回合可行动两次。"
        ),
    },
    {
        "id": "assassin",
        "classId": "rogue",
        "name": "刺客",
        "description": "以伪装与毒药取命的范型。先手必中要害。",
        "accent": "#3a2f3a",
        "features": (
            "3 级：额外熟练 —— 易容工具与毒药工具；暗杀 —— 对未行动过的目标攻击有优势，命中即重击。\n"
            "9 级：精通伪装 —— 可花时间伪造身份与伪装。\n"
            "13 级：伪造身份 —— 可完美复制他人身份。\n"
            "17 级：死亡一击 —— 偷袭命中时目标作[体质][豁免]，失败伤害翻倍。"
        ),
    },
    {
        "id": "arcane-trickster",
        "classId": "rogue",
        "name": "奥术诡术师",
        "description": "偷学幻术与附魔的范型。用魔法之手配合偷袭。",
        "accent": "#4a3f7a",
        "features": (
            "3 级：[施法] —— 以[智力]施放法师法术（偏幻术 / 附魔）；法师之手 —— 法师之手隐形，可开锁、偷窃、使用物品。\n"
            "9 级：魔法伏击 —— 从隐匿状态施法时，目标[豁免]有劣势。\n"
            "13 级：诡术师妙手 —— 可操控法师之手进行偷袭。\n"
            "17 级：法术盗取 —— 可偷取目标正在施展的法术。"
        ),
    },
    # 术士
    {
        "id": "draconic",
        "classId": "sorcerer",
        "name": "龙族血脉",
        "description": "龙族血脉的术士。天生护甲、元素亲和，最终长出龙翼。",
        "accent": "#8a3a3a",
        "features": (
            "1 级：龙族体魄 —— 无甲时 AC = 13 + [敏捷]，生命上限每级 +1；选择龙种决定元素亲和。\n"
            "6 级：元素亲和 —— 与血脉同类元素法术伤害 +[魅力]调整值；耗 1 术法点获得[抗性]。\n"
            "14 级：龙翼 —— 附赠动作展开翅膀，获得 60 尺飞行。\n"
            "18 级：真龙姿态 —— 动作，60 尺内敌人作[感知][豁免]，失败陷入[恐慌] 1 分钟。"
        ),
    },
    {
        "id": "wild",
        "classId": "sorcerer",
        "name": "狂野魔法",
        "description": "狂野魔法的术士。法术随时可能炸开，混乱也能为你所用。",
        "accent": "#7a4a8a",
        "features": (
            "1 级：狂野魔法浪涌 —— 施法后 DM 可要求掷 d20，掷出 1 则触发狂野魔法；混乱之潮 —— 一次检定获得优势，之后 DM 可让你再掷狂野魔法。\n"
            "6 级：扭曲幸运 —— 花费 2 术法点，让生物的一次检定加 / 减 1d4。\n"
            "14 级：操控混沌 —— 掷狂野魔法效果时可掷两次取一。\n"
            "18 级：法术轰击 —— 法术伤害骰掷出 1 或 2 可重掷一次。"
        ),
    },
    # 邪术师
    {
        "id": "fiend",
        "classId": "warlock",
        "name": "邪魔宗主",
        "description": "与下层位面立约的邪术师。烧杀、抗性、把敌人拖进地狱。",
        "accent": "#6b2f2f",
        "features": (
            "1 级：黑暗赐福 —— 击杀敌人时获得临时生命 = [魅力]调整值 + 等级。\n"
            "6 级：邪魔韧性 —— 一次检定可加 d10。\n"
            "10 级：邪魔抗性 —— 长休后选择一种伤害类型获得[抗性]。\n"
            "14 级：地狱之火 —— 动作将一个生物拖入噩梦，受 10d10 心灵伤害。"
        ),
    },
    {
        "id": "great-old-one",
        "classId": "warlock",
        "name": "古神宗主",
        "description": "与不可名状者立约的邪术师。心灵、精神与疯狂。",
        "accent": "#3a3a5a",
        "features": (
            "1 级：心灵领域 —— 30 尺内可与生物心灵交流。\n"
            "6 级：熵之护盾 —— 反应让攻击你的生物攻击有劣势。\n"
            "10 级：心灵屏障 —— 抵抗心灵伤害并可反弹。\n"
            "14 级：创造仆从 —— 可[魅惑]一个生物长期为你服务。"
        ),
    },
    {
        "id": "archfey",
        "classId": "warlock",
        "name": "妖精宗主",
        "description": "与妖精荒野立约的邪术师。魅惑、迷雾与幻境。",
        "accent": "#5a3f6b",
        "features": (
            "1 级：妖精临世 —— 动作，10 尺内生物作[魅力][豁免]，失败被[魅惑]或[恐慌]。\n"
            "6 级：迷雾回避 —— 受伤时反应隐形并传送 60 尺。\n"
            "10 级：妖精防御 —— 免疫[魅惑]，并可反弹[魅惑]。\n"
            "14 级：黑暗幸灾乐祸 —— 制造幻境困住 60 尺内生物。"
        ),
    },
    # 法师学派
    {
        "id": "abjuration",
        "classId": "wizard",
        "name": "防护学派",
        "description": "以护盾与反制为核心的学派。",
        "accent": "#3a4a8a",
        "features": (
            "2 级：防护学者 —— 抄录防护法术更快更便宜；奥术守护 —— 施展防护法术时获得护盾（2 × 法师等级 + [智力]调整值）。\n"
            "6 级：强化守护 —— 护盾可转移给 30 尺内生物。\n"
            "10 级：精通防护 —— 反制 / 解除法术时加熟练加值。\n"
            "14 级：法术抗性 —— 对抗法术的[豁免]有优势，法术伤害减半。"
        ),
    },
    {
        "id": "conjuration",
        "classId": "wizard",
        "name": "咒法学派",
        "description": "召唤与传送的学派。",
        "accent": "#3a5a6b",
        "features": (
            "2 级：咒法学徒；次级咒唤 —— 制造一件小物件 1 小时。\n"
            "6 级：瞬发咒唤 —— 传送 30 尺或与他人交换位置。\n"
            "10 级：专注咒唤 —— 专注被打断时[豁免]有优势。\n"
            "14 级：持久咒唤 —— 召唤生物的生命上限提升。"
        ),
    },
    {
        "id": "divination",
        "classId": "wizard",
        "name": "预言学派",
        "description": "窥视未来的学派。",
        "accent": "#5a5a8a",
        "features": (
            "2 级：预言学者；预言预兆 —— 长休后掷两枚 d20 备用。\n"
            "6 级：专家预言 —— 施展预言法术可恢复[法术位]。\n"
            "10 级：第三只眼 —— 获得 60 尺黑暗视觉 / 看穿隐形 / 读唇（选一）。\n"
            "14 级：更大预兆 —— 预兆骰变三枚。"
        ),
    },
    {
        "id": "enchantment",
        "classId": "wizard",
        "name": "附魔学派",
        "description": "操控心灵的学派。",
        "accent": "#7a3f6b",
        "features": (
            "2 级：附魔学者；催眠凝视 —— 动作[魅惑] 5 尺内生物。\n"
            "6 级：本能魅惑 —— 被攻击时反应让攻击者换目标。\n"
            "10 级：分裂附魔 —— 单体附魔可作用两个目标。\n"
            "14 级：附魔守护 —— 可改写目标记忆。"
        ),
    },
    {
        "id": "evocation",
        "classId": "wizard",
        "name": "塑能学派",
        "description": "元素与能量的学派。",
        "accent": "#8a4a2f",
        "features": (
            "2 级：塑能学者；塑形法术 —— 法术范围可避开友军。\n"
            "6 级：强力戏法 —— 戏法未命中仍造成一半伤害。\n"
            "10 级：强化塑能 —— 塑能法术伤害 +[智力]调整值。\n"
            "14 级：超载塑能 —— 可让法术伤害取最大值，代价是自身受伤。"
        ),
    },
    {
        "id": "illusion",
        "classId": "wizard",
        "name": "幻术学派",
        "description": "欺骗感官的学派。",
        "accent": "#4a4a7a",
        "features": (
            "2 级：幻术学者；强化幻术 —— 次级幻象可同时发出声音与影像。\n"
            "6 级：易变幻象 —— 可改变已施展的幻象。\n"
            "10 级：幻象真实 —— 可让幻象短暂成真。\n"
            "14 级：幻象现实 —— 幻象中的物体可短暂成真。"
        ),
    },
    {
        "id": "necromancy",
        "classId": "wizard",
        "name": "死灵学派",
        "description": "死亡与负能量的学派。",
        "accent": "#3a4a3a",
        "features": (
            "2 级：死灵学者；恐怖收割 —— 法术击杀生物时恢复生命。\n"
            "6 级：亡灵奴仆 —— 召唤的亡灵更强更多。\n"
            "10 级：不死之躯 —— 免疫衰老，生命上限不再因负能量减少。\n"
            "14 级：命令亡灵 —— 可魅惑 / 控制亡灵。"
        ),
    },
    {
        "id": "transmutation",
        "classId": "wizard",
        "name": "变化学派",
        "description": "改变物质与形态的学派。",
        "accent": "#6b5a3a",
        "features": (
            "2 级：变化学者；次级炼金 —— 改变物质的物理性质。\n"
            "6 级：变形石 —— 制作提升能力 / [抗性]的石头。\n"
            "10 级：变形精通 —— 可变形为其他生物。\n"
            "14 级：大师变化 —— 可转化物质、复活死者或恢复青春。"
        ),
    },
]


def append_classes() -> None:
    workbook = openpyxl.load_workbook(CLASS_FILE)
    sheet = workbook["classes"]
    headers = [cell.value for cell in sheet[1]]
    existing = {str(row[0] or "").strip() for row in sheet.iter_rows(min_row=2, values_only=True)}

    for item in CLASSES:
        if item["id"] in existing:
            print("跳过已存在的职业", item["id"])
            continue
        values = {
            "id": item["id"],
            "systemId": "dnd5e",
            "name": item["name"],
            "description": item["description"],
            "hitDie": item["hitDie"],
            "primaryAbility": item["primaryAbility"],
            "imageUrl": f"/static/classes/{item['id']}.jpg",
            "features": item["features"],
            "accent": item["accent"],
            "savingThrows": item["savingThrows"],
            "spellcastingAbility": item["spellcastingAbility"],
            "skillChoiceCount": item["skillChoiceCount"],
            "skillOptions": item["skillOptions"],
            "armorProficiencies": item["armor"],
            "weaponProficiencies": item["weapons"],
        }
        sheet.append([values.get(header) for header in headers])
        print("添加职业", item["id"], item["name"])
    workbook.save(CLASS_FILE)


def append_subclasses() -> None:
    workbook = openpyxl.load_workbook(SUBCLASS_FILE)
    sheet = workbook["subclasses"]
    headers = [cell.value for cell in sheet[1]]
    existing = {str(row[1] or "").strip() for row in sheet.iter_rows(min_row=2, values_only=True)}

    for item in SUBCLASSES:
        if item["id"] in existing:
            print("跳过已存在的子职", item["id"])
            continue
        values = {
            "systemId": "dnd5e",
            "id": item["id"],
            "classId": item["classId"],
            "name": item["name"],
            "description": item["description"],
            "imageUrl": f"/static/subclasses/{item['classId']}-{item['id']}.jpg",
            "accent": item["accent"],
            "features": item["features"],
        }
        sheet.append([values.get(header) for header in headers])
        print("添加子职", item["id"], item["name"])
    workbook.save(SUBCLASS_FILE)


def check() -> int:
    problems: list[str] = []
    class_wb = openpyxl.load_workbook(CLASS_FILE, data_only=True)
    class_headers = [c.value for c in class_wb["classes"][1]]
    class_rows = {
        str(row[class_headers.index("id")]): row
        for row in class_wb["classes"].iter_rows(min_row=2, values_only=True)
        if row and row[class_headers.index("id")]
    }
    for item in CLASSES:
        row = class_rows.get(item["id"])
        if row is None:
            problems.append(f"职业.xlsx 缺少 {item['id']}")
            continue
        if row[class_headers.index("name")] != item["name"]:
            problems.append(f"职业 {item['id']} 名称不一致")
        if row[class_headers.index("imageUrl")] != f"/static/classes/{item['id']}.jpg":
            problems.append(f"职业 {item['id']} imageUrl 不一致")

    sub_wb = openpyxl.load_workbook(SUBCLASS_FILE, data_only=True)
    sub_headers = [c.value for c in sub_wb["subclasses"][1]]
    sub_rows = {
        str(row[sub_headers.index("id")]): row
        for row in sub_wb["subclasses"].iter_rows(min_row=2, values_only=True)
        if row and row[sub_headers.index("id")]
    }
    for item in SUBCLASSES:
        row = sub_rows.get(item["id"])
        if row is None:
            problems.append(f"子职.xlsx 缺少 {item['id']}")
            continue
        if row[sub_headers.index("classId")] != item["classId"]:
            problems.append(f"子职 {item['id']} classId 不一致")

    for problem in problems:
        print("-", problem)
    print(f"职业 {len(CLASSES)} 个子职 {len(SUBCLASSES)} 个：{'全部就位' if not problems else '有缺失'}")
    return 1 if problems else 0


def main() -> int:
    parser = argparse.ArgumentParser(description="补齐 5E 缺失职业与子职的文字内容")
    parser.add_argument("--check", action="store_true", help="只校验，不写文件")
    args = parser.parse_args()
    if args.check:
        return check()
    append_classes()
    append_subclasses()
    return 0


if __name__ == "__main__":
    sys.exit(main())
