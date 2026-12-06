# -*- coding: utf-8 -*-
"""按 5E 不全书（2014《玩家手册》）统一所有职业/子职/特性/法术译名。

覆盖范围：
- 职业名（邪术师 → 魔契师）与子职名（逸闻学院、诡术师、邪魔、至高妖精、
  旧日支配者、惑控学派、狂战士道途、图腾武者道途…）
- 子职特性名（以「5E 不全书」各子职页的标题为准）
- 法术名（以「5E 不全书」法术详述页的标题为准；含子职法术列表里的引用）
- 两个法术数据里的旧名（涅斯图魔法灵光、谭森浮碟术）

改 data/*.xlsx、tools/keyword_copy.json；改完重启后端同步。
用法：
    python tools/fix_all_terms.py --check
    python tools/fix_all_terms.py
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import re

from openpyxl import load_workbook

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
COPY_FILE = os.path.join(ROOT, "tools", "keyword_copy.json")

# (旧, 新, 正则保护)；保护为 None 时直接替换
TERM_MAP: list[tuple[str, str, str | None]] = [
    # 职业 / 子职
    ("邪术师", "魔契师", None),
    ("邪魔宗主", "邪魔", None),
    ("妖精宗主", "至高妖精", None),
    ("古神宗主", "旧日支配者", None),
    ("学识学院", "逸闻学院", None),
    ("奥术诡术师", "诡术师", None),
    ("附魔学派", "惑控学派", None),
    ("图腾武士", "图腾武者道途", r"图腾武士(?!道途)"),
    ("狂战士", "狂战士道途", r"狂战士(?!道途)"),
    # 野蛮人
    ("兽魂", "图腾精魄", None),
    ("图腾精魂", "兽之形", None),
    ("魂行者", "精魄行者", None),
    ("图腾调和", "图腾同调", None),
    ("无我", "无我狂暴", r"无我(?!狂暴)"),
    # 通用 / 吟游诗人
    ("额外熟练", "附赠熟练项", r"额外熟练(?!项)"),
    ("切割话语", "语出惊人", None),
    ("额外魔法秘密", "额外魔法奥秘", None),
    ("无懈可击", "超凡技艺", None),
    # 牧师
    ("祝福治疗", "神佑医者", None),
    ("至善治疗", "极效治疗", None),
    ("知识之力", "岁月知识", None),
    ("洞察过去", "透视过去", None),
    ("守护闪光", "守御闪光", None),
    ("黎明之光", "黎明曙光", None),
    ("强化闪光", "精通闪光", None),
    ("自然门徒", "自然侍僧", None),
    ("自然之魅", "魅惑动植物", None),
    ("自然大师", "自然之主", None),
    ("风暴门徒", "风暴狂怒", None),
    ("风暴之怒", "风暴降生", None),
    ("斗篷之影", "幽影斗篷", None),
    ("强化分身", "精通分身", None),
    ("战争指引", "导引打击", None),
    ("战争之神祝福", "战神祝福", None),
    ("战争化身", "战斗化身", None),
    ("守护者", "维持生命", None),
    # 游侠
    ("高效猎人防御", "高效猎人防术", None),
    # 游荡者
    ("快速手法", "快手", None),
    ("攀爬者", "梁上君子", None),
    ("极顶潜行", "极效潜行", None),
    ("盗贼反射", "窃盗本能", None),
    ("魔法伏击", "诡术伏击", None),
    ("诡术师妙手", "万能诡术", None),
    ("法术盗取", "法术窃贼", None),
    # 邪术师（现魔契师）
    ("妖精临世", "妖精仪态", None),
    ("迷雾回避", "雾遁", None),
    ("妖精防御", "斗转星移", None),
    ("黑暗幸灾乐祸", "幻影黑幕", None),
    ("邪魔韧性", "黑暗强运", None),
    ("邪魔抗性", "邪魔体魄", None),
    ("地狱之火", "直坠噩梦", None),
    ("心灵领域", "唤醒心灵", None),
    ("熵之护盾", "熵光结界", None),
    ("心灵屏障", "思维之盾", None),
    ("创造仆从", "创造奴仆", None),
    ("玄秘大师", "玄秘秘法", None),
    ("玄秘奥秘", "异界宗主", None),
    ("契约恩赐", "魔契恩泽", None),
    ("链契", "链之魔契", None),
    ("刃契", "刃之魔契", None),
    ("书契", "书之魔契", None),
    ("魔能大师", "魔能掌控", None),
    # 法师
    ("奥术守护", "奥术守御", None),
    ("强化守护", "投射守御", None),
    ("咒法学徒", "咒法学者", None),
    ("次级咒唤", "次级咒术", None),
    ("瞬发咒唤", "王车易位", None),
    ("专注咒唤", "咒法专注", None),
    ("持久咒唤", "强韧召唤", None),
    ("预言预兆", "预兆", None),
    ("专家预言", "预言专家", None),
    ("第三只眼", "天眼通", None),
    ("更大预兆", "高等预兆", None),
    ("附魔学者", "惑控学者", None),
    ("本能魅惑", "直觉魅惑", None),
    ("分裂附魔", "分裂惑控", None),
    ("附魔守护", "编演记忆", None),
    ("塑形法术", "法术塑形", None),
    ("强化塑能", "强效塑能", None),
    ("超载塑能", "超限导能", None),
    ("强化幻术", "精通次级幻象", None),
    ("幻象自我", "幻影化形", None),
    ("幻象现实", "亦真亦幻", None),
    ("恐怖收割", "惧怖收割", None),
    ("亡灵奴仆", "不死奴仆", None),
    ("不死之躯", "不死适应", None),
    ("变形石", "变化师之石", None),
    ("变形精通", "变形生物", None),
    ("大师变化", "变化宗师", None),
    # 法术
    ("尼斯特魔法灵光", "涅斯图魔法灵光", None),
    ("浮碟术", "谭森浮碟术", r"(?<!谭森)浮碟术"),
    ("火焰之墙", "火墙术", None),
    ("幻影之力", "魅影之力", None),
    ("千里眼", "鹰眼术", None),
    ("发送信息", "短讯术", None),
    ("念动力", "心灵遥控", None),
    ("模糊术", "朦胧术", None),
    ("梅尔夫强酸箭", "马友夫强酸箭", None),
    ("冰雨术", "雪雨暴", None),
    ("制造食水", "造粮术", None),
    ("控水术", "操控水体", None),
    ("幻景地形", "幻景", None),
    ("定位生物", "生物定位术", None),
    ("冰锥术", "寒冰锥", None),
    ("召唤元素生物", "咒唤元素", None),
    ("梦境术", "托梦术", None),
    ("幻影伪装", "伪装术", None),
    ("十字军斗篷", "十字军披风", None),
    ("灵魂守卫", "灵体卫士", None),
    ("死亡守护", "防死结界", None),
    ("卜卦术", "卜筮术", None),
    ("防侦测", "回避侦测", None),
    ("与死者交谈", "死者交谈", None),
    ("奥法之眼", "秘法眼", None),
    ("传说知识", "通晓传奇", None),
    ("捕捉藤蔓", "擒抱藤", None),
    ("修改记忆", "篡改记忆", None),
    ("目盲/耳聋术", "目盲术/耳聋术", None),
    ("圣化术", "圣居", None),
    ("疾风术", "造风术", None),
    ("粉碎术", "粉碎音波", None),
    ("毁灭波", "湮灭波", None),
    ("人类定身术", "定身类人", None),
    ("怪物定身术", "定身怪物", None),
    ("火焰球", "火球术", None),
    # 旧脚本里改错的名字，改回官方译名
    ("治疗重伤", "疗伤术", None),
    ("盾牌信仰", "虔诚护盾", None),
    ("雾隐术", "云雾术", None),
    ("创造火焰", "燃火术", None),
    ("五彩球", "繁彩球", None),
    ("找到魔宠", "寻获魔宠", None),
    ("谭森浮空碟", "谭森浮碟术", None),
    ("引导神箭", "光导箭", None),
    ("净化食粮", "净化饮食", None),
    ("造成重伤", "致伤术", None),
    ("荆棘鞭", "荆棘之鞭", None),
    ("抗性术", "抵抗术", None),
]

# 子职 H 列整段重写（官方特性名与法术名）
EXPLICIT_H: dict[int, str] = {
    15: "3 级：[狂怒] —— [狂暴]中可用附赠动作额外发动一次近战攻击；[狂暴]结束后获得一级力竭。\n"
    "6 级：[无我狂暴] —— [狂暴]中免疫[魅惑]与[恐慌]。\n"
    "10 级：[威慑之姿] —— 动作，30 尺内一个生物进行[感知][豁免]，失败陷入[恐慌]至你下回合结束，可再用动作延长。\n"
    "14 级：[报偿] —— 5 尺内生物攻击你时，可用反应反击。",
    16: "3 级：[精魄寻者] —— 仪式施展[野兽知觉]、[动物交谈]；[图腾精魄] —— 选择熊（[狂暴]中除心灵外全部伤害有[抗性]）、雕（[狂暴]中借机攻击有劣势、附赠动作疾走）或狼（[狂暴]中同伴攻击有优势）。\n"
    "6 级：[兽之形] —— 选择熊（负重翻倍）、雕（可看清 1 英里内细节）或狼（快速步调也能追踪，正常步调也能潜行）。\n"
    "10 级：[精魄行者] —— 仪式施展[问道自然]，图腾兽以精魄形态现身。\n"
    "14 级：[图腾同调] —— 熊（5 尺内能看见或听见你且能被恐慌的敌人，攻击你以外的目标有劣势）、雕（[狂暴]中可飞行）或狼（[狂暴]中附赠动作击倒）。",
    19: "1 级：[附赠熟练项]；[生命门徒] —— 治疗法术额外恢复 2 + 法术环阶 点生命。\n"
    "2 级：[引导神力]：[维持生命] —— 恢复 5 × 牧师等级 的生命，分配给 30 尺内生物（不超过上限一半）。\n"
    "6 级：[神佑医者] —— 你治疗他人时自己也恢复 2 + 法术环阶 点生命。\n"
    "8 级：[神圣打击] —— 武器命中追加 1d8 [光耀伤害]（14 级 2d8）。\n"
    "17 级：[极效治疗] —— 治疗法术取最大值。\n\n"
    "领域法术：常备，不占你每天可准备的数量，施展仍照常消耗[法术位]\n"
    "1 级：[祝福术]、[疗伤术]\n"
    "3 级：[次等复原术]、[灵体武器]\n"
    "5 级：[希望信标]、[回生术]\n"
    "7 级：[防死结界]、[信仰守卫]\n"
    "9 级：[群体疗伤术]、[死者复活]",
    20: "1 级：[知识祝福] —— 任选两项知识技能（奥秘 / 历史 / 自然 / 宗教）并获得[专精]，另学两门语言。\n"
    "2 级：[引导神力]：[岁月知识] —— 10 分钟内某项技能检定视为熟练满值。\n"
    "6 级：[引导神力]：[读心] —— 可阅读 60 尺内生物的表层思维。\n"
    "8 级：[强力施法] —— 戏法伤害 +[感知]调整值。\n"
    "17 级：[透视过去] —— 冥想 1 分钟，看到某物或某地的历史片段。\n\n"
    "领域法术：常备，不占你每天可准备的数量，施展仍照常消耗[法术位]\n"
    "1 级：[命令术]、[鉴定术]\n"
    "3 级：[卜筮术]、[暗示术]\n"
    "5 级：[回避侦测]、[死者交谈]\n"
    "7 级：[秘法眼]、[困惑术]\n"
    "9 级：[通晓传奇]、[探知术]",
    21: "1 级：[附赠戏法]（[光亮术]）；[守御闪光] —— 30 尺内生物攻击你时，用反应使其攻击有劣势。\n"
    "2 级：[引导神力]：[黎明曙光] —— 30 尺强光，敌对生物进行[体质][豁免]，失败受 2d10 + 等级 [光耀伤害]。\n"
    "6 级：[精通闪光] —— [守御闪光]可对友军使用。\n"
    "8 级：[强力施法] —— 戏法伤害 +[感知]调整值。\n"
    "17 级：[光冕] —— 60 尺强光，敌人对抗你的火焰与光耀法术有劣势。\n\n"
    "领域法术：常备，不占你每天可准备的数量，施展仍照常消耗[法术位]\n"
    "1 级：[燃烧之手]、[妖火]\n"
    "3 级：[炽焰法球]、[灼热射线]\n"
    "5 级：[昼明术]、[火球术]\n"
    "7 级：[信仰守卫]、[火墙术]\n"
    "9 级：[焰击术]、[探知术]",
    22: "1 级：[自然侍僧] —— 学一个德鲁伊戏法与一项技能熟练；[附赠熟练项] —— 获得重甲熟练。\n"
    "2 级：[引导神力]：[魅惑动植物] —— [魅惑] 30 尺内动物与植物 1 分钟。\n"
    "6 级：[抑制元素] —— 反应让 30 尺内生物受到的火焰、寒冷、闪电或酸蚀伤害减半。\n"
    "8 级：[神圣打击] —— 武器命中追加 1d8 [光耀伤害]（14 级 2d8）。\n"
    "17 级：[自然之主] —— 魅惑 30 尺内动物与植物并可命令其行动。\n\n"
    "领域法术：常备，不占你每天可准备的数量，施展仍照常消耗[法术位]\n"
    "1 级：[化兽为友]、[动物交谈]\n"
    "3 级：[树肤术]、[荆棘丛生]\n"
    "5 级：[植物滋长]、[风墙术]\n"
    "7 级：[支配野兽]、[擒抱藤]\n"
    "9 级：[疫病虫群]、[树跃术]",
    23: "1 级：[附赠熟练项]；[风暴狂怒] —— 被攻击时用反应，让 5 尺内攻击者受 2d8 闪电 / 雷鸣伤害。\n"
    "2 级：[引导神力]：[毁灭狂怒] —— 让一次闪电或雷鸣伤害取最大值。\n"
    "6 级：[雷霆打击] —— 闪电伤害击中大型或更小生物时推开 10 尺。\n"
    "8 级：[神圣打击] —— 武器命中追加 1d8 [光耀伤害]（14 级 2d8）。\n"
    "17 级：[风暴降生] —— 获得 60 尺飞行速度。\n\n"
    "领域法术：常备，不占你每天可准备的数量，施展仍照常消耗[法术位]\n"
    "1 级：[云雾术]、[雷鸣波]\n"
    "3 级：[造风术]、[粉碎音波]\n"
    "5 级：[召雷术]、[雪雨暴]\n"
    "7 级：[操控水体]、[冰风暴]\n"
    "9 级：[湮灭波]、[疫病虫群]",
    24: "1 级：[诡术祝福] —— 让 30 尺内一个生物在隐匿检定上有优势。\n"
    "2 级：[引导神力]：[召唤分身] —— 30 尺内制造幻影分身 1 分钟，可从其位置施法。\n"
    "6 级：[引导神力]：[幽影斗篷] —— 强光 / 微光中用动作隐形到下一回合。\n"
    "8 级：[神圣打击] —— 武器命中追加 1d8 [光耀伤害]（14 级 2d8）。\n"
    "17 级：[精通分身] —— 可同时维持四个分身。\n\n"
    "领域法术：常备，不占你每天可准备的数量，施展仍照常消耗[法术位]\n"
    "1 级：[魅惑类人]、[易容术]\n"
    "3 级：[镜影术]、[行动无踪]\n"
    "5 级：[闪现术]、[解除魔法]\n"
    "7 级：[任意门]、[变形术]\n"
    "9 级：[支配类人]、[篡改记忆]",
    25: "1 级：[额外熟练项]；[战争祭司] —— 攻击动作后可用附赠动作再发动一次武器攻击（感知调整值次 / 长休）。\n"
    "2 级：[引导神力]：[导引打击] —— 攻击检定 +10。\n"
    "6 级：[引导神力]：[战神祝福] —— 让 30 尺内生物的攻击检定 +10。\n"
    "8 级：[神圣打击] —— 武器命中追加 1d8 [光耀伤害]（14 级 2d8）。\n"
    "17 级：[战斗化身] —— 对非魔法武器伤害有[抗性]，攻击命中敌人时对方攻击你有劣势。\n\n"
    "领域法术：常备，不占你每天可准备的数量，施展仍照常消耗[法术位]\n"
    "1 级：[神恩]、[虔诚护盾]\n"
    "3 级：[魔化武器]、[灵体武器]\n"
    "5 级：[十字军披风]、[灵体卫士]\n"
    "7 级：[行动自如]、[石肤术]\n"
    "9 级：[焰击术]、[怪物定身术]",
    28: "3 级：[施法] —— 以[智力]施放法师法术（偏幻术 / 附魔）；[法师之手诈术] —— [法师之手]隐形，可开锁、偷窃、使用物品。\n"
    "9 级：[诡术伏击] —— 从隐匿状态施法时，目标[豁免]有劣势。\n"
    "13 级：[万能诡术] —— 可操控[法师之手]进行[偷袭]。\n"
    "17 级：[法术窃贼] —— 可偷取目标正在施展的法术。",
    27: "3 级：[附赠熟练项] —— 易容工具与毒药工具；[暗杀] —— 对未行动过的目标攻击有优势，命中即重击。\n"
    "9 级：[专业渗透] —— 可花时间伪造身份与伪装。\n"
    "13 级：[冒充者] —— 可完美复制他人身份。\n"
    "17 级：[致命一击] —— [偷袭]命中时目标进行[体质][豁免]，失败伤害翻倍。",
}

# 关键词行改名（不参与全局替换的少数词）
EXPLICIT_KEYWORDS = {
    "恐吓": ("威慑之姿", "恐吓", "威慑之姿"),
    "报复": ("报偿", "报复", "报偿"),
    "法师之手": ("法师之手诈术", None, None),
}

# 非关键词单元格补充修正（玄秘秘法/魔能掌控的说明）
EXPLICIT_CELLS: list[tuple[str, str, int, str, str]] = [
    (
        "职业.xlsx",
        "classes",
        12,
        "H",
        "[施法]：以[魅力]施放契约魔法，[法术位]短休结束后恢复。\n"
        "[异界宗主]：1 级选择宗主。\n"
        "[魔能祈唤]：2 级起学习[魔能祈唤]。\n"
        "[魔契恩泽]：3 级起选择链之魔契、刃之魔契或书之魔契。\n"
        "[玄秘秘法]：11/13/15/17 级各获得一个 6/7/8/9 环法术，完成长休后可以再次使用。\n"
        "[魔能掌控]：20 级起，花 1 分钟向宗主祈求，恢复所有已消耗的契约法术位。使用后需要完成一次长休，才能再次使用。",
    ),
    ("职业等级.xlsx", "levels", 253, "D", "获得一个 6 环玄秘秘法，完成长休后可以再次使用。"),
    ("职业等级.xlsx", "levels", 255, "C", "玄秘秘法"),
    ("职业等级.xlsx", "levels", 255, "D", "获得一个 7 环玄秘秘法，完成长休后可以再次使用。"),
    ("职业等级.xlsx", "levels", 257, "C", "玄秘秘法"),
    ("职业等级.xlsx", "levels", 257, "D", "获得一个 8 环玄秘秘法，完成长休后可以再次使用。"),
    ("职业等级.xlsx", "levels", 259, "D", "获得一个 9 环玄秘秘法，完成长休后可以再次使用。"),
    ("职业等级.xlsx", "levels", 262, "D", "花 1 分钟向宗主祈求，恢复所有已消耗的契约法术位。使用后需要完成一次长休，才能再次使用。"),
]

KEYWORD_CONTENT_FIXES: list[tuple[str, str, str]] = [
    ("魔契恩泽", "链之契约", "链之魔契"),
    ("魔契恩泽", "刃之契约", "刃之魔契"),
    ("魔契恩泽", "书之契约", "书之魔契"),
    ("专业渗透", "你能可靠地冒充者：", "你能可靠地伪造身份："),
    ("冒充者", "冒充者指一整套能自圆其说的假履历：", "冒充者特性让你拥有一整套能自圆其说的假履历："),
    ("骗子", "特性「冒充者」", "特性「假身份」"),
]

# 关键词冲突的消歧（官方同名但必须唯一 key）
REF_FIXES: list[tuple[str, str, int, str, str, str]] = [
    ("职业等级.xlsx", "levels", 243, "D", "[邪魔]", "[邪魔宗主]"),
    ("职业等级.xlsx", "levels", 248, "D", "[邪魔]", "[邪魔宗主]"),
    ("职业等级.xlsx", "levels", 252, "D", "[邪魔]", "[邪魔宗主]"),
    ("职业等级.xlsx", "levels", 256, "D", "[邪魔]", "[邪魔宗主]"),
    ("关键词.职业.xlsx", "keywords", 139, "F", "[邪魔]", "[邪魔宗主]"),
    ("子职.xlsx", "subclasses", 24, "H", "[幽影斗篷]", "[引导神力：幽影斗篷]"),
    ("关键词.职业.xlsx", "keywords", 286, "F", "[幽影斗篷]", "[引导神力：幽影斗篷]"),
    ("职业等级.xlsx", "levels", 182, "D", "[幽影斗篷]", "[引导神力：幽影斗篷]"),
]

BACKGROUND_FEATURE_MAP = {
    "信仰的庇护": "信仰庇护",
    "犯罪联系人": "罪犯接头人",
    "罪犯人脉": "罪犯接头人",
    "质朴好客": "好客乡民",
    "平民的款待": "好客乡民",
    "民谣": "人见人爱",
    "众目所望": "人见人爱",
    "公会会员": "公会成员",
    "发现": "研究发现",
    "权势": "特权地位",
    "研究者": "研究员",
    "学者": "研究员",
    "城市秘密": "城中秘密",
    "船的通道": "船家路子",
    "船运人脉": "船家路子",
}


def apply_map(text: str) -> str:
    for old, new, guard in TERM_MAP:
        if guard:
            text = re.sub(guard, new, text)
        else:
            text = text.replace(old, new)
    return text


def main() -> int:
    parser = argparse.ArgumentParser(description="按 5E 不全书统一职业/子职/法术译名")
    parser.add_argument("--check", action="store_true", help="只检查，不写文件")
    args = parser.parse_args()

    changed: list[str] = []

    for path in glob.glob(os.path.join(DATA, "*.xlsx")):
        workbook = load_workbook(path)
        name = os.path.basename(path)
        file_changed = False

        for worksheet in workbook.worksheets:
            for row in worksheet.iter_rows():
                for cell in row:
                    if isinstance(cell.value, str):
                        replaced = apply_map(cell.value)
                        if replaced != cell.value:
                            changed.append(f"{name}[{worksheet.title}]{cell.coordinate}")
                            file_changed = True
                            if not args.check:
                                cell.value = replaced

            if name.startswith("关键词.") and worksheet.title == "keywords":
                header = next(worksheet.iter_rows(min_row=1, max_row=1, values_only=True))
                cols = {str(v).strip(): i for i, v in enumerate(header) if v is not None}
                for row_index, row in enumerate(worksheet.iter_rows(min_row=2), start=2):
                    key = str(row[cols["key"]].value or "").strip()
                    if name == "关键词.职业.xlsx" and key in EXPLICIT_KEYWORDS:
                        new_key, old_text, new_text = EXPLICIT_KEYWORDS[key]
                        for col_name, value in (("key", new_key), ("title", new_key)):
                            cell = worksheet.cell(row=row_index, column=cols[col_name] + 1)
                            if cell.value != value:
                                changed.append(f"{name}[{worksheet.title}]{cell.coordinate} <- {key}")
                                file_changed = True
                                if not args.check:
                                    cell.value = value
                        if old_text:
                            for col_name in ("summary", "content"):
                                cell = worksheet.cell(row=row_index, column=cols[col_name] + 1)
                                if isinstance(cell.value, str) and old_text in cell.value:
                                    changed.append(f"{name}[{worksheet.title}]{cell.coordinate} <- {key}")
                                    file_changed = True
                                    if not args.check:
                                        cell.value = cell.value.replace(old_text, new_text)
                    for fix_key, old_text, new_text in KEYWORD_CONTENT_FIXES:
                        if key == fix_key:
                            cell = worksheet.cell(row=row_index, column=cols["content"] + 1)
                            if isinstance(cell.value, str) and old_text in cell.value:
                                changed.append(f"{name}[{worksheet.title}]{cell.coordinate} <- {key}")
                                file_changed = True
                                if not args.check:
                                    cell.value = cell.value.replace(old_text, new_text)

                    # 官方同名但 key 必须唯一：邪魔（怪物/宗主）与幽影斗篷（武僧/诡术领域）
                    if name == "关键词.职业.xlsx" and key == "邪魔":
                        for col_name, value in (("key", "邪魔宗主"), ("title", "邪魔")):
                            cell = worksheet.cell(row=row_index, column=cols[col_name] + 1)
                            if cell.value != value:
                                changed.append(f"{name}[{worksheet.title}]{cell.coordinate} <- 邪魔")
                                file_changed = True
                                if not args.check:
                                    cell.value = value
                    if key == "幽影斗篷" and str(worksheet.cell(row=row_index, column=cols["summary"] + 1).value or "").startswith("引导神力"):
                        for col_name in ("key", "title"):
                            cell = worksheet.cell(row=row_index, column=cols[col_name] + 1)
                            if cell.value != "引导神力：幽影斗篷":
                                changed.append(f"{name}[{worksheet.title}]{cell.coordinate} <- 幽影斗篷")
                                file_changed = True
                                if not args.check:
                                    cell.value = "引导神力：幽影斗篷"

            if name == "子职.xlsx" and worksheet.title == "subclasses":
                for row_index, new_text in EXPLICIT_H.items():
                    cell = worksheet.cell(row=row_index, column=8)
                    if cell.value != new_text:
                        changed.append(f"{name}[{worksheet.title}]H{row_index}")
                        file_changed = True
                        if not args.check:
                            cell.value = new_text

        for file_name, sheet_name, row_number, col_letter, value in EXPLICIT_CELLS:
            if file_name != name:
                continue
            worksheet = workbook[sheet_name] if sheet_name in workbook.sheetnames else workbook.worksheets[0]
            from openpyxl.utils import column_index_from_string

            cell = worksheet.cell(row=row_number, column=column_index_from_string(col_letter))
            if cell.value != value:
                changed.append(f"{name}[{worksheet.title}]{col_letter}{row_number}")
                file_changed = True
                if not args.check:
                    cell.value = value

        for file_name, sheet_name, row_number, col_letter, old_text, new_text in REF_FIXES:
            if file_name != name:
                continue
            worksheet = workbook[sheet_name] if sheet_name in workbook.sheetnames else workbook.worksheets[0]
            from openpyxl.utils import column_index_from_string

            cell = worksheet.cell(row=row_number, column=column_index_from_string(col_letter))
            if isinstance(cell.value, str) and old_text in cell.value:
                changed.append(f"{name}[{worksheet.title}]{col_letter}{row_number} <- {old_text}")
                file_changed = True
                if not args.check:
                    cell.value = cell.value.replace(old_text, new_text)

        if name == "背景详情.xlsx" and worksheet.title == "backgrounds":
            for row_index in range(2, worksheet.max_row + 1):
                cell = worksheet.cell(row=row_index, column=10)
                new_name = BACKGROUND_FEATURE_MAP.get(str(cell.value or "").strip())
                if new_name:
                    changed.append(f"{name}[{worksheet.title}]J{row_index}")
                    file_changed = True
                    if not args.check:
                        cell.value = new_name

        if name == "关键词.背景.xlsx" and worksheet.title == "keywords":
            header = next(worksheet.iter_rows(min_row=1, max_row=1, values_only=True))
            cols = {str(v).strip(): i for i, v in enumerate(header) if v is not None}
            for row_index in range(2, worksheet.max_row + 1):
                cell = worksheet.cell(row=row_index, column=cols["content"] + 1)
                if not isinstance(cell.value, str):
                    continue
                text = cell.value
                for old, new in BACKGROUND_FEATURE_MAP.items():
                    text = text.replace(f"特性「{old}」", f"特性「{new}」")
                if text != cell.value:
                    changed.append(f"{name}[{worksheet.title}]{cell.coordinate}")
                    file_changed = True
                    if not args.check:
                        cell.value = text

        if file_changed and not args.check:
            workbook.save(path)
        workbook.close()

    # keyword_copy.json：改名 + 文案替换
    with open(COPY_FILE, encoding="utf-8") as fh:
        copy = json.load(fh)

    for old, new, _guard in TERM_MAP:
        if old in copy:
            copy[new] = copy.pop(old)
    for old_key, new_key in (("邪魔", "邪魔宗主"), ("幽影斗篷", "引导神力：幽影斗篷")):
        if old_key in copy:
            copy[new_key] = copy.pop(old_key)
    if "异界宗主" in copy:
        copy["异界宗主"]["content"] = copy["异界宗主"]["content"].replace("[邪魔]", "[邪魔宗主]")
    for old_key, (new_key, old_text, new_text) in EXPLICIT_KEYWORDS.items():
        # keyword_copy.json 里的「法师之手」是法术词条，不是诡术师特性，别改名
        if old_key == "法师之手":
            continue
        if old_key in copy:
            copy[new_key] = copy.pop(old_key)
            if old_text:
                for field in ("summary", "content"):
                    if isinstance(copy[new_key].get(field), str):
                        copy[new_key][field] = copy[new_key][field].replace(old_text, new_text)

    for entry in copy.values():
        for field in ("summary", "content"):
            if isinstance(entry.get(field), str):
                entry[field] = apply_map(entry[field])
                for old, new in BACKGROUND_FEATURE_MAP.items():
                    entry[field] = entry[field].replace(f"特性「{old}」", f"特性「{new}」")

    for fix_key, old_text, new_text in KEYWORD_CONTENT_FIXES:
        entry = copy.get(fix_key)
        if not entry:
            continue
        for field in ("summary", "content"):
            if isinstance(entry.get(field), str):
                entry[field] = entry[field].replace(old_text, new_text)

    if not args.check:
        with open(COPY_FILE, "w", encoding="utf-8") as fh:
            json.dump(copy, fh, ensure_ascii=False, indent=1)
            fh.write("\n")

    print(f"{'将' if args.check else '已'}修改 {len(changed)} 处")
    for line in changed[:40]:
        print("  ", line)
    if len(changed) > 40:
        print(f"  ... 其余 {len(changed) - 40} 处")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
