# -*- coding: utf-8 -*-
"""把 tools/spell_data/*.json 合成 data/法术.xlsx，并给 职业.xlsx 补法术数量列、给 车卡流程.xlsx 补一步。

数据来源：`tools/spell_data/<classId>.json`
    {
      "classId": "wizard", "className": "法师",
      "cantripKnown": 3, "spellsKnown": 6, "usesPrepared": true, "preparedStat": "智力",
      "cantrips": [ {name, school, castingTime, range, components, duration, ritual, concentration, description} ],
      "spells1":  [ ... ]
    }

用法：
    python tools/build_spells.py --check   # 只报告，不写文件
    python tools/build_spells.py           # 写 data/法术.xlsx、职业.xlsx、车卡流程.xlsx
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import sys

import openpyxl
from proofread_classic import reviewed_text
from openpyxl.styles import Alignment, Font

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
SPELL_DIR = os.path.join(ROOT, "tools", "spell_data")

SPELL_COLUMNS = [
    "systemId", "classId", "name", "level", "school", "castingTime",
    "range", "components", "duration", "description", "ritual", "concentration", "source",
]
SPELL_WIDTHS = [12, 12, 20, 8, 10, 16, 14, 22, 14, 70, 8, 12, 16]

CLASS_SPELL_COLUMNS = ["cantripsKnown", "spellsKnown", "preparedStat"]

STEP_KIND = "spells"
STEP_TITLE = "选择法术"
STEP_DESCRIPTION = (
    "1 级就会施法的职业在这里选法术：吟游诗人 / 术士 / 魔契师是「已知」制，牧师 / 德鲁伊按感知调整值准备，"
    "法师先抄 6 个进法术书。点法术卡能看到完整规则，数字按 5E 不全书来。"
)


def load_spell_data() -> list[dict]:
    files = sorted(glob.glob(os.path.join(SPELL_DIR, "*.json")))
    if not files:
        raise SystemExit(f"{SPELL_DIR} 下没有 JSON，先把法术数据放进去。")

    data = []
    for path in files:
        with open(path, encoding="utf-8") as fh:
            payload = json.load(fh)
        cantrips = payload.get("cantrips") or []
        spells1 = payload.get("spells1") or []
        if not cantrips and not spells1:
            continue
        data.append(
            {
                "classId": payload["classId"],
                "className": payload.get("className", payload["classId"]),
                "cantripKnown": int(payload.get("cantripKnown") or 0),
                "spellsKnown": int(payload.get("spellsKnown") or 0),
                "preparedStat": (payload.get("preparedStat") or "").strip(),
                "spells": [(0, item) for item in cantrips] + [(1, item) for item in spells1],
            }
        )
    return data


def write_spells_workbook(data: list[dict], check: bool) -> int:
    path = os.path.join(DATA, "法术.xlsx")
    rows: list[list[object]] = []
    for klass in data:
        for level, spell in klass["spells"]:
            rows.append([
                "dnd5e",
                klass["classId"],
                spell["name"],
                level,
                spell.get("school", ""),
                spell.get("castingTime", ""),
                spell.get("range", ""),
                spell.get("components", ""),
                spell.get("duration", ""),
                spell.get("description", ""),
                "是" if spell.get("ritual") else "否",
                "是" if spell.get("concentration") else "否",
            ])

    # 升级候选按职业法术表开放，已有详述按同名法术复用。
    details = {spell["name"]: spell for klass in data for _, spell in klass["spells"]}
    with open(os.path.join(SPELL_DIR, "expanded.json"), encoding="utf-8") as source:
        details.update({spell["name"]: spell for spell in json.load(source)["spells"]})
    with open(os.path.join(ROOT, "tools", "levelled_spell_lists.json"), encoding="utf-8") as source:
        for entry in json.load(source):
            spell = {**entry, **details.get(entry["name"], {})}
            for class_id in entry["classes"]:
                rows.append([
                    "dnd5e", class_id, entry["name"], entry["level"], entry["school"],
                    spell.get("castingTime", ""), spell.get("range", ""), spell.get("components", ""),
                    spell.get("duration", ""), spell.get("description", ""),
                    "是" if spell.get("ritual") else "否", "是" if spell.get("concentration") else "否",
                ])

    # 来源记录授予职业使用权的书，其他职业的同名基础法术不受影响。
    extensions = {}
    for class_id in ("sorcerer", "paladin", "wizard", "cleric", "druid", "bard"):
        with open(os.path.join(SPELL_DIR, f"{class_id}_extensions.json"), encoding="utf-8") as source:
            supplement = json.load(source)
        for row in rows:
            if row[1] == class_id:
                row[9] = supplement.get("descriptions", {}).get(row[2], row[9])
        # 各职业共享的扩展法术只维护一份描述。
        shared = [extensions[name] for name in supplement.get("shared", [])]
        for spell in sorted(shared + supplement["spells"], key=lambda item: item["level"]):
            extensions[spell["name"]] = spell
            rows.append([
                "dnd5e", class_id, spell["name"], spell["level"], spell["school"],
                spell["castingTime"], spell["range"], spell["components"], spell["duration"],
                spell["description"], "是" if spell["ritual"] else "否",
                "是" if spell["concentration"] else "否", spell["source"],
            ])

    for row, description in zip(rows, reviewed_text(rows)):
        row[9] = description
    if check:
        return len(rows)

    workbook = openpyxl.Workbook()
    sheet = workbook.active
    sheet.title = "spells"
    sheet.append(SPELL_COLUMNS)
    for cell in sheet[1]:
        cell.font = Font(bold=True)
    for row in rows:
        sheet.append(row)
    for index, width in enumerate(SPELL_WIDTHS, start=1):
        sheet.column_dimensions[openpyxl.utils.get_column_letter(index)].width = width
    for row in sheet.iter_rows(min_row=2, min_col=10, max_col=10):
        for cell in row:
            cell.alignment = Alignment(wrap_text=True, vertical="top")
    workbook.save(path)
    return len(rows)


def update_class_columns(data: list[dict], check: bool) -> int:
    path = os.path.join(DATA, "职业.xlsx")
    workbook = openpyxl.load_workbook(path)
    sheet = workbook["classes"]
    header = [str(cell.value).strip() if cell.value is not None else "" for cell in sheet[1]]

    # 缺的列补在末尾
    for name in CLASS_SPELL_COLUMNS:
        if name not in header:
            column = len(header) + 1
            sheet.cell(row=1, column=column, value=name)
            header.append(name)

    index_of = {name: header.index(name) + 1 for name in CLASS_SPELL_COLUMNS}
    id_column = header.index("id") + 1
    by_class = {klass["classId"]: klass for klass in data}
    touched = 0

    for row in range(2, sheet.max_row + 1):
        class_id = str(sheet.cell(row=row, column=id_column).value or "").strip()
        klass = by_class.get(class_id)
        if klass is None:
            continue
        values = {
            "cantripsKnown": klass["cantripKnown"],
            "spellsKnown": klass["spellsKnown"],
            "preparedStat": klass["preparedStat"] or None,
        }
        for name, value in values.items():
            cell = sheet.cell(row=row, column=index_of[name])
            if cell.value != value:
                cell.value = value
                touched += 1

    if not check and touched:
        workbook.save(path)
    workbook.close()
    return touched


def ensure_flow_step(check: bool) -> bool:
    """法术已经并进「技能与特性」步骤，这里只负责把历史遗留的 spells 步骤删掉。"""
    path = os.path.join(DATA, "车卡流程.xlsx")
    workbook = openpyxl.load_workbook(path)
    sheet = workbook["steps"] if "steps" in workbook.sheetnames else workbook.worksheets[0]
    header = [str(cell.value).strip() if cell.value is not None else "" for cell in sheet[1]]
    kind_column = header.index("kind") + 1

    targets = [
        row
        for row in range(2, sheet.max_row + 1)
        if str(sheet.cell(row=row, column=kind_column).value or "").strip().lower() == STEP_KIND
    ]
    for row in reversed(targets):
        if not check:
            sheet.delete_rows(row)
    if not check and targets:
        workbook.save(path)
    workbook.close()
    return bool(targets)


def main() -> int:
    parser = argparse.ArgumentParser(description="合成 data/法术.xlsx 并补职业 / 流程")
    parser.add_argument("--check", action="store_true", help="只统计，不写文件")
    args = parser.parse_args()

    data = load_spell_data()
    rows = write_spells_workbook(data, args.check)
    touched = update_class_columns(data, args.check)
    step_added = ensure_flow_step(args.check)

    classes = ", ".join(f"{klass['className']}({len(klass['spells'])})" for klass in data)
    print(f"{'将' if args.check else '已'}写法术 {rows} 条：{classes}")
    print(f"职业表{'将' if args.check else '已'}更新 {touched} 个单元格")
    print(f"车卡流程：{'还会清掉 1 个遗留的法术步骤' if (args.check and step_added) else ('已清掉遗留法术步骤' if step_added else '没有遗留法术步骤')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
