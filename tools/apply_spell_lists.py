# -*- coding: utf-8 -*-
"""把子职附赠的法术表写进 data/子职.xlsx 的 features，并让法术名变成可点击的词条。

数据源：tools/spell_lists.json（PHB 2014 的圣誓法术 / 领域法术 / 扩展法术 / 结社法术）。
做法：
1. 按 (classId, 子职 id) 找到 features 那一格；
2. 砍掉上一次生成的段落（以「<标签>：」开头的那一段），再追加新生成的一段，
   所以可以反复跑，不会重复堆叠；
3. 每个法术名括成 [名字]，点开后就是 关键词.法术.xlsx 里的那个词条；
4. 名称必须已在 tools/keyword_copy.json 里（先跑 build_spell_keywords.py），否则报错退出。

用法：
    python tools/apply_spell_lists.py --check   # 只报告差异
    python tools/apply_spell_lists.py
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import openpyxl

REPO_ROOT = Path(__file__).resolve().parent.parent
SUBCLASS_FILE = REPO_ROOT / "data" / "子职.xlsx"
LISTS_FILE = REPO_ROOT / "tools" / "spell_lists.json"
COPY_FILE = REPO_ROOT / "tools" / "keyword_copy.json"
SHEET_NAME = "subclasses"


def spell_link(name: str) -> str:
    return f"[{name}]"


def render_block(label: str, intro: str, rows: list, terrain: bool) -> str:
    lines: list[str] = []
    if terrain:
        # 结社法术按等级分行，同一级里各地形用「；」隔开，避免 32 行太长
        by_level: dict[str, list[str]] = {}
        for row_label, names in rows:
            parts = row_label.split()
            level = parts[0]
            where = " ".join(parts[2:]) if len(parts) > 2 else ""
            spells = "、".join(spell_link(name) for name in names)
            piece = f"{where} {spells}" if where else spells
            by_level.setdefault(level, []).append(piece)
        for level, pieces in by_level.items():
            lines.append(f"{level} 级：{'；'.join(pieces)}")
    else:
        for row_label, names in rows:
            lines.append(f"{row_label}：{'、'.join(spell_link(name) for name in names)}")
    head = f"{label}：{intro}" if intro else label
    return "\n\n" + head + "\n" + "\n".join(lines)


def collect_required_names(lists: dict) -> set[str]:
    names: set[str] = set()
    for class_lists in lists.values():
        if not isinstance(class_lists, dict):
            continue
        for entry in class_lists.values():
            if not isinstance(entry, dict) or "rows" not in entry:
                continue
            for _, spells in entry["rows"]:
                names.update(spells)
    return names


def main() -> int:
    parser = argparse.ArgumentParser(description="把子职附赠法术表写进 features")
    parser.add_argument("--check", action="store_true", help="只报告，不写文件")
    args = parser.parse_args()

    lists = json.load(open(LISTS_FILE, encoding="utf-8"))
    copy = json.load(open(COPY_FILE, encoding="utf-8"))

    required = collect_required_names(lists)
    missing = sorted(name for name in required if name not in copy)
    if missing:
        print(f"缺词条（先跑 tools/build_spell_keywords.py）：{'、'.join(missing)}")
        return 1

    workbook = openpyxl.load_workbook(SUBCLASS_FILE)
    sheet = workbook[SHEET_NAME]
    header = [str(cell.value).strip() if cell.value is not None else "" for cell in sheet[1]]
    column = {name: index + 1 for index, name in enumerate(header)}
    for needed in ("id", "classId", "features"):
        if needed not in column:
            print(f"{SHEET_NAME} 表头缺列 {needed}：{header}")
            return 1

    changed = 0
    total_spells = 0
    for row in range(2, sheet.max_row + 1):
        sub_id = str(sheet.cell(row=row, column=column["id"]).value or "").strip()
        class_id = str(sheet.cell(row=row, column=column["classId"]).value or "").strip()
        entry = lists.get(class_id, {}).get(sub_id) if isinstance(lists.get(class_id), dict) else None
        if not entry:
            continue
        label = entry["label"]
        block = render_block(label, entry.get("intro", ""), entry["rows"], bool(entry.get("terrain")))
        total_spells += sum(len(names) for _, names in entry["rows"])

        cell = sheet.cell(row=row, column=column["features"])
        current = str(cell.value or "")
        marker = "\n\n" + label + "："
        cut = current.find(marker)
        base = current if cut == -1 else current[:cut]
        updated = base.rstrip("\n") + block
        if updated != current:
            changed += 1
            if not args.check:
                cell.value = updated
        print(f"{class_id:9s} {sub_id:14s} {label} {len(entry['rows'])} 行")

    if not args.check and changed:
        workbook.save(SUBCLASS_FILE)
    workbook.close()
    print(f"{'将' if args.check else '已'}更新 {changed} 个子职，法术引用共 {total_spells} 处")
    return 0


if __name__ == "__main__":
    sys.exit(main())
