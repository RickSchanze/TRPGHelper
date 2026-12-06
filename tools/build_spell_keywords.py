# -*- coding: utf-8 -*-
"""把法术名做成词条：点法术名就能弹出它的施法数据与效果。

做法：
1. 从 tools/spell_data/*.json 收集去重后的法术（同名取最长的一段讲解，因为它通常最全）；
2. 生成词条：summary 一句话要点（不能有方括号），content = 学派｜施法时间｜距离｜成分｜持续时间 + 完整讲解；
3. 写进 data/关键词.法术.xlsx（已存在的名字跳过，不覆盖手写词条）；
4. 同步 tools/keyword_copy.json，再调 apply_keyword_copy.py 统一写回。

用法：
    python tools/build_spell_keywords.py --check   # 只报告
    python tools/build_spell_keywords.py
"""

from __future__ import annotations

import argparse
import collections
import glob
import json
import os
import re
import subprocess
import sys

import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
SPELL_DIR = os.path.join(ROOT, "tools", "spell_data")
COPY = os.path.join(ROOT, "tools", "keyword_copy.json")
PYTHON = sys.executable
CATEGORY = "法术"
CATEGORY_CODE = "001"
KEYWORD_FILE = os.path.join(DATA, f"关键词.{CATEGORY}.xlsx")

LEVEL_LABEL = {
    0: "戏法",
    1: "1 环",
    2: "2 环",
    3: "3 环",
    4: "4 环",
    5: "5 环",
    6: "6 环",
    7: "7 环",
    8: "8 环",
    9: "9 环",
}


def collect_spells() -> "collections.OrderedDict[str, dict]":
    spells: "collections.OrderedDict[str, dict]" = collections.OrderedDict()
    for path in sorted(glob.glob(os.path.join(SPELL_DIR, "*.json"))):
        data = json.load(open(path, encoding="utf-8"))
        if "spells" in data:
            # 高环法术：每项自带 level 字段（tools/spell_data/expanded.json）
            for spell in data["spells"]:
                item = dict(spell)
                name = item["name"]
                if name not in spells or len(item["description"]) > len(spells[name]["description"]):
                    spells[name] = item
            continue
        for level, group in ((0, "cantrips"), (1, "spells1")):
            for spell in data.get(group, []):
                item = dict(spell)
                item["level"] = level
                name = item["name"]
                if name not in spells or len(item["description"]) > len(spells[name]["description"]):
                    spells[name] = item
    return spells


def strip_brackets(text: str) -> str:
    return re.sub(r"[\[\]]", "", text)


def make_summary(spell: dict) -> str:
    description = spell["description"].removeprefix("可以作为仪式法术使用").lstrip("。，；、 ")
    parts = [part.strip() for part in re.split(r"[。；]", description) if part.strip()]
    first = next((part for part in parts if len(part) >= 10), parts[0] if parts else "")
    first = strip_brackets(first).strip()
    label = LEVEL_LABEL.get(spell["level"], f"{spell['level']} 环")
    summary = f"{label}·{spell['school']}：{first}"
    if len(summary) > 60:
        summary = summary[:58] + "…"
    return summary


def make_content(spell: dict) -> str:
    parts = [
        LEVEL_LABEL.get(spell["level"], f"{spell['level']} 环"),
        spell["school"],
        spell["castingTime"],
        spell["range"],
        spell["components"],
        spell["duration"],
    ]
    if spell.get("ritual"):
        parts.append("可以作为仪式法术使用")
    if spell.get("concentration") and "专注" not in spell["duration"]:
        parts.append("需要维持专注")
    head = "｜".join(part for part in parts if part)
    # 第一行是施法数据，第二行起是效果；弹窗里按 pre-line 渲染换行
    return f"{head}\n{spell['description']}"


def main() -> int:
    parser = argparse.ArgumentParser(description="把法术名做成关键词词条")
    parser.add_argument("--check", action="store_true", help="只报告，不写文件")
    parser.add_argument("--update", action="store_true", help="已有词条也按最新数据刷新文案")
    args = parser.parse_args()

    spells = collect_spells()
    copy = json.load(open(COPY, encoding="utf-8"))
    existing = set(copy)

    workbook = openpyxl.load_workbook(KEYWORD_FILE)
    sheet = workbook["keywords"] if "keywords" in workbook.sheetnames else workbook.worksheets[0]
    header = [str(cell.value).strip() if cell.value is not None else "" for cell in sheet[1]]
    column = {name: index + 1 for index, name in enumerate(header)}

    max_id = 0
    keys_in_sheet = set()
    for row in range(2, sheet.max_row + 1):
        value = str(sheet.cell(row=row, column=column["id"]).value or "").strip()
        if value.isdigit() and value.startswith(CATEGORY_CODE) and len(value) == 8:
            max_id = max(max_id, int(value[3:]))
        keys_in_sheet.add(str(sheet.cell(row=row, column=column["key"]).value or "").strip())

    added = 0
    refreshed = 0
    for name, spell in spells.items():
        if (name in existing or name in keys_in_sheet) and not args.update:
            continue
        if name in existing or name in keys_in_sheet:
            copy[name] = {"summary": make_summary(spell), "content": make_content(spell)}
            refreshed += 1
            continue
        max_id += 1
        new_id = f"{CATEGORY_CODE}{max_id:05d}"
        if not args.check:
            row = sheet.max_row + 1
            sheet.cell(row=row, column=column["id"], value=new_id)
            sheet.cell(row=row, column=column["key"], value=name)
            if "分类" in column:
                sheet.cell(row=row, column=column["分类"], value=CATEGORY)
            sheet.cell(row=row, column=column["title"], value=name)
            sheet.cell(row=row, column=column["summary"], value=make_summary(spell))
            sheet.cell(row=row, column=column["content"], value=make_content(spell))
            if "imageUrl" in column:
                sheet.cell(row=row, column=column["imageUrl"], value="")
            sheet.cell(row=row, column=column["isEnabled"], value="是")
        copy[name] = {"summary": make_summary(spell), "content": make_content(spell)}
        added += 1

    if not args.check:
        workbook.save(KEYWORD_FILE)
        json.dump(copy, open(COPY, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    workbook.close()

    print(f"法术名 {len(spells)} 个，{'将' if args.check else '已'}新增词条 {added} 个"
          f"，刷新 {refreshed} 个")

    if not args.check and (added or refreshed):
        result = subprocess.run([PYTHON, os.path.join(ROOT, "tools", "apply_keyword_copy.py")],
                                cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
        print((result.stdout or result.stderr).strip()[:300])
    return 0


if __name__ == "__main__":
    sys.exit(main())
