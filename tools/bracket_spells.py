# -*- coding: utf-8 -*-
"""给法术补上 28 条术语词条，并把 183 条法术讲解全面关键词化。

步骤：
1. 往 关键词.规则.xlsx / 关键词.法术.xlsx / 关键词.怪物.xlsx 追加新词条（带显式 ID）；
2. 同步写进 tools/keyword_copy.json，再调用 apply_keyword_copy.py 把文案写回；
3. 给 tools/spell_data/*.json 的 description 加 [关键词]（每个术语只括第一次出现，最多 5 处）；
4. 最后重跑 build_spells.py 生成 data/法术.xlsx。
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys

import openpyxl
from openpyxl.utils import get_column_letter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
COPY = os.path.join(ROOT, "tools", "keyword_copy.json")
SPELL_DIR = os.path.join(ROOT, "tools", "spell_data")
PYTHON = sys.executable

CATEGORY_CODES = {"法术": "001", "规则": "004", "怪物": "010"}

# (分类, key, summary, content)
NEW_TERMS: list[tuple[str, str, str, str]] = [
    ("规则", "专注", "维持法术要专心：受伤或分心时要做体质豁免。",
     "需要专注的法术，施展后你必须一直维持它：持续时间最多到注明上限；你陷入[失能]或再施展另一个需要专注的法术时，前一个立刻结束。受到伤害时要作[体质]豁免，DC 取 10 与「所受伤害的一半」中较高的那个，失败则专注中断、法术结束。巨浪、地震这类环境干扰由 DM 决定要不要豁免。"),
    ("法术", "升环", "用更高环的法术位施展低环法术，换取更强效果。",
     "法术位可以「升环」使用：拿比法术本身环阶更高的[法术位]来施展它，通常能加强效果，例如多掷伤害骰、多指定目标或延长持续时间，具体写在法术条目的「升环」里。升环不改变法术的环阶，只是消耗更高环的位；戏法没有环阶，不能被升环。"),
    ("法术", "戏法", "0 环法术，不消耗法术位，可以反复施展。",
     "戏法是 0 环法术：不消耗[法术位]，可以无限次施展，施法时间通常是 1 个动作（少数是[附赠动作]）。戏法会随角色等级变强，一般是 5、11、17 级各提升一次，具体写在戏法条目里。它照样受施法规则约束：需要[专注]的仍要专注，被[沉默术]之类的效果照样挡得住。"),
    ("规则", "法术攻击", "用施法属性做的攻击检定，达到护甲等级即命中。",
     "法术攻击是「用魔法打人」的攻击检定：掷 d20 + [熟练加值] + 施法属性调整值，达到或超过目标[护甲等级]即命中。它和武器攻击一样会重击（自然 20），也照样受优势 / 劣势影响；区别是不靠力量或敏捷，而是靠你职业的[施法]属性。要求豁免的法术不算攻击，走[法术豁免DC]。"),
    ("规则", "仪式", "多花 10 分钟、不消耗法术位地施展带仪式标签的法术。",
     "带「仪式」标签的法术可以当仪式施展：[施法时间]增加 10 分钟，且不消耗[法术位]。只有「仪式施法」特性的职业（吟游诗人、牧师、德鲁伊、法师等）能这么做，而且法术必须在你已准备或已知的列表里，法师的还必须在法术书里。战斗中多花的 10 分钟基本用不上，仪式主要用于探索阶段。"),
    ("规则", "掩护", "躲在掩体后，护甲等级与敏捷豁免有加值。",
     "掩护分三档：半掩护 AC 与[敏捷]豁免 +2，四分之三掩护 +5，全掩护则无法被直接选为目标（只能靠范围效果或绕过去）。掩护由 DM 按你与目标之间的障碍判定，墙角、树后、矮墙后都算。它加的是防御，不改变你自己的攻击；「看不见目标」和「有掩护」是两件事，可能同时成立。"),
    ("规则", "动作", "一轮里最主要的那件事：攻击、施法、疾走、撤离、躲藏等。",
     "动作是你回合里最主要的行为：攻击、施展施法时间为 1 个动作的法术、疾走、撤离、躲藏、使用物件、协助、准备，各消耗 1 个动作。一轮通常只有 1 个动作，另有 1 个[附赠动作]、1 个[反应]和一段移动。多出来的动作来自特性（例如[动作如潮]），不是默认就有。"),
    ("规则", "附赠动作", "一轮一次的额外小动作，很多职业特性靠它发动。",
     "附赠动作是回合里额外的、较小的一件事：一轮最多 1 个，什么时候用都行，但不能和一个「同样消耗附赠动作」的效果同时用。它本身不能用来攻击或施法，除非某个特性或法术明确写「以附赠动作」；触发条件也必须满足，例如[疾风连击]要先执行攻击动作。"),
    ("规则", "反应", "在别人回合里插一手，一轮只有一次。",
     "反应是在别人的回合或特定触发条件下使用的即时动作：一轮只有 1 个，用掉就要等下一轮。常见来源是[借机攻击]、[护盾术]、[反制魅力]这类「当……时，你可以用反应……」的效果。它不能在自己回合里随便用，必须有触发条件；同一轮多个可选项只能挑一个。"),
    ("规则", "免疫", "对该类伤害或状态完全不受影响。",
     "免疫表示某类伤害或状态对你完全无效：伤害直接为 0，状态直接不成立，连豁免都不用掷。常见有毒素免疫、[恐慌]免疫、[魅惑]免疫。它只对写明的类型生效，不等于免疫所有伤害；和[抗性]（减半）不同，免疫也不会叠加成更多效果。"),
    ("规则", "隐形", "看不见你：你的攻击有优势，别人打你有劣势。",
     "隐形状态下，看不见你的生物对你的攻击检定有劣势，你的攻击检定有优势，并且可以像处在重度遮蔽下一样尝试躲藏。但它不等于无声无息：脚步、气味、痕迹仍可能暴露位置，有[盲感]、真实视觉的生物照样能感知你。你发动攻击或施展法术时，多数隐形效果会结束。"),
    ("规则", "失能", "不能做动作、附赠动作与反应，也无法维持专注。",
     "失能状态下你不能执行[动作]、[附赠动作]和[反应]，不能说话，也不能维持[专注]（已维持的专注会中断）。你通常仍能移动（除非效应另有说明），但无法反击、无法施法。很多控制效果都以失能为核心，例如[震慑]、[麻痹]、[昏迷]都包含失能。"),
    ("规则", "目盲", "看不见：你的攻击有劣势，敌人打你有优势。",
     "目盲状态下你看不见任何东西：攻击检定有劣势，依赖视觉的[属性检定]（读字、找暗门）自动失败；看不见你的敌人对你攻击有优势。你仍能靠声音判断大致方位。移除目盲常见手段是[次等复原术]或等效效果。"),
    ("规则", "耳聋", "听不见：依赖听觉的检定自动失败。",
     "耳聋状态下你听不见声音：依赖听觉的[属性检定]自动失败，也无法被声音唤醒或听见口令。它不影响你的攻击与防御，但会让你漏掉战场信息（队友喊话、背后接近的敌人）。移除耳聋常见手段是[次等复原术]或等效效果。"),
    ("规则", "中毒", "毒素缠身：攻击检定与属性检定有劣势。",
     "中毒状态下，你的攻击检定与[属性检定]有劣势。它本身不扣血，但会让所有靠掷骰的事变难。注意「毒素伤害」和「中毒」是两件事：[抗性]只减免伤害、不解状态，解毒要看[次等复原术]或效应说明。"),
    ("规则", "昏迷", "失去意识：失能、倒地，近身攻击必中且算重击。",
     "昏迷状态下你处于[失能]并倒地，不能移动、说话或行动，也不知道周围发生了什么。任何从 5 尺内对你发动的攻击都自动命中并成为重击；你还会自动失败[力量]与[敏捷]豁免，并开始做死亡豁免。生命值回到 0 以上才会醒来。"),
    ("怪物", "类人", "人类、精灵、地精这类两足智慧生物。",
     "类人生物指人类、精灵、矮人、半身人、兽人、地精、侏儒等常见的两足智慧种族，也包括大多数 NPC。不少法术专门针对类人（例如[魅惑类人]、[定身类人]），对野兽、亡灵、邪魔无效。以具体生物条目为准，DM 也可能把「看着像人」的怪物按类人处理。"),
    ("怪物", "妖精", "妖精荒野的原生生物，多带幻术与魅惑。",
     "妖精是来自妖精荒野的原生生物，例如小妖精、树精、妖精龙这类存在。它们常见免疫或[抗性]、会幻术与[魅惑]，很多法术（例如[防护善恶]、[驱散无信者]）专门针对妖精。它是生物类型，不等同于所有「精类」的用法，以具体生物条目为准。"),
    ("怪物", "元素", "气、土、火、水四种元素位面的原生生物。",
     "元素生物来自四大元素位面，例如火元素、水元素、土元素、风元素，以及魔蝠这类小型元素。它们通常免疫毒素与[力竭]等状态，并按类型有各自的[抗性]；[防护善恶]能挡它们的攻击与[魅惑]。[元素荒野变形]变的就是这类生物。"),
    ("规则", "黯蚀伤害", "负能量侵蚀生命的伤害类型。",
     "黯蚀伤害来自负能量，会腐蚀生命本身，常见于亡灵的攻击、[造成重伤]与死灵法术。规则上它只是一种伤害类型：目标有黯蚀[抗性]就减半，有[免疫]则无效。它本身不额外阻止治疗，也不造成[力竭]（除非效应自己写明）。"),
    ("规则", "火焰伤害", "高温与燃烧造成的伤害。",
     "火焰伤害来自高温、明火与爆炸，是最常见的元素伤害之一。目标有火焰[抗性]则减半，有[免疫]则无效。点燃、着火这类附加效果要另看效应说明，不是火焰伤害自带的。常见来源有[燃烧之手]、[火焰箭]、龙息与火元素。"),
    ("规则", "寒冷伤害", "低温与冰霜造成的伤害。",
     "寒冷伤害来自低温、冰霜与寒风。目标有寒冷[抗性]则减半，有[免疫]则无效。部分效应会附带减速或冻僵，那是对应效应的额外效果，不是寒冷伤害类别的通用规则。"),
    ("规则", "闪电伤害", "电流贯穿造成的伤害。",
     "闪电伤害来自电流与雷电。目标有闪电[抗性]则减半，有[免疫]则无效。部分效应会顺便推动目标或让它[失能]，这些要看具体效应，不是闪电伤害必定附带；穿着金属甲一般也不会因此多受伤，除非 DM 这么判。"),
    ("规则", "雷鸣伤害", "声波冲击造成的伤害。",
     "雷鸣伤害来自巨响与声波冲击，例如[雷鸣波]、[毁灭狂怒]。目标有雷鸣[抗性]则减半，有[免疫]则无效。它和闪电伤害是两种类型：雷声不等于电流，抗性也分开算；被[沉默术]罩住的人照样会被雷鸣伤害打到。"),
    ("规则", "强酸伤害", "腐蚀性液体与蒸汽造成的伤害。",
     "强酸伤害来自腐蚀性的酸液、酸雾与酸箭。目标有强酸[抗性]则减半，有[免疫]则无效。部分效应会持续腐蚀（例如回合开始时再受伤），那属于该效应的说明；酸一般还会弄坏非魔法装备，由 DM 判断。"),
    ("规则", "毒素伤害", "毒物与毒气造成的伤害。",
     "毒素伤害来自蛇毒、毒气、毒镖与毒素法术。目标有毒素[抗性]则减半，有[免疫]则无效；矮人与部分生物天生对毒素有抗性。毒素伤害与[中毒]状态是两回事：前者扣血，后者让攻击与检定有劣势。"),
    ("规则", "力场伤害", "纯粹的魔法力场造成的伤害，几乎不被减免。",
     "力场伤害是纯粹魔法能量造成的伤害，[魔法飞弹]是最典型的例子。它几乎没有对应的抗性，也很少被[免疫]，所以常被当作最稳的伤害类型；不过仍按普通伤害类型结算，护甲等级与豁免照常生效。"),
    ("规则", "心灵伤害", "精神冲击造成的伤害，只对有心智的生物有效。",
     "心灵伤害来自精神冲击、噩梦与心灵异能，例如[地狱之火]与[心灵屏障]的反弹。它打的是心智：目标有心灵[抗性]则减半，有[免疫]则无效；没有心智的构装或物体照规则通常仍按伤害类型结算，是否免疫由生物条目决定。"),
]


def append_keyword_rows() -> list[tuple[str, str, str]]:
    """把新词条写进对应分类的 xlsx，返回 (分类, key, id) 列表。"""
    added = []
    by_category: dict[str, list[tuple[str, str, str]]] = {}
    for category, key, summary, content in NEW_TERMS:
        by_category.setdefault(category, []).append((key, summary, content))

    for category, items in by_category.items():
        code = CATEGORY_CODES[category]
        path = os.path.join(DATA, f"关键词.{category}.xlsx")
        workbook = openpyxl.load_workbook(path)
        sheet = workbook["keywords"] if "keywords" in workbook.sheetnames else workbook.worksheets[0]
        header = [str(cell.value).strip() if cell.value is not None else "" for cell in sheet[1]]
        column = {name: index + 1 for index, name in enumerate(header)}

        existing_keys = {
            str(sheet.cell(row=row, column=column["key"]).value or "").strip()
            for row in range(2, sheet.max_row + 1)
        }
        max_id = 0
        for row in range(2, sheet.max_row + 1):
            value = str(sheet.cell(row=row, column=column["id"]).value or "").strip()
            if value.isdigit() and value.startswith(code) and len(value) == 8:
                max_id = max(max_id, int(value[3:]))

        for key, summary, content in items:
            if key in existing_keys:
                print(f"  已存在，跳过：{key}")
                continue
            max_id += 1
            new_id = f"{code}{max_id:05d}"
            row = sheet.max_row + 1
            sheet.cell(row=row, column=column["id"], value=new_id)
            sheet.cell(row=row, column=column["key"], value=key)
            sheet.cell(row=row, column=column["分类"], value=category) if "分类" in column else None
            sheet.cell(row=row, column=column["title"], value=key)
            sheet.cell(row=row, column=column["summary"], value=summary)
            sheet.cell(row=row, column=column["content"], value=content)
            sheet.cell(row=row, column=column["imageUrl"], value="") if "imageUrl" in column else None
            sheet.cell(row=row, column=column["isEnabled"], value="是")
            added.append((category, key, new_id))

        workbook.save(path)
        workbook.close()

    return added


def sync_copy_file() -> None:
    copy = json.load(open(COPY, encoding="utf-8"))
    for category, key, summary, content in NEW_TERMS:
        copy[key] = {"summary": summary, "content": content}
    json.dump(copy, open(COPY, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)


def bracket_descriptions() -> int:
    terms = sorted(json.load(open(COPY, encoding="utf-8")).keys(), key=len, reverse=True)
    touched = 0

    for name in sorted(os.listdir(SPELL_DIR)):
        if not name.endswith(".json"):
            continue
        path = os.path.join(SPELL_DIR, name)
        data = json.load(open(path, encoding="utf-8"))
        changed_any = False

        for group in ("cantrips", "spells1"):
            for spell in data.get(group, []):
                text = spell["description"]
                used = len(re.findall(r"\[[^\]]+\]", text))
                for term in terms:
                    if used >= 6:
                        break
                    if term not in text:
                        continue
                    # 已经括过的不重复括
                    if re.search(r"\[[^\]]*" + re.escape(term) + r"[^\]]*\]", text):
                        continue
                    # 找出第一个不在方括号里的出现位置
                    position = -1
                    depth = 0
                    index = 0
                    while True:
                        index = text.find(term, index)
                        if index < 0:
                            break
                        depth = 0
                        for ch in text[:index]:
                            if ch == "[":
                                depth += 1
                            elif ch == "]":
                                depth -= 1
                        if depth == 0:
                            position = index
                            break
                        index += len(term)
                    if position < 0:
                        continue
                    text = text[:position] + "[" + term + "]" + text[position + len(term):]
                    used += 1
                if text != spell["description"]:
                    spell["description"] = text
                    changed_any = True
                    touched += 1

        if changed_any:
            json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    return touched


def main() -> int:
    print("1) 追加词条")
    added = append_keyword_rows()
    print(f"   新增 {len(added)} 条")

    print("2) 同步 keyword_copy.json")
    sync_copy_file()

    print("3) 关键词化法术讲解")
    touched = bracket_descriptions()
    print(f"   改了 {touched} 条法术")

    print("4) 写回词条文案与法术表")
    for script in ("apply_keyword_copy.py", "build_spells.py"):
        result = subprocess.run([PYTHON, os.path.join(ROOT, "tools", script)], cwd=ROOT,
                                capture_output=True, text=True, encoding="utf-8")
        print("   " + (result.stdout.strip() or result.stderr.strip())[:400])
        if result.returncode != 0:
            return result.returncode

    return 0


if __name__ == "__main__":
    sys.exit(main())
