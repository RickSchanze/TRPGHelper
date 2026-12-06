# -*- coding: utf-8 -*-
"""把术士相关文本按 5E 不全书（2014《玩家手册》）的译名校正。

- 灵力点 → 术法点
- 术法恢复 → 术法复苏
- 龙族血统 / 龙裔血脉（术士子职）→ 龙族血脉
- 龙族韧性 → 龙族体魄、龙之威仪 → 真龙姿态
- 野魔法 → 狂野魔法、野魔法涌动 → 狂野魔法浪涌、混乱潮汐 → 混乱之潮
- 受控混沌（实际是 6 级特性）→ 扭曲幸运、混乱控制 → 操控混沌、法术炸弹 → 法术轰击
- 超魔法选项名：瞬发法术 / 强效法术 / 孪生法术（不再是「双发」）

会改 data/*.xlsx、tools/keyword_copy.json；改完重启后端同步内容。
用法：
    python tools/fix_sorcerer_terms.py --check
    python tools/fix_sorcerer_terms.py
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import re

from openpyxl import load_workbook
from openpyxl.utils import column_index_from_string

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
COPY_FILE = os.path.join(ROOT, "tools", "keyword_copy.json")

# 只改术士内容所在的四个表；其它 xlsx 不要用 openpyxl 重写（会丢富文本等）
TARGET_FILES = {"关键词.职业.xlsx", "子职.xlsx", "职业.xlsx", "职业等级.xlsx"}

# 关键词行：旧 key -> (新 key, summary, content)
KEYWORD_REWRITES: dict[str, tuple[str, str, str]] = {
    "灵力点": (
        "术法点",
        "术士 2 级获得的资源池，可在法术位与各环阶之间互换。",
        "术士 2 级起获得[术法点]，数量等于你的术士等级，长休后全部回满，上限也是术士等级。你可以用附赠动作消耗一枚[法术位]，换成等量点数的术法点；也可以花术法点造出一枚法术位：1 环 2 点、2 环 3 点、3 环 5 点、4 环 6 点、5 环 7 点。用这种方式造出的法术位在长休后消失，且不能造 6 环及以上。",
    ),
    "术法起源": (
        "术法起源",
        "术士 1 级选定魔力来源，决定 1/6/14/18 级的特性。",
        "术士 1 级时你选定自身魔力的来源，常见选择是[龙族血脉]与[狂野魔法]，DM 也可能提供别的起源。它决定你 1 级、6 级、14 级、18 级分别拿到的特性：龙族血脉提高生命值上限并给你自带护甲，狂野魔法则在你施法后可能触发随机效应。它不影响你的已知法术数量与法术位，只影响后续获得的职业特性，选定后通常不能更换。",
    ),
    "超魔法": (
        "超魔法",
        "术士 3 级起消耗术法点，临时改变法术的表现方式。",
        "术士 3 级时你从超魔法列表中选两项，10 级和 17 级各再选一项。使用时先施展法术，再为所选超魔法支付相应的[术法点]：瞬发法术把 1 个动作的法术变成附赠动作，花 2 点；强效法术可以重掷至多等同于魅力调整值的伤害骰，花 1 点；孪生法术让只指定一个目标的法术多指定一个目标，花费等于法术环阶（戏法算 1 点）。同一次施法通常只能用一项超魔法。",
    ),
    "术法恢复": (
        "术法复苏",
        "术士 20 级，短休后即可恢复 4 点术法点。",
        "术士 20 级起，你完成一次短休就能恢复 4 点[术法点]，不必等到长休。这是术士的顶级特性，作用是让你在两次长休之间多一点续航：这些点数可以换成低环[法术位]，也可以用来驱动[超魔法]。它只回 4 点，仍受术法点上限（等于术士等级）限制，超出部分直接浪费，不能用短休反复刷到满。",
    ),
    "龙族韧性": (
        "龙族体魄",
        "无甲时 AC 为 13 + 敏捷，生命上限每级 +1。",
        "1 级起，你每获得一个术士等级，生命值上限就 +1；在不穿护甲时，你的护甲等级（AC）等于 13 + 你的[敏捷]调整值。这是替代算法，不能和皮甲等护甲的基础值叠加，但可以照常使用盾牌。它让你不穿甲也有不错的 AC，还白拿一份生命值，是和[元素亲和]一起在 1 级获得的被动收益，不需要动作或资源。",
    ),
    "龙之威仪": (
        "真龙姿态",
        "花 5 术法点展开 60 尺威压光环，令敌人被魅惑或恐慌。",
        "18 级起，你可以用动作花费 5 点[术法点]，展开半径 60 尺的威压光环，效果由你在「震撼」与「恐惧」中选择，持续 1 分钟并需要专注。每个在光环内开始回合的敌对生物都要做一次[感知][豁免]，对抗你的法术豁免 DC：失败者在光环持续期间被你[魅惑]或陷入[恐慌]；成功者 24 小时内免疫这道光环。光环跟随你移动，离开范围就不再受影响。",
    ),
    "野魔法涌动": (
        "狂野魔法浪涌",
        "施展 1 环以上术士法术后 DM 可让你掷 d20，掷出 1 触发狂野魔法。",
        "1 级起，你施展一道 1 环或更高的术士法术后，DM 可以立刻要求你掷一次 d20；掷出 1 就在[狂野魔法]表上掷骰，产生一个随机魔法效果。触发与否由 DM 决定，不是每道法术都必掷。当你的[混乱之潮]还没恢复时，DM 也可以借机让你掷表并顺势恢复它。它只认术士法术和 1 环以上的法术位消耗，戏法不会触发。",
    ),
    "混乱潮汐": (
        "混乱之潮",
        "让一次攻击、属性检定或豁免获得优势，用后需长休结束后恢复。",
        "1 级起，你可以操纵混沌，让一次攻击检定、属性检定或[豁免]获得优势；用过之后要完成长休才能再次使用。在这个特性恢复之前，DM 可以在你施展 1 环以上术士法术后让你掷[狂野魔法]表，一旦掷表，你就立刻恢复本特性，所以它既是保命用的优势，也是[狂野魔法浪涌]的开关。它只能给自己用，也不能叠加两次。",
    ),
    "受控混沌": (
        "扭曲幸运",
        "反应花 2 术法点，把生物的一次掷骰加或减 1d4。",
        "6 级起，当另一个生物进行攻击检定、属性检定或[豁免]时，你可以用反应花费 2 点[术法点]，掷 1d4，把结果作为加值或减值加在它这次掷骰上，加还是减由你决定。你在它掷完之后、效果结算之前决定是否使用。既能帮队友顶过关键豁免，也能把敌人的命中压掉；[术法点]有限，通常留给决定成败的那一次掷骰。",
    ),
    "混乱控制": (
        "操控混沌",
        "每次掷狂野魔法表时可以掷两次，任选一个结果。",
        "14 级起，你对自身的狂野魔力有了少许掌控：任何时候你需要掷[狂野魔法]表，都可以掷两次骰，然后从两个结果中任选一个生效。它不改变触发条件，仍然是施法后由 DM 要求掷 d20、掷出 1 才触发，只是让你能在两个随机效果里挑更有利的那个，比如避开把自己变成盆栽这类灾难。两次都照常掷，选定后效果立即生效。",
    ),
    "法术炸弹": (
        "法术轰击",
        "法术伤害骰掷出最大值时，可再掷一颗并加上去。",
        "18 级起，你法术的伤害能量更加不稳定：当你为法术掷伤害骰、其中有骰子掷出了该骰的最大值（例如 d6 掷出 6）时，你可以挑其中一颗这样的骰子再掷一次，把新点数加到伤害里。每回合只能用一次，即使多颗骰子同时掷出最大值也只加一颗。它对所有造成伤害的法术都生效，包括有多颗伤害骰的[火球术]，对没有伤害骰的效果没用。",
    ),
    "龙裔血脉": (
        "龙族血脉",
        "龙族血脉的术士，天生护甲、元素亲和，最终长出龙翼。",
        "术士起源，1 级选定。1 级[巨龙先祖]选定一种龙作为先祖并确定伤害类型，[龙族体魄]让生命值上限每级 +1、不穿甲时 AC = 13 + [敏捷]调整值；6 级[元素亲和]与血脉同类元素法术伤害 +[魅力]调整值，并可花 1 [术法点]获得同类伤害[抗性]；14 级[龙翼]给飞行速度；18 级[真龙姿态]可用动作 + 5 [术法点]展开 60 尺威压。前中期最结实的术士。",
    ),
    "野魔法": (
        "狂野魔法",
        "狂野魔法的术士，法术随时炸开，混乱也能为己所用。",
        "术士起源，1 级选定。1 级[狂野魔法浪涌]：施展 1 环或更高的术士法术后，DM 可让你掷 d20，掷出 1 就掷 d100 查表触发随机效果；[混乱之潮]让你在一次攻击、检定或豁免上有优势，用后须先触发一次浪涌或长休才能再用。6 级[扭曲幸运]用反应 + 2 [术法点]给别人的掷骰加或减 1d4；14 级[操控混沌]把浪涌结果掷两次取一；18 级[法术轰击]伤害骰掷出最大值可再加一颗。适合赌运气的玩家。",
    ),
}

# 非关键词单元格：文件、表、行、列、全文
CELL_UPDATES: list[tuple[str, str, int, str, str]] = [
    (
        "职业.xlsx",
        "classes",
        11,
        "D",
        "血脉里流着魔法的天生施法者。用[术法点]扭曲法术，把有限的法术位用出花样。",
    ),
    (
        "职业.xlsx",
        "classes",
        11,
        "H",
        "[施法]：以[魅力]施放术士法术。\n"
        "[术法起源]：1 级选择血脉来源。\n"
        "[术法点]：2 级起获得[术法点]，可转化为[法术位]或反之。\n"
        "[超魔法]：3 级起消耗[术法点]强化法术（如瞬发法术、强效法术、孪生法术）。\n"
        "[术法复苏]：20 级起短休结束后恢复 4 点[术法点]。",
    ),
    ("子职.xlsx", "subclasses", 29, "D", "龙族血脉"),
    ("子职.xlsx", "subclasses", 29, "E", "龙族血脉的术士。天生护甲、[元素亲和]，最终长出[龙翼]。"),
    (
        "子职.xlsx",
        "subclasses",
        29,
        "H",
        "1 级：[龙族体魄] —— 无甲时 AC = 13 + [敏捷]，生命上限每级 +1；[巨龙先祖]选择龙种决定[元素亲和]的伤害类型。\n"
        "6 级：[元素亲和] —— 与血脉同类元素法术伤害 +[魅力]调整值；耗 1 [术法点]获得[抗性]。\n"
        "14 级：[龙翼] —— 附赠动作展开翅膀，获得 60 尺飞行。\n"
        "18 级：[真龙姿态] —— 动作 + 5 [术法点]，60 尺内敌人进行[感知][豁免]，失败陷入[魅惑]或[恐慌] 1 分钟。",
    ),
    ("子职.xlsx", "subclasses", 30, "D", "狂野魔法"),
    ("子职.xlsx", "subclasses", 30, "E", "狂野魔法的术士。法术随时可能炸开，混乱也能为你所用。"),
    (
        "子职.xlsx",
        "subclasses",
        30,
        "H",
        "1 级：[狂野魔法浪涌] —— 施法后 DM 可要求掷 d20，掷出 1 则掷狂野魔法表；[混乱之潮] —— 一次检定获得优势，用后须长休或触发一次浪涌才能再用。\n"
        "6 级：[扭曲幸运] —— 反应 + 2 [术法点]，让生物的一次检定加 / 减 1d4。\n"
        "14 级：[操控混沌] —— 掷狂野魔法表时可掷两次取一。\n"
        "18 级：[法术轰击] —— 法术伤害骰掷出最大值可再掷一颗并加上去。",
    ),
    ("职业等级.xlsx", "levels", 222, "D", "选择[龙族血脉]或[狂野魔法]。"),
    ("职业等级.xlsx", "levels", 223, "C", "术法点"),
    ("职业等级.xlsx", "levels", 223, "D", "获得[术法点]，可转化为[法术位]或反之。"),
    (
        "职业等级.xlsx",
        "levels",
        224,
        "D",
        "消耗[术法点]强化法术（如瞬发法术、强效法术、孪生法术）。",
    ),
    ("职业等级.xlsx", "levels", 227, "D", "[龙族血脉]：[元素亲和]；[狂野魔法]：[扭曲幸运]。"),
    ("职业等级.xlsx", "levels", 235, "D", "[龙族血脉]：[龙翼]；[狂野魔法]：[操控混沌]。"),
    ("职业等级.xlsx", "levels", 239, "D", "[龙族血脉]：[真龙姿态]；[狂野魔法]：[法术轰击]。"),
    ("职业等级.xlsx", "levels", 241, "C", "术法复苏"),
    ("职业等级.xlsx", "levels", 241, "D", "短休结束后恢复 4 点[术法点]。"),
]

# 其余单元格的兜底替换（顺序重要：长词在前）
REPLACEMENTS: list[tuple[str, str]] = [
    ("野魔法涌动", "狂野魔法浪涌"),
    ("野魔法", "狂野魔法"),
    ("混乱潮汐", "混乱之潮"),
    ("混乱控制", "操控混沌"),
    ("受控混沌", "扭曲幸运"),
    ("法术炸弹", "法术轰击"),
    ("灵力点", "术法点"),
    ("术法恢复", "术法复苏"),
    ("龙裔血脉", "龙族血脉"),
    ("龙族韧性", "龙族体魄"),
    ("龙之威仪", "真龙姿态"),
    ("敬畏", "震撼"),
    ("火焰球", "火球术"),
    ("双发", "孪生法术"),
]


def cell_value(worksheet, row: int, col_letter: str):
    return worksheet.cell(row=row, column=column_index_from_string(col_letter)).value


def set_cell(worksheet, row: int, col_letter: str, value: str, check: bool, changed: list[str]) -> None:
    current = cell_value(worksheet, row, col_letter)
    if current == value:
        return
    changed.append(f"{worksheet.title}!{col_letter}{row}")
    if not check:
        worksheet.cell(row=row, column=column_index_from_string(col_letter)).value = value


def apply_replacements(text: str) -> str:
    # 「狂野魔法」里本身含有「野魔法」，重复替换会变成「狂狂野魔法」，所以加负向后顾
    text = re.sub(r"(?<!狂)野魔法涌动", "狂野魔法浪涌", text)
    text = re.sub(r"(?<!狂)野魔法", "狂野魔法", text)
    for old, new in REPLACEMENTS:
        if old in ("野魔法涌动", "野魔法"):
            continue
        text = text.replace(old, new)
    return text


def main() -> int:
    parser = argparse.ArgumentParser(description="按 5E 不全书校正术士文本")
    parser.add_argument("--check", action="store_true", help="只检查，不写文件")
    args = parser.parse_args()

    changed: list[str] = []

    # 1) 只改目标 xlsx：先把关键词行整段重写（按旧 key 匹配），再做兜底替换
    for path in glob.glob(os.path.join(DATA, "*.xlsx")):
        name = os.path.basename(path)
        if name not in TARGET_FILES:
            continue
        workbook = load_workbook(path)
        for worksheet in workbook.worksheets:
            if name == "关键词.职业.xlsx" and worksheet.title == "keywords":
                header = next(worksheet.iter_rows(min_row=1, max_row=1, values_only=True))
                cols = {str(v).strip(): i for i, v in enumerate(header) if v is not None}
                for row_index, row in enumerate(worksheet.iter_rows(min_row=2), start=2):
                    key = str(row[cols["key"]].value or "").strip()
                    if key not in KEYWORD_REWRITES:
                        continue
                    new_key, summary, content = KEYWORD_REWRITES[key]
                    for col_name, value in (
                        ("key", new_key),
                        ("title", new_key),
                        ("summary", summary),
                        ("content", content),
                    ):
                        cell = worksheet.cell(row=row_index, column=cols[col_name] + 1)
                        if cell.value != value:
                            changed.append(f"{name}[{worksheet.title}]{cell.coordinate} <- {key}")
                            if not args.check:
                                cell.value = value

            for row in worksheet.iter_rows():
                for cell in row:
                    if isinstance(cell.value, str):
                        replaced = apply_replacements(cell.value)
                        if replaced != cell.value:
                            changed.append(f"{name}[{worksheet.title}]{cell.coordinate}")
                            if not args.check:
                                cell.value = replaced

        for file_name, sheet_name, row_number, col_letter, value in CELL_UPDATES:
            if file_name != name:
                continue
            worksheet = workbook[sheet_name] if sheet_name in workbook.sheetnames else workbook.worksheets[0]
            set_cell(worksheet, row_number, col_letter, value, args.check, changed)

        if not args.check:
            workbook.save(path)
        workbook.close()

    # 2) keyword_copy.json：改名 + 重写 + 兜底替换
    with open(COPY_FILE, encoding="utf-8") as fh:
        copy = json.load(fh)

    for old_key, (new_key, summary, content) in KEYWORD_REWRITES.items():
        copy.pop(old_key, None)
        copy[new_key] = {"content": content, "summary": summary}

    for key, entry in copy.items():
        for field in ("summary", "content"):
            if isinstance(entry.get(field), str):
                replaced = apply_replacements(entry[field])
                if replaced != entry[field]:
                    entry[field] = replaced

    if not args.check:
        with open(COPY_FILE, "w", encoding="utf-8") as fh:
            json.dump(copy, fh, ensure_ascii=False, indent=1)
            fh.write("\n")

    print(f"{'将' if args.check else '已'}修改 {len(changed)} 处：")
    for line in changed[:60]:
        print("  ", line)
    if len(changed) > 60:
        print(f"  ... 其余 {len(changed) - 60} 处")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
