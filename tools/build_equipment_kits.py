#!/usr/bin/env python3
"""生成 data/装备.xlsx 的 kits 工作表：每个职业 2 套起始包，车卡时玩家挑一套。

用法：
    python tools/build_equipment_kits.py           # 重写 kits 工作表，并把 WEAPONS 里缺的武器补进 weapons
    python tools/build_equipment_kits.py --check   # 只校验 kits / weapons 与脚本是否一致

列说明：
- kitId：套装的稳定 id（车卡草稿里记住玩家选的哪一套）；
- classId：引用 职业.xlsx 的 id；
- name：车上显示的套装名，例如「重装战士」；
- armorId / shield / weaponIds / defaultWeaponId / pack：这一套的装备，weaponIds 逗号分隔；
- 前端会让玩家在 weaponIds 里选一把作为主手，其余视为随身携带。

改套装时优先改本文件里的 KITS 再重跑；管理台不会编辑装备，直接改 xlsx 后重跑本脚本会被覆盖。
依赖 openpyxl（见 README「开发命令」）。
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import openpyxl

REPO_ROOT = Path(__file__).resolve().parent.parent
EQUIPMENT_FILE = REPO_ROOT / "data" / "装备.xlsx"
SHEET_NAME = "kits"
HEADERS = ["kitId", "classId", "systemId", "name", "armorId", "shield", "weaponIds", "defaultWeaponId", "pack"]

# ---- 每个职业的起始套装（参考 5E 玩家手册的起始装备选项，做成 2 套） ----
KITS: list[dict[str, object]] = [
    {
        "kitId": "fighter-heavy",
        "classId": "fighter",
        "name": "重装战士",
        "armorId": "chain",
        "shield": True,
        "weaponIds": ["longsword", "handcrossbow"],
        "defaultWeaponId": "longsword",
        "pack": "探索者包",
    },
    {
        "kitId": "fighter-archer",
        "classId": "fighter",
        "name": "弓手战士",
        "armorId": "leather",
        "shield": False,
        "weaponIds": ["longsword", "longbow"],
        "defaultWeaponId": "longbow",
        "pack": "探索者包",
    },
    {
        "kitId": "ranger-scout",
        "classId": "ranger",
        "name": "荒野游侠",
        "armorId": "scale",
        "shield": False,
        "weaponIds": ["shortsword", "longbow"],
        "defaultWeaponId": "longbow",
        "pack": "探索者包",
    },
    {
        "kitId": "ranger-duelist",
        "classId": "ranger",
        "name": "双刀游侠",
        "armorId": "leather",
        "shield": False,
        "weaponIds": ["shortsword", "dagger"],
        "defaultWeaponId": "shortsword",
        "pack": "探索者包",
    },
    {
        "kitId": "monk-blade",
        "classId": "monk",
        "name": "持剑武僧",
        "armorId": "",
        "shield": False,
        "weaponIds": ["shortsword", "dart"],
        "defaultWeaponId": "shortsword",
        "pack": "探索者包",
    },
    {
        "kitId": "monk-spear",
        "classId": "monk",
        "name": "持矛武僧",
        "armorId": "",
        "shield": False,
        "weaponIds": ["spear", "dart"],
        "defaultWeaponId": "spear",
        "pack": "探索者包",
    },
    {
        "kitId": "druid-scimitar",
        "classId": "druid",
        "name": "弯刀德鲁伊",
        "armorId": "leather",
        "shield": True,
        "weaponIds": ["scimitar", "javelin"],
        "defaultWeaponId": "scimitar",
        "pack": "探索者包",
    },
    {
        "kitId": "druid-spear",
        "classId": "druid",
        "name": "持矛德鲁伊",
        "armorId": "leather",
        "shield": True,
        "weaponIds": ["spear", "javelin"],
        "defaultWeaponId": "spear",
        "pack": "探索者包",
    },
    {
        "kitId": "paladin-shield",
        "classId": "paladin",
        "name": "剑盾圣武士",
        "armorId": "chain",
        "shield": True,
        "weaponIds": ["longsword", "javelin"],
        "defaultWeaponId": "longsword",
        "pack": "探索者包",
    },
    {
        "kitId": "paladin-two-weapons",
        "classId": "paladin",
        "name": "双武器圣武士",
        "armorId": "chain",
        "shield": False,
        "weaponIds": ["longsword", "spear"],
        "defaultWeaponId": "longsword",
        "pack": "探索者包",
    },
    # ---- 2026-11-29：补齐其余 7 个职业 ----
    {
        "kitId": "barbarian-axe",
        "classId": "barbarian",
        "name": "巨斧狂战",
        "armorId": "",
        "shield": False,
        "weaponIds": ["greataxe", "handaxe", "javelin"],
        "defaultWeaponId": "greataxe",
        "pack": "探索者包",
    },
    {
        "kitId": "barbarian-spear",
        "classId": "barbarian",
        "name": "持矛狂战",
        "armorId": "",
        "shield": False,
        "weaponIds": ["spear", "handaxe", "javelin"],
        "defaultWeaponId": "spear",
        "pack": "探索者包",
    },
    {
        "kitId": "bard-rapier",
        "classId": "bard",
        "name": "刺剑诗人",
        "armorId": "leather",
        "shield": False,
        "weaponIds": ["rapier", "dagger"],
        "defaultWeaponId": "rapier",
        "pack": "艺人包",
    },
    {
        "kitId": "bard-longsword",
        "classId": "bard",
        "name": "长剑诗人",
        "armorId": "leather",
        "shield": False,
        "weaponIds": ["longsword", "dagger"],
        "defaultWeaponId": "longsword",
        "pack": "外交官包",
    },
    {
        "kitId": "cleric-warhammer",
        "classId": "cleric",
        "name": "战锤牧师",
        "armorId": "scale",
        "shield": True,
        "weaponIds": ["warhammer", "javelin"],
        "defaultWeaponId": "warhammer",
        "pack": "祭司包",
    },
    {
        "kitId": "cleric-mace",
        "classId": "cleric",
        "name": "链甲牧师",
        "armorId": "chain",
        "shield": True,
        "weaponIds": ["mace", "javelin"],
        "defaultWeaponId": "mace",
        "pack": "探索者包",
    },
    {
        "kitId": "rogue-rapier",
        "classId": "rogue",
        "name": "刺剑盗贼",
        "armorId": "leather",
        "shield": False,
        "weaponIds": ["rapier", "dagger"],
        "defaultWeaponId": "rapier",
        "pack": "盗贼包",
    },
    {
        "kitId": "rogue-shortbow",
        "classId": "rogue",
        "name": "短弓盗贼",
        "armorId": "leather",
        "shield": False,
        "weaponIds": ["shortsword", "shortbow", "dagger"],
        "defaultWeaponId": "shortsword",
        "pack": "地城包",
    },
    {
        "kitId": "sorcerer-crossbow",
        "classId": "sorcerer",
        "name": "轻弩术士",
        "armorId": "",
        "shield": False,
        "weaponIds": ["lightcrossbow", "dagger"],
        "defaultWeaponId": "lightcrossbow",
        "pack": "地城包",
    },
    {
        "kitId": "sorcerer-spear",
        "classId": "sorcerer",
        "name": "持矛术士",
        "armorId": "",
        "shield": False,
        "weaponIds": ["spear", "dagger"],
        "defaultWeaponId": "spear",
        "pack": "探索者包",
    },
    {
        "kitId": "warlock-crossbow",
        "classId": "warlock",
        "name": "轻弩魔契师",
        "armorId": "leather",
        "shield": False,
        "weaponIds": ["lightcrossbow", "dagger"],
        "defaultWeaponId": "lightcrossbow",
        "pack": "学者包",
    },
    {
        "kitId": "warlock-quarterstaff",
        "classId": "warlock",
        "name": "长棍魔契师",
        "armorId": "leather",
        "shield": False,
        "weaponIds": ["quarterstaff", "dagger"],
        "defaultWeaponId": "quarterstaff",
        "pack": "地城包",
    },
    {
        "kitId": "wizard-quarterstaff",
        "classId": "wizard",
        "name": "长棍法师",
        "armorId": "",
        "shield": False,
        "weaponIds": ["quarterstaff", "dagger"],
        "defaultWeaponId": "quarterstaff",
        "pack": "学者包",
    },
    {
        "kitId": "wizard-dagger",
        "classId": "wizard",
        "name": "匕首法师",
        "armorId": "",
        "shield": False,
        "weaponIds": ["dagger", "dart"],
        "defaultWeaponId": "dagger",
        "pack": "探索者包",
    },
]

# 上面 7 个职业的套装用到的武器原来不在 装备.xlsx 的 weapons 表里，这里补齐；
# 已存在就跳过，所以可以反复跑。
WEAPON_HEADERS = ["id", "systemId", "name", "damage", "damageType", "ability", "ranged", "properties"]
WEAPONS: list[list[object]] = [
    ["greataxe", "dnd5e", "巨斧", "1d12", "挥砍", "力量", "否", "heavy, two-handed"],
    ["handaxe", "dnd5e", "手斧", "1d6", "挥砍", "力量", "否", "light, thrown"],
    ["mace", "dnd5e", "钉头锤", "1d6", "钝击", "力量", "否", ""],
    ["warhammer", "dnd5e", "战锤", "1d8", "钝击", "力量", "否", "versatile(1d10)"],
    ["quarterstaff", "dnd5e", "长棍", "1d6", "钝击", "力量", "否", "versatile(1d8)"],
    ["rapier", "dnd5e", "刺剑", "1d8", "穿刺", "敏捷", "否", "finesse"],
    ["shortbow", "dnd5e", "短弓", "1d6", "穿刺", "敏捷", "是", "ammunition, two-handed"],
    ["lightcrossbow", "dnd5e", "轻弩", "1d8", "穿刺", "敏捷", "是", "ammunition, loading, two-handed"],
]


def kit_rows() -> list[list[object]]:
    return [
        [
            kit["kitId"],
            kit["classId"],
            "dnd5e",
            kit["name"],
            kit["armorId"],
            "是" if kit["shield"] else "否",
            ",".join(kit["weaponIds"]),
            kit["defaultWeaponId"],
            kit["pack"],
        ]
        for kit in KITS
    ]


def ensure_weapons(workbook) -> int:
    """把 WEAPONS 里缺的武器补进 weapons 工作表，已存在的跳过。返回新增条数。"""
    sheet = workbook["weapons"]
    header = [str(cell.value).strip() if cell.value is not None else "" for cell in sheet[1]]
    column = {name: index for index, name in enumerate(header)}
    unknown = [name for name in WEAPON_HEADERS if name not in column]
    if unknown:
        raise SystemExit(f"weapons 表头缺列：{unknown}（实际 {header}）")
    existing = {
        str(sheet.cell(row=row, column=column["id"] + 1).value or "").strip()
        for row in range(2, sheet.max_row + 1)
    }
    added = 0
    for weapon in WEAPONS:
        if weapon[0] in existing:
            continue
        row = sheet.max_row + 1
        for name, value in zip(WEAPON_HEADERS, weapon):
            sheet.cell(row=row, column=column[name] + 1, value=value)
        added += 1
    return added


def check() -> int:
    problems: list[str] = []
    if not EQUIPMENT_FILE.exists():
        problems.append(f"缺少 {EQUIPMENT_FILE.name}")
    else:
        workbook = openpyxl.load_workbook(EQUIPMENT_FILE, data_only=True)
        sheet = workbook[SHEET_NAME]
        actual_headers = [cell.value for cell in sheet[1]]
        if actual_headers != HEADERS:
            problems.append(f"{EQUIPMENT_FILE.name} / {SHEET_NAME} 表头与脚本不一致：{actual_headers}")
        else:
            actual = [
                [str(cell) if cell is not None else "" for cell in row]
                for row in sheet.iter_rows(min_row=2, values_only=True)
                if row and any(cell is not None for cell in row)
            ]
            expected = [[str(cell) for cell in row] for row in kit_rows()]
            if actual != expected:
                problems.append(f"{EQUIPMENT_FILE.name} / {SHEET_NAME} 与脚本不一致")

        weapons = workbook["weapons"]
        weapon_ids = {
            str(weapons.cell(row=row, column=1).value or "").strip()
            for row in range(2, weapons.max_row + 1)
        }
        missing_weapons = [weapon[0] for weapon in WEAPONS if weapon[0] not in weapon_ids]
        if missing_weapons:
            problems.append(f"{EQUIPMENT_FILE.name} / weapons 缺武器：{missing_weapons}")
        referenced = {weapon for kit in KITS for weapon in kit["weaponIds"]}
        dangling = sorted(referenced - weapon_ids)
        if dangling:
            problems.append(f"kits 引用了 weapons 里没有的 id：{dangling}")

    for problem in problems:
        print(f"- {problem}")
    return 1 if problems else 0


def build() -> int:
    workbook = openpyxl.load_workbook(EQUIPMENT_FILE)
    added_weapons = ensure_weapons(workbook)
    index = workbook.sheetnames.index(SHEET_NAME) if SHEET_NAME in workbook.sheetnames else workbook.sheetnames.index("armor") + 1
    del workbook[SHEET_NAME]
    sheet = workbook.create_sheet(SHEET_NAME, index)
    sheet.append(HEADERS)
    for row in kit_rows():
        sheet.append(row)
    for column, width in {"A": 16, "B": 12, "C": 10, "D": 16, "E": 12, "F": 8, "G": 28, "H": 18, "I": 14}.items():
        sheet.column_dimensions[column].width = width
    workbook.save(EQUIPMENT_FILE)
    extra = f"，weapons 补了 {added_weapons} 种" if added_weapons else ""
    print(f"写入 {EQUIPMENT_FILE.relative_to(REPO_ROOT)} / {SHEET_NAME}（{len(KITS)} 套起始装备{extra}）")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="生成每个职业的起始装备套")
    parser.add_argument("--check", action="store_true", help="只校验，不写文件")
    args = parser.parse_args()
    return check() if args.check else build()


if __name__ == "__main__":
    sys.exit(main())
