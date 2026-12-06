#!/usr/bin/env python3
"""给新补的 7 个职业做「全面关键词化」：把特性名括起来，并为缺的词条自动补上解释。

用法：
    python tools/build_class_keywords.py           # 处理 data/职业.xlsx、data/子职.xlsx、data/关键词.职业.xlsx
    python tools/build_class_keywords.py --check   # 只校验：目标职业的 [关键词] 是否都有词条

做法：
1. 目标职业（野蛮人 / 吟游诗人 / 牧师 / 游荡者 / 术士 / 魔契师 / 法师）及其子职的
   description / features 里，把 FEATURE_TERMS 里的特性名包成 [特性名]（已在括号里的跳过）；
2. 对每个新出现的 [特性名]，用第一次出现的那行文字自动生成词条：
   summary = 「——」或「：」后面的说明（去掉方括号、截断），content = 完整那一行；
3. 词条追加进 关键词.职业.xlsx（按现有最大 id 续号），id 形如 00200113。

想改词条文案时，直接改本文件的 TERM_OVERRIDES 再重跑；没写的词条仍会自动生成。
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

import openpyxl

REPO_ROOT = Path(__file__).resolve().parent.parent
CLASS_FILE = REPO_ROOT / "data" / "职业.xlsx"
SUBCLASS_FILE = REPO_ROOT / "data" / "子职.xlsx"
KEYWORD_FILE = REPO_ROOT / "data" / "关键词.职业.xlsx"

TARGET_CLASSES = {"barbarian", "bard", "cleric", "rogue", "sorcerer", "warlock", "wizard"}
TARGET_SUBCLASSES = {
    "berserker", "totem-warrior", "lore", "valor",
    "life", "knowledge", "light", "nature", "tempest", "trickery", "war",
    "thief", "assassin", "arcane-trickster",
    "draconic", "wild",
    "fiend", "great-old-one", "archfey",
    "abjuration", "conjuration", "divination", "enchantment",
    "evocation", "illusion", "necromancy", "transmutation",
}

FEATURE_TERMS = [
    # 野蛮人
    "狂暴", "鲁莽攻击", "险境感知", "快速移动",
    "狂怒", "无我狂暴", "威慑之姿", "报偿",
    "图腾精魄", "兽之形", "精魄行者", "图腾同调",
    # 吟游诗人
    "诗人激励", "万事通", "休憩曲", "专精", "反迷惑", "魔法奥秘",
    "附赠熟练项", "语出惊人", "额外魔法奥秘", "超凡技艺",
    "战斗激励", "战斗魔法",
    # 牧师
    "神圣领域", "驱散亡灵", "神圣干预", "领域法术",
    "生命门徒", "维持生命", "神佑医者", "神圣打击", "极效治疗",
    "知识祝福", "岁月知识", "读心", "透视过去",
    "守御闪光", "黎明曙光", "精通闪光", "光冕",
    "自然侍僧", "魅惑动植物", "抑制元素", "自然之主",
    "风暴狂怒", "毁灭狂怒", "雷霆打击", "风暴降生",
    "诡术祝福", "召唤分身", "幽影斗篷", "精通分身",
    "战争祭司", "导引打击", "战神祝福", "战斗化身",
    # 游荡者
    "偷袭", "盗贼黑话", "灵巧动作", "直觉闪避", "可靠才能",
    "快手", "梁上君子", "极效潜行", "使用魔法装置", "窃盗本能",
    "暗杀", "专业渗透", "冒充者", "致命一击",
    "法师之手", "诡术伏击", "万能诡术", "法术窃贼",
    # 术士
    "术法起源", "术法点", "超魔法", "术法复苏",
    "龙族体魄", "元素亲和", "龙翼", "真龙姿态",
    "狂野魔法浪涌", "混乱之潮", "扭曲幸运", "操控混沌", "法术轰击",
    # 魔契师
    "异界宗主", "魔能祈唤", "魔契恩泽", "玄奥秘法",
    "黑暗赐福", "黑暗强运", "邪魔体魄", "直坠噩梦",
    "唤醒心灵", "熵光结界", "思维之盾", "创造奴仆",
    "妖精仪态", "雾遁", "斗转星移", "幻影黑幕",
    # 法师
    "奥术回想", "奥术传承", "法术精通", "招牌法术",
    "防护学者", "奥术守御", "投射守御", "精通防护", "法术抗性",
    "咒法学者", "次级咒术", "王车易位", "咒法专注", "强韧召唤",
    "预言学者", "预兆", "预言专家", "天眼通", "高等预兆",
    "惑控学者", "催眠凝视", "直觉魅惑", "分裂惑控", "编演记忆",
    "塑能学者", "法术塑形", "强力戏法", "强效塑能", "超限导能",
    "幻术学者", "精通次级幻象", "易变幻象", "幻象真实", "亦真亦幻",
    "死灵学者", "惧怖收割", "不死奴仆", "不死适应", "命令亡灵",
    "变化学者", "次级炼金", "变化师之石", "变形生物", "变化宗师",
]

# 自动生成的文案不够好时，在这里覆盖（summary, content）
TERM_OVERRIDES: dict[str, tuple[str, str]] = {
    "狂暴": (
        "野蛮人的核心能力：伤害与抗性提升，力量检定与豁免有优势。",
        "你可以用一个附赠动作进入[狂暴]，持续至多 1 分钟。未穿重甲时，力量检定和力量豁免有优势，以力量进行的近战武器攻击获得狂暴伤害加值，且对钝击、穿刺、挥砍伤害具有抗性。1 级加值为 +2，有 2 次使用次数，长休结束后恢复。",
    ),
    "偷袭": (
        "每回合一次，对有优势或同伴在侧的目标追加伤害。",
        "1 级起，每回合一次，对满足以下条件之一的目标追加 1d6 伤害：你攻击有优势，或目标 5 尺内有你的盟友。伤害随游荡者等级提升。",
    ),
    "灵巧动作": (
        "2 级起附赠动作疾走、撤离或躲藏。",
        "2 级起，每回合可用附赠动作执行疾走、撤离或躲藏。",
    ),
    "奥术回想": (
        "1 级起，每天一次，结束短休时可以恢复已消耗的法术位。恢复的法术位总环阶不能超过法师等级的一半（向上取整），也不能恢复六环及以上的法术位。",
        "1 级起，完成短休可恢复总环阶不超过法师等级一半（向上取整）的[法术位]，每项不超过 6 环；完成长休后可以再次使用。",
    ),
    "魔能祈唤": (
        "2 级起学习魔能祈唤，永久强化自身。",
        "2 级起学习两项魔能祈唤，之后随等级继续学习；祈唤提供永久或可随意使用的强化效果。",
    ),
}


def bracket_text(text: str, pattern: re.Pattern[str]) -> str:
    """只处理方括号外的文字，把特性名包成 [特性名]。"""
    parts = re.split(r"(\[[^\]]+\])", text or "")
    for index, part in enumerate(parts):
        if part.startswith("[") and part.endswith("]"):
            continue
        parts[index] = pattern.sub(lambda match: f"[{match.group(0)}]", part)
    return "".join(parts)


def first_occurrence(term: str, rows: list[dict[str, str]]) -> tuple[str, str]:
    """返回 (summary, content)：从第一次出现的行里取说明。"""
    for row in rows:
        for field in ("features", "description"):
            for line in (row.get(field) or "").splitlines():
                if term in line:
                    explanation = line.split("——")[-1] if "——" in line else line
                    explanation = explanation.split("：", 1)[-1] if "：" in explanation else explanation
                    summary = re.sub(r"[\[\]]", "", explanation).strip()
                    if len(summary) > 150:
                        summary = summary[:148] + "…"
                    if not summary:
                        summary = f"{term}：职业特性。"
                    content = re.sub(r"\[\]", "", line).strip()
                    return summary, content
    return f"{term}：职业特性。", term


def load_rows(workbook, sheet_name: str, id_column: int, ids: set[str]) -> tuple[list[dict[str, str]], list]:
    sheet = workbook[sheet_name]
    headers = [cell.value for cell in sheet[1]]
    collected: list[dict[str, str]] = []
    cells: list = []
    for row in sheet.iter_rows(min_row=2):
        row_id = str(row[id_column].value or "").strip()
        if row_id not in ids:
            continue
        entry = {"id": row_id}
        for name in ("description", "features"):
            entry[name] = str(row[headers.index(name)].value or "")
        collected.append(entry)
        cells.append((row, headers))
    return collected, cells


def main() -> int:
    parser = argparse.ArgumentParser(description="新职业全面关键词化 + 自动补词条")
    parser.add_argument("--check", action="store_true", help="只校验，不写文件")
    args = parser.parse_args()

    class_wb = openpyxl.load_workbook(CLASS_FILE)
    subclass_wb = openpyxl.load_workbook(SUBCLASS_FILE)
    keyword_wb = openpyxl.load_workbook(KEYWORD_FILE)

    class_rows, class_cells = load_rows(class_wb, "classes", 0, TARGET_CLASSES)
    subclass_rows, subclass_cells = load_rows(subclass_wb, "subclasses", 1, TARGET_SUBCLASSES)
    rows = class_rows + subclass_rows

    term_pattern = re.compile("|".join(re.escape(term) for term in sorted(FEATURE_TERMS, key=len, reverse=True)))

    keyword_sheet = keyword_wb["keywords"]
    keyword_headers = [cell.value for cell in keyword_sheet[1]]
    existing_keys = {str(cell or "") for cell in keyword_sheet["B"][1:]}
    code_column = keyword_headers.index("id")
    codes = [str(row[code_column].value or "") for row in keyword_sheet.iter_rows(min_row=2)]
    next_id = max((int(code[3:]) for code in codes if code.startswith("002") and code[3:].isdigit()), default=0) + 1

    used_terms: list[str] = []
    for row in rows:
        for field in ("description", "features"):
            original = row.get(field) or ""
            updated = bracket_text(original, term_pattern)
            if updated != original:
                row[field] = updated
            for term in re.findall(r"\[([^\]]+)\]", updated):
                if term not in used_terms:
                    used_terms.append(term)

    new_keywords: list[tuple[str, str, str]] = []
    for term in used_terms:
        if term in existing_keys or term in TERM_OVERRIDES:
            continue
        summary, content = first_occurrence(term, rows)
        new_keywords.append((term, summary, content))

    problems: list[str] = []
    if args.check:
        for term in used_terms:
            if term not in existing_keys and term not in TERM_OVERRIDES:
                problems.append(f"缺少词条：{term}")
    else:
        # 写回 features / description
        for source_cells, source_rows in ((class_cells, class_rows), (subclass_cells, subclass_rows)):
            for (row, headers), data in zip(source_cells, source_rows):
                for field in ("description", "features"):
                    row[headers.index(field)].value = data[field]

        # 覆盖词条 + 自动词条一起写
        overrides = [(term, summary, content) for term, (summary, content) in TERM_OVERRIDES.items() if term in used_terms]
        for term, summary, content in overrides + new_keywords:
            if term in existing_keys:
                # 已有词条只更新文案（例如刚补的 狂暴）
                for row in keyword_sheet.iter_rows(min_row=2):
                    if str(row[1].value or "") == term:
                        row[keyword_headers.index("summary")].value = summary
                        row[keyword_headers.index("content")].value = content
                        break
                continue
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
            existing_keys.add(term)

        class_wb.save(CLASS_FILE)
        subclass_wb.save(SUBCLASS_FILE)
        keyword_wb.save(KEYWORD_FILE)

    print(f"处理 {len(class_rows)} 个职业、{len(subclass_rows)} 个子职；括出的特性词 {len(used_terms)} 个")
    print(f"新增词条 {len(new_keywords)} 个" + ("" if args.check else "（已写入）"))
    for problem in problems:
        print("-", problem)
    if args.check and problems:
        return 1
    if args.check:
        print("全部已有词条")
    return 0


if __name__ == "__main__":
    sys.exit(main())
