#!/usr/bin/env python3
"""补齐新职业的「详情页」等级成长（data/职业等级.xlsx），并顺手补上等级表里用到的词条。

用法：
    python tools/build_class_levels.py           # 追加 7 个职业的 1-20 级成长
    python tools/build_class_levels.py --check   # 只校验

覆盖：野蛮人 / 吟游诗人 / 牧师 / 游荡者 / 术士 / 魔契师 / 法师。
等级表沿用现有 5 个职业的写法：每级列出职业特性；3/6/10/14 等子职节点写各子职的对应特性；
有法术位的职业在空级补「法术位提升」；4/8/12/16/19 级统一补「属性值提升」（游荡者 10 级也有）。
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

import openpyxl

REPO_ROOT = Path(__file__).resolve().parent.parent
LEVEL_FILE = REPO_ROOT / "data" / "职业等级.xlsx"
SUBCLASS_FILE = REPO_ROOT / "data" / "子职.xlsx"
KEYWORD_FILE = REPO_ROOT / "data" / "关键词.职业.xlsx"

ASI = "一项属性 +2，或两项各 +1，或换一个[专长]（属性上限 20）。"
SLOT = "没有新增职业特性，[法术位]按表提升。"
ASI_LEVELS = {4, 8, 12, 16, 19}
CASTER_CLASSES = {"吟游诗人", "牧师", "术士", "魔契师", "法师"}

# (等级, 标题, 说明)
FEATURES: dict[str, list[tuple[int, str, str]]] = {
    "野蛮人": [
        (1, "狂暴", "附赠动作进入[狂暴] 10 分钟：伤害 +2、力量检定与[豁免]有优势、受钝击 / 穿刺 / 挥砍伤害减半；短休恢复。"),
        (1, "无甲防御", "未穿甲时 AC = 10 + [敏捷] + [体质]。"),
        (2, "鲁莽攻击", "本回合攻击有优势，敌人攻击你也有优势。"),
        (2, "危险感知", "躲避陷阱的[敏捷][豁免]有优势。"),
        (3, "原初之道", "选择[狂战士道途]或[图腾武者道途]，3/6/10/14 级获得对应特性。"),
        (5, "快速移动", "不穿重甲时速度 +10 尺。"),
        (5, "额外攻击", "一回合可以攻击两次。"),
        (6, "原初之道特性", "[狂战士道途]：[无我狂暴]；[图腾武者道途]：[兽之形]。"),
        (7, "野性直觉", "先攻 +5；被突袭时仍可行动。"),
        (9, "残暴重击", "重击时额外掷 1 个伤害骰。"),
        (10, "原初之道特性", "[狂战士道途]：[威慑之姿]；[图腾武者道途]：[精魄行者]。"),
        (13, "残暴重击", "重击时额外掷 2 个伤害骰。"),
        (14, "原初之道特性", "[狂战士道途]：[报偿]；[图腾武者道途]：[图腾同调]。"),
        (15, "持久狂暴", "狂暴不会因未受伤或未攻击而提前结束。"),
        (17, "残暴重击", "重击时额外掷 3 个伤害骰。"),
        (18, "不屈之力", "力量检定可把结果视为不低于力量值。"),
        (20, "原初斗士", "力量与体质上限提升到 24。"),
    ],
    "吟游诗人": [
        (1, "施法", "以[魅力]施放吟游诗人法术。"),
        (1, "吟游激励", "附赠动作给同伴 1 枚激励骰（d6 起），可加到攻击 / 检定 / [豁免]。"),
        (2, "万事通", "不含熟练的检定加一半熟练加值。"),
        (2, "休憩曲", "短休时为同伴恢复额外生命。"),
        (3, "专精", "两项技能获得专精。"),
        (3, "学院", "选择[逸闻学院]或[勇气学院]。"),
        (5, "激励骰提升", "激励骰变为 d8；短休或长休后恢复全部激励骰。"),
        (6, "反制魅力", "动作结束 30 尺内的[魅惑]与[恐慌]。"),
        (6, "学院特性", "[逸闻学院]：[额外魔法奥秘]；[勇气学院]：[额外攻击]。"),
        (9, "休憩曲提升", "休憩曲恢复量变为 d8。"),
        (10, "激励骰提升", "激励骰变为 d10；学会[魔法秘密]（任选两个法术）。"),
        (13, "休憩曲提升", "休憩曲恢复量变为 d10。"),
        (14, "学院特性", "[逸闻学院]：[超凡技艺]；[勇气学院]：[战斗魔法]。"),
        (15, "激励骰提升", "激励骰变为 d12。"),
        (17, "休憩曲提升", "休憩曲恢复量变为 d12。"),
        (18, "魔法秘密", "再学两个任意职业的法术。"),
        (20, "无上灵感", "先攻投掷时若没有激励骰，恢复 1 枚。"),
    ],
    "牧师": [
        (1, "施法", "以[感知]准备并施放牧师法术。"),
        (1, "神圣领域", "选择领域：生命 / 知识 / 光明 / 自然 / 风暴 / 诡术 / 战争。"),
        (2, "引导神力", "获得引导神力：驱散亡灵，短休恢复。"),
        (2, "驱散亡灵", "30 尺内亡灵作[感知][豁免]，失败被驱散 1 分钟。"),
        (5, "摧毁亡灵", "驱散亡灵可摧毁 CR 1/2 及以下的亡灵。"),
        (6, "领域特性", "[生命领域]：[神佑医者]；[知识领域]：[读心]；[光明领域]：[精通闪光]；"
                     "[自然领域]：[抑制元素]；[风暴领域]：[雷霆打击]；[诡术领域]：[幽影斗篷]；[战争领域]：[战神祝福]。"),
        (8, "神圣打击", "武器命中追加 1d8 [光耀伤害]（14 级 2d8）。"),
        (10, "神圣干预", "可请求神祇直接干预，成功则实现一个愿望级效果。"),
        (11, "摧毁亡灵提升", "可摧毁 CR 1 及以下的亡灵。"),
        (14, "摧毁亡灵提升", "可摧毁 CR 2 及以下的亡灵。"),
        (17, "摧毁亡灵提升", "可摧毁 CR 3 及以下的亡灵。"),
        (17, "领域特性", "[生命领域]：[极效治疗]；[知识领域]：[透视过去]；[光明领域]：[光明冠冕]；"
                       "[自然领域]：[自然之主]；[风暴领域]：[风暴降生]；[诡术领域]：[精通分身]；[战争领域]：[战斗化身]。"),
        (20, "神圣干预强化", "神圣干预不再需要掷骰，直接成功。"),
    ],
    "游荡者": [
        (1, "专精", "两项技能获得专精。"),
        (1, "偷袭", "每回合一次，对有优势或同伴在侧的目标追加 1d6 伤害。"),
        (1, "盗贼黑话", "掌握盗贼暗语与暗号。"),
        (2, "灵巧动作", "附赠动作疾走、撤离或躲藏。"),
        (3, "盗贼范型", "选择[盗贼]、[刺客]或[诡术师]。"),
        (5, "狡猾闪避", "被命中时用反应将伤害减半。"),
        (6, "专精", "再选两项技能获得专精。"),
        (7, "闪避", "[敏捷][豁免]成功时免伤，失败时只受一半伤害。"),
        (9, "范型特性", "[盗贼]：[极效潜行]；[刺客]：[专业渗透]；[诡术师]：[诡术伏击]。"),
        (11, "可靠天赋", "熟练技能检定低于 10 时按 10 算。"),
        (13, "范型特性", "[盗贼]：[使用魔法装置]；[刺客]：[冒充者]；[诡术师]：[万能诡术]。"),
        (14, "盲感", "10 尺内可感知隐形生物。"),
        (15, "滑溜心智", "[感知][豁免]获得熟练。"),
        (17, "范型特性", "[盗贼]：[窃盗本能]；[刺客]：[致命一击]；[诡术师]：[法术窃贼]。"),
        (18, "飘忽不定", "任何攻击你的攻击检定都不会有优势。"),
        (20, "幸运一击", "短休或长休一次，可把一次失败的检定改为成功。"),
    ],
    "术士": [
        (1, "施法", "以[魅力]施放术士法术。"),
        (1, "术法起源", "选择[龙族血脉]或[狂野魔法]。"),
        (2, "术法点", "获得术法点，可转化为[法术位]或反之。"),
        (3, "超魔法", "消耗术法点强化法术（如瞬发、强效、孪生法术）。"),
        (6, "起源特性", "[龙族血脉]：[元素亲和]；[狂野魔法]：[扭曲幸运]。"),
        (10, "超魔法", "再学一个超魔法选项。"),
        (14, "起源特性", "[龙族血脉]：[龙翼]；[狂野魔法]：[操控混沌]。"),
        (17, "超魔法", "再学一个超魔法选项。"),
        (18, "起源特性", "[龙族血脉]：[真龙姿态]；[狂野魔法]：[法术轰击]。"),
        (20, "术法复苏", "短休恢复 4 点术法点。"),
    ],
    "魔契师": [
        (1, "施法", "以[魅力]施放契约魔法，[法术位]短休恢复。"),
        (1, "异界宗主", "选择宗主：[邪魔]、[旧日支配者]或[至高妖精]。"),
        (2, "魔能祈唤", "学习两项魔能祈唤。"),
        (3, "魔契恩泽", "选择链之魔契、刃之魔契或书之魔契。"),
        (6, "宗主特性", "[邪魔]：[黑暗强运]；[旧日支配者]：[熵光结界]；[至高妖精]：[雾遁]。"),
        (10, "宗主特性", "[邪魔]：[邪魔体魄]；[旧日支配者]：[思维之盾]；[至高妖精]：[斗转星移]。"),
        (11, "玄秘秘法", "获得第三个 5 环[法术位]。"),
        (14, "宗主特性", "[邪魔]：[直坠噩梦]；[旧日支配者]：[创造奴仆]；[至高妖精]：[幻影黑幕]。"),
        (17, "玄秘秘法", "获得第四个 5 环[法术位]。"),
        (20, "魔能掌控", "短休或长休时，可恢复全部契约法术位。"),
    ],
    "法师": [
        (1, "施法", "以[智力]施放法师法术，法术抄进法术书。"),
        (1, "奥术恢复", "短休恢复部分[法术位]。"),
        (2, "奥术传统", "选择学派：防护 / 咒法 / 预言 / 附魔 / 塑能 / 幻术 / 死灵 / 变化。"),
        (6, "学派特性", "[防护学派]：[投射守御]；[咒法学派]：[王车易位]；[预言学派]：[预言专家]；[惑控学派]：[直觉魅惑]；"
                      "[塑能学派]：[强力戏法]；[幻术学派]：[易变幻象]；[死灵学派]：[不死奴仆]；[变化学派]：[变化师之石]。"),
        (10, "学派特性", "[防护学派]：[精通防护]；[咒法学派]：[咒法专注]；[预言学派]：[天眼通]；[惑控学派]：[分裂惑控]；"
                       "[塑能学派]：[强效塑能]；[幻术学派]：[幻象真实]；[死灵学派]：[不死适应]；[变化学派]：[变形生物]。"),
        (14, "学派特性", "[防护学派]：[法术抗性]；[咒法学派]：[强韧召唤]；[预言学派]：[高等预兆]；[惑控学派]：[编演记忆]；"
                       "[塑能学派]：[超限导能]；[幻术学派]：[亦真亦幻]；[死灵学派]：[命令亡灵]；[变化学派]：[变化宗师]。"),
        (18, "法术精通", "选一个 1 环法术，可随意施展。"),
        (20, "法术大师", "选两个 3 环法术，可随意施展。"),
    ],
}

# 等级表里新引入、但职业/子职正文里没有的词条
LEVEL_KEYWORDS: dict[str, tuple[str, str]] = {
    "原初之道": ("野蛮人的子职：狂战士道途或图腾武者道途。", "3 级选择[狂战士道途]或[图腾武者道途]，6/10/14 级获得对应特性。"),
    "野性直觉": ("先攻 +5，被突袭时仍可行动。", "7 级起先攻检定 +5；被突袭时只要不是失能，仍可在突袭回合行动。"),
    "残暴重击": ("重击时额外掷伤害骰。", "9 级起重击额外掷 1 个伤害骰，13 级 2 个、17 级 3 个。"),
    "持久狂暴": ("狂暴不会提前结束。", "15 级起，狂暴不会因未受伤或未攻击而提前结束，除非你陷入昏迷。"),
    "不屈之力": ("力量检定不低于力量值。", "18 级起，力量检定可把结果视为不低于你的力量值。"),
    "原初斗士": ("力量与体质上限提升到 24。", "20 级起力量与体质各 +4，上限提升到 24。"),
    "魔力泉源": ("休息后恢复全部激励骰。", "5 级起，短休或长休后恢复全部[吟游激励]骰。"),
    "无上灵感": ("没有激励骰时恢复 1 枚。", "20 级起，投先攻时若没有激励骰，恢复 1 枚。"),
    "摧毁亡灵": ("驱散亡灵可摧毁低 CR 亡灵。", "5 级起驱散亡灵可摧毁 CR 1/2 及以下亡灵，11 级 CR 1、14 级 CR 2、17 级 CR 3。"),
    "盗贼范型": ("游荡者的子职：盗贼 / 刺客 / 诡术师。", "3 级选择[盗贼]、[刺客]或[诡术师]，9/13/17 级获得对应特性。"),
    "闪避": ("敏捷豁免成功免伤，失败减半。", "7 级起，[敏捷][豁免]成功时不受伤害，失败时只受一半伤害。"),
    "盲感": ("10 尺内可感知隐形生物。", "14 级起，10 尺内可感知隐形或躲藏的生物。"),
    "滑溜心智": ("感知豁免获得熟练。", "15 级起获得[感知][豁免]熟练。"),
    "飘忽不定": ("攻击你的检定不会有优势。", "18 级起，任何攻击你的攻击检定都不会有优势。"),
    "幸运一击": ("把一次失败检定改为成功。", "20 级起，短休或长休一次，可把一次失败的属性检定或攻击检定改为成功。"),
    "魔能掌控": ("短休恢复全部契约法术位。", "20 级起，短休或长休时可恢复全部契约法术位。"),
}

SUBCLASS_NAMES = [
    "狂战士道途", "图腾武者道途", "逸闻学院", "勇气学院",
    "生命领域", "知识领域", "光明领域", "自然领域", "风暴领域", "诡术领域", "战争领域",
    "盗贼", "刺客", "诡术师",
    "龙族血脉", "狂野魔法",
    "邪魔", "旧日支配者", "至高妖精",
    "防护学派", "咒法学派", "预言学派", "惑控学派", "塑能学派", "幻术学派", "死灵学派", "变化学派",
]


def load_subclass_descriptions() -> dict[str, str]:
    workbook = openpyxl.load_workbook(SUBCLASS_FILE, data_only=True)
    sheet = workbook["subclasses"]
    headers = [cell.value for cell in sheet[1]]
    return {
        str(row[headers.index("name")]): str(row[headers.index("description")] or "")
        for row in sheet.iter_rows(min_row=2, values_only=True)
        if row and row[headers.index("name")]
    }


def build_rows() -> list[tuple[str, int, str, str]]:
    rows: list[tuple[str, int, str, str]] = []
    for class_name, features in FEATURES.items():
        by_level: dict[int, list[tuple[str, str]]] = {}
        for level, title, description in features:
            by_level.setdefault(level, []).append((title, description))

        for level in range(1, 21):
            for title, description in by_level.get(level, []):
                rows.append((class_name, level, title, description))
            if level in ASI_LEVELS or (class_name == "游荡者" and level == 10):
                rows.append((class_name, level, "属性值提升", ASI))
            elif class_name in CASTER_CLASSES and not by_level.get(level):
                rows.append((class_name, level, "法术位提升", SLOT))
    return rows


def resolve_keyword_codes() -> tuple[dict[str, str], set[str]]:
    codes: dict[str, str] = {}
    for path in (REPO_ROOT / "data").glob("关键词*.xlsx"):
        workbook = openpyxl.load_workbook(path, data_only=True)
        if "keywords" not in workbook.sheetnames:
            continue
        for row in workbook["keywords"].iter_rows(min_row=2, values_only=True):
            if row and row[1]:
                codes[str(row[1])] = str(row[0])
    return codes, set(codes)


def main() -> int:
    parser = argparse.ArgumentParser(description="补新职业 1-20 级成长")
    parser.add_argument("--check", action="store_true", help="只校验")
    args = parser.parse_args()

    rows = build_rows()
    _, existing_keys = resolve_keyword_codes()
    subclass_desc = load_subclass_descriptions()

    level_wb = openpyxl.load_workbook(LEVEL_FILE)
    level_sheet = level_wb["levels"]
    level_headers = [cell.value for cell in level_sheet[1]]
    existing_rows = {
        (str(row[level_headers.index("classId")]), int(row[level_headers.index("level")]), str(row[level_headers.index("title")]))
        for row in level_sheet.iter_rows(min_row=2, values_only=True)
        if row and row[level_headers.index("classId")]
    }

    missing_rows = [row for row in rows if (row[0], row[1], row[2]) not in existing_rows]

    keyword_wb = openpyxl.load_workbook(KEYWORD_FILE)
    keyword_sheet = keyword_wb["keywords"]
    keyword_headers = [cell.value for cell in keyword_sheet[1]]
    codes = [str(row[0].value or "") for row in keyword_sheet.iter_rows(min_row=2)]
    next_id = max((int(code[3:]) for code in codes if code.startswith("002") and code[3:].isdigit()), default=0) + 1

    pending_keywords: list[tuple[str, str, str]] = []
    for term, (summary, content) in LEVEL_KEYWORDS.items():
        if term not in existing_keys:
            pending_keywords.append((term, summary, content))
    for name in SUBCLASS_NAMES:
        if name in existing_keys:
            continue
        description = re.sub(r"[\[\]]", "", subclass_desc.get(name, "")).strip()
        summary = (description or f"{name}：职业子职。")[:140]
        pending_keywords.append((name, summary, f"{name}：{subclass_desc.get(name, '')}".strip()))

    if args.check:
        print(f"等级行 {len(rows)} 条，缺 {len(missing_rows)} 条；词条缺 {len(pending_keywords)} 个")
        return 1 if (missing_rows or pending_keywords) else 0

    for class_name, level, title, description in missing_rows:
        values = {
            "classId": class_name,
            "level": level,
            "title": title,
            "description": description,
            "isEnabled": "是",
        }
        level_sheet.append([values.get(header) for header in level_headers])

    for term, summary, content in pending_keywords:
        values = {
            "id": f"002{next_id:05d}",
            "key": term,
            "分类": "职业",
            "title": term,
            "summary": summary,
            "content": content,
            "imageUrl": None,
            "isEnabled": "是",
        }
        next_id += 1
        keyword_sheet.append([values.get(header) for header in keyword_headers])

    level_wb.save(LEVEL_FILE)
    keyword_wb.save(KEYWORD_FILE)
    print(f"写入等级行 {len(missing_rows)} 条，新增词条 {len(pending_keywords)} 个")
    return 0


if __name__ == "__main__":
    sys.exit(main())
