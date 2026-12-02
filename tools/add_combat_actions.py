# -*- coding: utf-8 -*-
"""把「战斗」相关的通用动作补成关键词：攻击 / 疾走 / 撤离 / 回避 / 协助 / 躲藏 /
预备 / 搜索 / 使用物件 / 推撞 / 擒抱，以及移动方式：行走 / 跳跃 / 攀爬 / 游泳 / 匍匐 / 起立。

文案写进 tools/keyword_copy.json（手写准稿），并往 data/关键词.战斗.xlsx 追加缺失行。
用法：
    python tools/add_combat_actions.py --check   # 只报告缺哪些
    python tools/add_combat_actions.py           # 写回 json + xlsx
"""

from __future__ import annotations

import argparse
import json
import os

from openpyxl import load_workbook

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
COPY_FILE = os.path.join(ROOT, "tools", "keyword_copy.json")
COMBAT_FILE = os.path.join(DATA, "关键词.战斗.xlsx")
CATEGORY = "战斗"

NEW_ENTRIES: dict[str, dict[str, str]] = {
    "攻击": {
        "summary": "最常用的动作：用武器或徒手发动一次近战或远程攻击。",
        "content": "执行攻击动作时，选一个触及或射程内的目标做一次攻击检定，命中后掷伤害骰；[徒手打击]也属于攻击动作。职业的[额外攻击]等特性可以让你用这个动作攻击多次。若要抓人或推开对手，用攻击动作里的[擒抱]、[推撞]特殊近战攻击。",
    },
    "疾走": {
        "summary": "动作：本回合额外获得等于你速度的移动力。",
        "content": "执行疾走动作后，本回合可以再移动等于你速度的距离；速度被降低时额外移动力一起降低（30 尺速度减到 15 尺，疾走只能多走 15 尺）。它只给移动力，不会让你多做一个动作，也不能和[撤离]、[回避]等动作同回合使用（每回合只有一个动作）。",
    },
    "撤离": {
        "summary": "动作：本回合的移动不会引发借机攻击。",
        "content": "执行撤离动作后，你本回合余下的移动不会引发[借机攻击]。它只保护你的移动，不阻止敌人用其它方式攻击你；被传送或被迫移动本来就不会引发借机攻击。",
    },
    "回避": {
        "summary": "动作：直到下回合开始，可见敌人对你的攻击有劣势，你的敏捷豁免有优势。",
        "content": "执行回避动作后，直到你下回合开始，所有能看见你的敌人对你的攻击检定有劣势，你进行的[敏捷]豁免有优势。若你陷入[失能]或速度降为 0，这些增益立刻失效。",
    },
    "协助": {
        "summary": "动作：让受协助者的下一次属性检定有优势，或让队友对 5 尺内目标的下一次攻击有优势。",
        "content": "协助有两种用法：一是帮助另一个生物做某件事，它在下回合开始前的下一次属性检定有优势；二是干扰你身边 5 尺内的一个敌人，让受协助的队友在下回合开始前对它的首次攻击检定有优势。两种都必须在你下回合开始前用掉。",
    },
    "躲藏": {
        "summary": "动作：做一次敏捷（隐匿）检定，尝试藏起来。",
        "content": "执行躲藏动作时做一次[敏捷]（[隐匿]）检定，结果与观察者的被动[察觉]对抗；成功则你处于看不见的状态，攻击有优势、被攻击有劣势。攻击、施法或走进开阔地通常会暴露位置；有[盲视]、真实视觉的敌人不吃这套。",
    },
    "预备": {
        "summary": "动作：设定触发条件，满足时用反应执行动作或移动。",
        "content": "执行预备动作时，先说明一个可观察的触发条件（例如「敌人进入 30 尺就射箭」），并决定届时要做的事：执行一个动作，或移动不超过速度的距离。条件满足时你用[反应]立刻执行；没满足就白费。预备法术要先用施法时间施展并[专注]维持，被打断则法术消散；每轮只有一个反应。",
    },
    "搜索": {
        "summary": "动作：专心搜索，DM 可能要求感知（察觉）或智力（调查）检定。",
        "content": "执行搜索动作时，把注意力放在寻找某物上：翻找房间、听门后的动静、检查墙上的暗门。DM 会按方式要求[感知]（[察觉]）或[智力]（[调查]）检定；它和被动察觉不同，是主动花动作去找，通常能发现躲藏者或细节。",
    },
    "使用物件": {
        "summary": "动作：操作一个需要动作才能使用的物件。",
        "content": "战斗回合里，拔出或收起武器、开门、从背包取药水这类小互动可以随移动或攻击顺带完成；但操作需要专注的物件（例如使用魔法物品、给他人灌药、启动复杂机关）要花一个动作。一回合想用第二个物件，也得再用一个动作。",
    },
    "推撞": {
        "summary": "特殊近战攻击：运动对抗，成功可击倒（摔绊）或推开 5 尺。",
        "content": "推撞是用[攻击]动作发起的特殊近战攻击，会取代你多次攻击中的一次。目标体型最多比你大一级、要在你触及范围内；你做[力量]（[运动]）检定，对抗对方的力量（运动）或[敏捷]（[体操]）（由对方选）。你赢就选一项：把目标击倒（摔绊，陷入[倒地]），或把它从你身边推开 5 尺。目标处于[失能]时你自动成功。",
    },
    "擒抱": {
        "summary": "特殊近战攻击：运动对抗，成功使目标被擒抱。",
        "content": "擒抱用[攻击]动作发起，取代多次攻击中的一次。目标体型最多比你大一级、在你触及范围内，且你至少要空出一只手；你做[力量]（[运动]）检定对抗对方的力量（运动）或[敏捷]（[体操]）。成功后目标陷入[受擒]状态；被擒抱者可以用动作做同样的对抗来逃脱。你移动时可以拖行它，但速度减半（除非它比你小两级或更多）。",
    },
    "行走": {
        "summary": "移动：回合内可移动至多等于速度的距离，可拆在动作前后。",
        "content": "你的回合内可以移动最多等于速度的距离，不需要动作；移动可以拆成几段，在动作、附赠动作或反应前后穿插。困难地形每尺多花 1 尺；从[倒地]起身要花一半速度。",
    },
    "跳跃": {
        "summary": "移动的一部分：长跳 / 高跳，每尺跳跃消耗 1 尺移动力，不占动作。",
        "content": "跳跃属于移动，不消耗动作或附赠动作：助跑 10 尺后，长跳距离等于你的[力量]值（尺），立定长跳减半；高跳高度为 3 + [力量]调整值（尺），立定高跳减半。每尺跳跃消耗 1 尺移动力，从起跳到落地的总距离不能超过剩余移动力。DM 可以要求[力量]（[运动]）检定跨越障碍；跨不过的缺口就跳不过去。",
    },
    "攀爬": {
        "summary": "移动：没有攀爬速度时，每尺攀爬额外消耗 1 尺移动力。",
        "content": "没有[攀爬速度]时，每爬 1 尺要花 2 尺移动力；有攀爬速度则按正常速度移动。湿滑或缺少抓附点的表面，DM 可能要求[力量]（[运动]）检定。",
    },
    "游泳": {
        "summary": "移动：没有游泳速度时，每尺游泳额外消耗 1 尺移动力。",
        "content": "没有[游泳速度]时，每游 1 尺要花 2 尺移动力；有游泳速度按正常速度。水流湍急或浪大的水域，DM 可能要求[力量]（[运动]）检定，失败会被冲走。",
    },
    "匍匐": {
        "summary": "移动：倒地时只能匍匐，每尺额外消耗 1 尺移动力。",
        "content": "倒地时你只能用匍匐移动（或传送魔法），每尺爬行花 2 尺移动力；在困难地形里匍匐每尺要 3 尺。匍匐不能起立，起立要花一半速度。",
    },
    "起立": {
        "summary": "移动：从倒地站起来要花一半速度的移动力。",
        "content": "在你的回合里，从[倒地]状态站起要消耗一半速度的移动力（30 尺速度花 15 尺），站起后可以继续移动或执行动作。速度不足或速度为 0 时无法起立；被[擒抱]或[束缚]也会限制移动。",
    },
}


def load_copy() -> dict[str, dict[str, str]]:
    with open(COPY_FILE, encoding="utf-8") as fh:
        return json.load(fh)


def save_copy(copy: dict[str, dict[str, str]]) -> None:
    with open(COPY_FILE, "w", encoding="utf-8") as fh:
        json.dump(copy, fh, ensure_ascii=False, indent=1)
        fh.write("\n")


def main() -> int:
    parser = argparse.ArgumentParser(description="补通用动作词条")
    parser.add_argument("--check", action="store_true", help="只检查，不写文件")
    args = parser.parse_args()

    copy = load_copy()
    workbook = load_workbook(COMBAT_FILE)
    sheet = workbook["keywords"] if "keywords" in workbook.sheetnames else workbook.worksheets[0]
    header = next(sheet.iter_rows(min_row=1, max_row=1, values_only=True))
    columns = {str(value).strip(): index for index, value in enumerate(header) if value is not None}

    existing = set()
    max_id = 0
    for row in sheet.iter_rows(min_row=2, values_only=True):
        key = str(row[columns["key"]] or "").strip()
        if key:
            existing.add(key)
        raw_id = str(row[columns["id"]] or "").strip()
        if raw_id.isdigit():
            max_id = max(max_id, int(raw_id))

    missing = [key for key in NEW_ENTRIES if key not in existing]
    print(f"战斗词条已有 {len(existing)} 条，待补 {len(missing)} 条：{', '.join(missing) or '无'}")

    if args.check:
        return 0

    added = 0
    updated = 0
    for row in sheet.iter_rows(min_row=2):
        key = str(row[columns["key"]].value or "").strip()
        entry = NEW_ENTRIES.get(key)
        if not entry:
            continue
        if str(row[columns["summary"]].value or "").strip() != entry["summary"]:
            row[columns["summary"]].value = entry["summary"]
            updated += 1
        if str(row[columns["content"]].value or "").strip() != entry["content"]:
            row[columns["content"]].value = entry["content"]
            updated += 1

    for key in missing:
        entry = NEW_ENTRIES[key]
        max_id += 1
        sheet.append(
            [
                f"{max_id:08d}",
                key,
                CATEGORY,
                key,
                entry["summary"],
                entry["content"],
                None,
                "是",
            ]
        )
        added += 1

    for key, entry in NEW_ENTRIES.items():
        copy[key] = entry

    workbook.save(COMBAT_FILE)
    save_copy(copy)
    print(
        f"已追加 {added} 条、更新 {updated} 处文案到 data/关键词.战斗.xlsx，"
        f"并把文案合并进 tools/keyword_copy.json。"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
