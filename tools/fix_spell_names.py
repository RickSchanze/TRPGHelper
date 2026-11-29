# -*- coding: utf-8 -*-
"""按 5E 不全书的职业法术列表校正译名：法术数据、法术词条、以及正文里的引用一起改。"""

from __future__ import annotations

import glob
import json
import os
import re
import sys

import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
SPELL_DIR = os.path.join(ROOT, "tools", "spell_data")
COPY = os.path.join(ROOT, "tools", "keyword_copy.json")
KEYWORD_FILE = os.path.join(DATA, "关键词.法术.xlsx")

# 新名 ← 旧名（依据 5E 不全书 玩家手册/魔法/法术列表）
RENAMES = {
    "抵抗术": "抗性术",
    "疗伤术": "治疗重伤",
    "侦测毒性和疾病": "侦测毒性与疾病",
    "光导箭": "引导神箭",
    "致伤术": "造成重伤",
    "净化饮食": "净化食粮",
    "虔诚护盾": "盾牌信仰",
    "云雾术": "雾隐术",
    "燃火术": "创造火焰",
    "荆棘之鞭": "荆棘鞭",
    "繁彩球": "五彩球",
    "易容术": "伪装自己",
    "寻获魔宠": "找到魔宠",
    "浮碟术": "谭森浮空碟",
}


def rename_spell_data() -> int:
    touched = 0
    for path in sorted(glob.glob(os.path.join(SPELL_DIR, "*.json"))):
        data = json.load(open(path, encoding="utf-8"))
        changed = False
        for group in ("cantrips", "spells1"):
            for spell in data.get(group, []):
                new = RENAMES.get(spell["name"])
                if new:
                    spell["name"] = new
                    changed = True
                    touched += 1
                for old, replacement in RENAMES.items():
                    spell["description"] = spell["description"].replace(f"[{old}]", f"[{replacement}]")
        if changed:
            json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return touched


def rename_keyword_rows() -> int:
    if not os.path.exists(KEYWORD_FILE):
        return 0
    workbook = openpyxl.load_workbook(KEYWORD_FILE)
    sheet = workbook["keywords"] if "keywords" in workbook.sheetnames else workbook.worksheets[0]
    header = [str(cell.value).strip() if cell.value is not None else "" for cell in sheet[1]]
    column = {name: index + 1 for index, name in enumerate(header)}

    touched = 0
    for row in range(2, sheet.max_row + 1):
        key = str(sheet.cell(row=row, column=column["key"]).value or "").strip()
        new = RENAMES.get(key)
        if not new:
            continue
        sheet.cell(row=row, column=column["key"], value=new)
        if "title" in column:
            title = str(sheet.cell(row=row, column=column["title"]).value or "").strip()
            if title in ("", key):
                sheet.cell(row=row, column=column["title"], value=new)
        touched += 1
    workbook.save(KEYWORD_FILE)
    workbook.close()
    return touched


def rename_copy() -> int:
    copy = json.load(open(COPY, encoding="utf-8"))
    touched = 0
    for old, new in RENAMES.items():
        if old in copy:
            copy[new] = copy.pop(old)
            touched += 1
    for entry in copy.values():
        for field in ("summary", "content"):
            for old, new in RENAMES.items():
                entry[field] = entry[field].replace(f"[{old}]", f"[{new}]")
    json.dump(copy, open(COPY, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    return touched


def main() -> int:
    print(f"法术数据改名 {rename_spell_data()} 处")
    print(f"词条改名 {rename_keyword_rows()} 条")
    print(f"keyword_copy 改名 {rename_copy()} 条")
    return 0


if __name__ == "__main__":
    sys.exit(main())
