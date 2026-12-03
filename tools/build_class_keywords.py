#!/usr/bin/env python3
"""给新补的 7 个职业做「全面关键词化」：把特性名括起来，并为缺的词条自动补上解释。

用法：
    python tools/build_class_keywords.py           # 处理 data/职业.xlsx、data/子职.xlsx、data/关键词.职业.xlsx
    python tools/build_class_keywords.py --check   # 只校验：目标职业的 [关键词] 是否都有词条

做法：
1. 目标职业（野蛮人 / 吟游诗人 / 牧师 / 游荡者 / 术士 / 邪术师 / 法师）及其子职的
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
    "狂暴", "鲁莽攻击", "危险感知", "快速移动",
    "狂怒", "无我", "恐吓", "报复",
    "兽魂", "图腾精魂", "魂行者", "图腾调和",
    # 吟游诗人
    "吟游激励", "万事通", "休憩曲", "专精", "反制魅力", "魔法秘密",
    "额外熟练", "切割话语", "额外魔法秘密", "无懈可击",
    "战斗激励", "战斗魔法",
    # 牧师
    "神圣领域", "驱散亡灵", "神圣干预", "领域法术",
    "生命门徒", "守护者", "祝福治疗", "神圣打击", "至善治疗",
    "知识祝福", "知识之力", "读心", "洞察过去",
    "守护闪光", "黎明之光", "强化闪光", "光明冠冕",
    "自然门徒", "自然之魅", "抑制元素", "自然大师",
    "风暴门徒", "毁灭狂怒", "雷霆打击", "风暴之怒",
    "诡术祝福", "召唤分身", "斗篷之影", "强化分身",
    "战争祭司", "战争指引", "战争之神祝福", "战争化身",
    # 游荡者
    "偷袭", "盗贼黑话", "灵巧动作", "狡猾闪避", "可靠天赋",
    "快速手法", "攀爬者", "极顶潜行", "使用魔法装置", "盗贼反射",
    "暗杀", "精通伪装", "伪造身份", "死亡一击",
    "法师之手", "魔法伏击", "诡术师妙手", "法术盗取",
    # 术士
    "术法起源", "术法点", "超魔法", "术法复苏",
    "龙族体魄", "元素亲和", "龙翼", "真龙姿态",
    "狂野魔法浪涌", "混乱之潮", "扭曲幸运", "操控混沌", "法术轰击",
    # 邪术师
    "玄秘奥秘", "魔能祈唤", "契约恩赐", "玄秘大师",
    "黑暗赐福", "邪魔韧性", "邪魔抗性", "地狱之火",
    "心灵领域", "熵之护盾", "心灵屏障", "创造仆从",
    "妖精临世", "迷雾回避", "妖精防御", "黑暗幸灾乐祸",
    # 法师
    "奥术恢复", "奥术传统", "法术精通", "法术大师",
    "防护学者", "奥术守护", "强化守护", "精通防护", "法术抗性",
    "咒法学徒", "次级咒唤", "瞬发咒唤", "专注咒唤", "持久咒唤",
    "预言学者", "预言预兆", "专家预言", "第三只眼", "更大预兆",
    "附魔学者", "催眠凝视", "本能魅惑", "分裂附魔", "附魔守护",
    "塑能学者", "塑形法术", "强力戏法", "强化塑能", "超载塑能",
    "幻术学者", "强化幻术", "易变幻象", "幻象真实", "幻象现实",
    "死灵学者", "恐怖收割", "亡灵奴仆", "不死之躯", "命令亡灵",
    "变化学者", "次级炼金", "变形石", "变形精通", "大师变化",
]

# 自动生成的文案不够好时，在这里覆盖（summary, content）
TERM_OVERRIDES: dict[str, tuple[str, str]] = {
    "狂暴": (
        "野蛮人的核心能力：伤害与抗性提升，力量检定与豁免有优势。",
        "附赠动作进入狂暴 10 分钟：近战伤害 +2（随等级提升）、力量检定与[豁免]有优势、受到钝击 / 穿刺 / 挥砍伤害减半；穿重甲时失效。短休恢复一次，长休回满。",
    ),
    "偷袭": (
        "每回合一次，对有优势或同伴在侧的目标追加伤害。",
        "1 级起，每回合一次，对满足以下条件之一的目标追加 1d6 伤害：你攻击有优势，或目标 5 尺内有你的盟友。伤害随游荡者等级提升。",
    ),
    "灵巧动作": (
        "2 级起附赠动作疾走、撤离或躲藏。",
        "2 级起，每回合可用附赠动作执行疾走、撤离或躲藏。",
    ),
    "奥术恢复": (
        "1 级起短休恢复部分法术位。",
        "1 级起，完成短休可恢复总环阶不超过法师等级一半（向上取整）的[法术位]，每项不超过 6 环；长休一次。",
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
