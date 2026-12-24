"""Sync reviewed 2014 spell text and fill missing keyword entries. Pass --write to update the two workbooks."""
import argparse
import re
from pathlib import Path

import openpyxl

DATA = Path(__file__).resolve().parents[1] / "data"
# 2014 PHB, Elemental Evil Player's Companion, XGE (including errata) and TCE.
# Store the same mechanics on every class list, keeping class-specific source tags.
DESCRIPTIONS = {
    "毕格比之手": "创造大型力场手掌。AC 20，生命上限与你相同，力量 26，敏捷 10。施法时和后续用附赠动作时，可令手掌移动至多 60 尺并选择一种效果。金刚拳对手掌 5 尺内的生物或物件作近战法术攻击，命中造成 4d8 力场伤害。飞击掌推开生物，擒拿掌可擒抱至多巨型的生物并以附赠动作挤压，造成 2d6 加施法属性调整值的钝击伤害。护身掌挡在你与选定的生物之间提供半身掩护。每升一环，拳击加 2d8，挤压加 2d6。",
    "魔邓肯之剑": "剑形力场出现时，对剑刃 5 尺内的一个目标作近战法术攻击，命中造成 3d10 力场伤害。持续期间可用附赠动作将剑移动至多 20 尺至可见位置，再对相同或不同目标发动一次攻击。",
    "风暴法球": "半径 20 尺的球内是困难地形。球出现时在内或在其中结束回合的生物做力量豁免，失败受 2d6 钝击伤害。可用附赠动作对距球心 60 尺内的一个生物作远程法术攻击，球内目标使攻击具有优势。命中受 4d6 闪电伤害。每升一环，两类伤害各增加 1d6。",
    "众星冠冕": "生成七枚光点。以附赠动作消耗一枚，对 120 尺内的生物或物件作远程法术攻击，命中受 4d12 光耀伤害。未命中也消耗光点，用完即结束。至少四枚时提供 30 尺明亮光照及其外 30 尺微光，余一至三枚时只有 30 尺微光。每升一环多两枚。",
    "光墙术": "光墙出现时身处其中的生物做体质豁免，失败受 4d8 光耀伤害并目盲，成功只受半伤。目盲者每个回合结束时可重试豁免。在墙内结束回合受 4d8 光耀伤害。你能用动作对墙壁 60 尺内可见生物作远程法术攻击，命中受 4d8 光耀伤害。每发射一次墙长减少 10 尺，减至零时结束。每升一环，伤害增加 1d8。",
    "剑刃防护": "直到你下个回合结束，你对武器攻击造成的钝击、穿刺和挥砍伤害具有抗性。此戏法无需专注。",
    "毒气喷涌": "选择 10 尺内一个你能看见的生物。目标进行体质豁免，失败受 1d12 毒素伤害。5、11、17 级各加 1d12。",
    "颤栗之触": "对射程内一个生物作远程法术攻击。命中受 1d8 暗蚀伤害，且直到你下回合开始都无法恢复生命。若命中亡灵，它直到你下回合结束对你的攻击检定具有劣势。5、11、17 级各加 1d8。",
    "灵体武器": "在射程内创造一把浮空武器，可立即对武器 5 尺内的生物作近战法术攻击。命中造成 1d8 加施法属性调整值的力场伤害。后续回合可用附赠动作将它移动至多 20 尺并再攻击一次。无需专注。每比二环高两环，伤害增加 1d8。",
    "猎人印记": "用附赠动作标记一个可见生物。每次以武器攻击命中它时额外造成 1d6 伤害，寻找它的感知（察觉或生存）检定具有优势。它降至 0 生命值后可在后续自己的回合以附赠动作转移印记。三至四环专注至多 8 小时，五环及以上至多 24 小时。",
    "鸣雷破": "周围 5 尺内除你外的生物做体质豁免，失败受 1d6 雷鸣伤害。雷声在 100 尺内可闻。5、11、17 级时各增加 1d6。",
    "靡叶生华": "指定一点，半径 10 尺内由你选择的生物做体质豁免，失败受 2d6 暗蚀伤害，成功减半。非魔法植被枯萎。区域内一个指定生物可花费一颗未用的生命骰，恢复掷值加你的施法属性调整值点生命。每升一环伤害加 1d6，可花费的生命骰上限加一颗。",
    "龙息术": "触碰一个有嘴的自愿生物，选择强酸、寒冷、火焰、闪电或毒素。目标可用动作喷吐 15 尺锥形能量。区域内每个生物做敏捷豁免，失败受该类型的 3d6 伤害，成功减半。每升一环加 1d6。",
    "心灵尖刺": "可见目标做感知豁免，失败受 3d8 心灵伤害，成功减半。失败时，只要双方仍在同一位面，你就能在持续时间内知晓其位置。它不能对你躲藏，隐形也无法使其对你获得相应好处。每升一环加 1d8。",
    "假寐术": "至多三个可见的自愿生物昏迷 10 分钟。受伤或被人用动作唤醒会提前结束。睡满的生物获得短休收益，完成长休前不能再受此法术影响。每升一环多选一个目标。",
    "魅惑怪物": "一个可见生物做感知豁免。若你或同伴正与它战斗，它具有优势。失败时它被你魅惑并对你友好，直到法术结束或你们伤害它。效果结束后它知道被你魅惑。每升一环可多选一个目标，施法时各目标相距须在 30 尺内。",
    "浓酸球": "以射程内一点为中心，半径 20 尺内的每个生物做敏捷豁免。失败受 10d4 强酸伤害，并在其下回合结束时再受 5d4。成功只受初次伤害的一半。每升一环仅初次伤害增加 2d4。",
    "钢风斩": "挥动作为材料的武器，选择至多五个可见生物，分别作近战法术攻击。每次命中造成 6d10 力场伤害。随后可传送到任一所选目标 5 尺内、你能看见且未被占据的空间，不要求命中。",
    "汲能术": "可见目标做敏捷豁免。成功受 2d8 暗蚀伤害并结束法术。失败受 4d8 暗蚀伤害，之后你每回合可用动作自动再次造成该伤害。动作另用、目标离开射程或对你具有全身掩护时结束。每次回复实际伤害一半的生命。每升一环伤害加 1d8。",
    "负能量洪流": "可见的非亡灵目标做体质豁免，失败受 5d12 暗蚀伤害，成功减半。被此伤害杀死的目标在你下回合开始时变为僵尸，追逐距离最近的可见生物。亡灵目标不做豁免，改为获得 5d12 掷值一半的临时生命值。",
    "突触静止": "半径 20 尺内智力至少为 3 的生物做智力豁免，失败受 8d6 心灵伤害，成功减半。失败者在 1 分钟内进行攻击检定、属性检定或维持专注的体质豁免时各减 1d6。每回合结束时可重复豁免，成功则终止干扰。",
    "律令痛苦": "对生命值不超过 100 且不免疫魅惑的可见生物生效。各种速度上限为 10 尺，攻击检定、属性检定及体质以外的豁免具有劣势。施法须先通过体质豁免，否则法术失败且消耗照付。每回合结束时体质豁免成功可解除。",
    "幻影巨龙": "创造巨型龙幻象，可见它的敌人须做感知豁免以免恐慌 1 分钟。恐慌者在回合结束时若看不到幻象可重试。你可用附赠动作让幻象移动至多 60 尺并喷吐 60 尺锥形能量。范围内生物做智力豁免，失败受 7d6 伤害，成功减半。类型在施法时从强酸、寒冷、火焰、闪电、暗蚀、毒素中选择。用动作调查并通过智力（调查）检定可识破幻象，对吐息豁免具有优势。",
    "灾厄之刃": "在可见空处制造剑形裂隙，可对其 5 尺内的目标作至多两次近战法术攻击。命中受 4d12 力场伤害，自然 18–20 重击时共 12d12。后续回合可用附赠动作移动裂隙至多 30 尺并再攻击至多两次。裂隙能穿过包括力场墙在内的屏障。",
    "无敌术": "专注期间你免疫所有伤害。没有伤害的效果仍可影响你，陷入失能等情况仍可中断专注。施法消耗价值至少 500 金币的精金小片。",
    "警戒箭阵": "把 4 支非魔法箭或弩矢插在地面。你以外的生物在一回合中首次进入距弹药 30 尺内或在那里结束回合时，一支弹药射向它并被销毁。敏捷豁免失败受 1d6 穿刺伤害。施法时可指定忽略的生物。弹药耗尽即结束，每升一环多放 2 支。",
    "哈达之欲": "制造半径 20 尺的黑暗严寒球体。区域是困难地形，光照无法照亮，完全处在其中的生物目盲。在其中开始回合受 2d6 寒冷伤害，在其中结束回合须做敏捷豁免，失败受 2d6 强酸伤害。",
    "闪电箭矢": "持续期间下一次远程武器攻击将弹药或投掷武器变为闪电。照常掷命中，以 4d8 闪电伤害替代通常的武器伤害，未命中减半。无论是否命中，目标 10 尺内的每个生物做敏捷豁免，失败受 2d8 闪电伤害，成功减半。每升一环两项各加 1d8。",
    "箭如雨下": "向空中抛出一件非魔法武器或射出一发非魔法弹药，复制品覆盖 60 尺锥形区域。其中每个生物做敏捷豁免，失败受 3d8 伤害，成功减半。类型与武器或弹药相同。",
    "万箭齐发": "向空中抛出一件非魔法武器或射出一发非魔法弹药，复制品落入以射程内一点为中心、半径 40 尺、高 20 尺的柱形区域。其中每个生物做敏捷豁免，失败受 8d8 伤害，成功减半。类型与武器或弹药相同。",
    "迅捷箭袋": "持续期间每个自己的回合可用附赠动作，以使用此箭袋弹药的武器攻击两次。用去的弹药由相似的非魔法弹药补上。箭袋离手即结束，法术创造的弹药在法术结束时瓦解。施法本身也占用附赠动作。",
    "轰雷剑": "用作法术材料的近战武器攻击 5 尺内一个生物。命中后，若目标在你下回合开始前自愿移动至少 5 尺，则受 1d8 雷鸣伤害并结束法术。5 级起命中另加 1d8 雷鸣伤害，移动伤害升至 2d8。11、17 级时两项各再加 1d8。",
    "翠炎剑": "用作法术材料的近战武器攻击 5 尺内一个生物。命中时可让火焰跳向目标 5 尺内你可见的另一生物，造成等同施法属性调整值的火焰伤害。5、11、17 级时，首次命中的额外火焰伤害和跳跃伤害各增加 1d8。",
    "剑刃爆发": "你周围 5 尺内所有其他生物各做敏捷豁免，失败受 1d6 力场伤害。5、11、17 级时各增加 1d6。",
    "心灵之楔": "可见目标做智力豁免。失败受 1d6 心灵伤害，并在你下回合结束前的下一次豁免中减去 1d4。5、11、17 级时伤害各增加 1d6。",
    "闪电牵引": "一个可见生物做力量豁免。失败就被沿直线向你拉近至多 10 尺，只有被拉至你 5 尺内才受 1d8 闪电伤害。5、11、17 级时各增加 1d8。",
    "吸收元素": "受到强酸、寒冷、火焰、闪电或雷鸣伤害时用反应施展。对触发伤害及同类型伤害具有抗性，持续至你下回合开始。下回合第一次近战攻击命中时额外造成 1d6 同类型伤害，随后法术结束。每升一环额外伤害加 1d6。",
    "弹射术": "选择一件未被穿戴或携带、重 1 至 5 磅的物件，令其沿直线飞行至多 90 尺。路径上的生物做敏捷豁免，失败则被击中并阻止物件继续飞行。物件撞上生物或实体时，双方各受 3d8 钝击伤害。每升一环重量上限加 5 磅，伤害加 1d8。",
    "冰刃": "向一个生物发动远程法术攻击，命中造成 1d10 穿刺伤害。无论是否命中，目标及其 5 尺内每个生物均做敏捷豁免，失败受 2d6 寒冷伤害。每升一环仅寒冷伤害加 1d6。重击仅加倍初次命中的穿刺伤害骰。",
    "塔莎心灵鞭": "一个可见生物做智力豁免。失败受 3d6 心灵伤害，直至其下回合结束不能使用反应，且下回合只能在移动、动作、附赠动作中选一种。成功仅受一半伤害。每升一环多指定一个生物。",
    "阿迦纳萨喷火术": "火焰从你延伸出长 30 尺、宽 5 尺的线形区域。区域内每个生物做敏捷豁免，失败受 3d8 火焰伤害，成功减半。每升一环加 1d8。",
    "史尼洛雪球群": "指定施法距离内一点。其周围 5 尺半径球形区域内的每个生物做敏捷豁免，失败受 3d6 寒冷伤害，成功减半。每升一环加 1d6。",
    "治愈之魂": "生物在一回合内首次进入灵体空间或在那里开始回合时，若你能看见它，可让它恢复 1d6 生命值，无需动作。对构装和亡灵无效。总治疗次数为 1 加施法属性调整值，至少 2 次，用完后灵体消失。可用附赠动作将灵体移动至多 30 尺。每升一环每次治疗增加 1d6。",
}

for alias in ("吸血鬼之触", "汲血之触"):
    DESCRIPTIONS[alias] = ("近战法术攻击命中造成 3d6 暗蚀伤害，你恢复等于所造成暗蚀伤害一半的生命值，向下取整。"
                           "专注期间每个自己的回合可用动作再攻击一次。每升一环伤害加 1d6。")

SUMMONS = {
    "野兽召唤术": "选择陆地、海洋或天空。陆地与海洋形态能协同作战，天空形态可飞掠。",
    "妖精召唤术": "选择狂怒、欢愉或狡黠的性情，决定附赠动作传送 30 尺时的附加效果。",
    "亡灵召唤术": "选择幽魂、腐尸或骷髅形态，分别擅长恐惧、毒素与麻痹、远程暗蚀攻击。",
    "异怪召唤术": "选择眼魔眷属、夺心魔或史拉蟾形态，分别擅长眼射线、心灵干扰或再生。",
    "构装召唤术": "选择黏土、金属或石质形态，分别拥有受击反击、灼热躯体或迟缓效果。",
    "元素召唤术": "选择风、土、火或水形态。形态决定移动方式、抗性和攻击伤害类型。",
    "天界召唤术": "选择复仇者或守卫者。前者使用光耀弓，后者用钉头锤命中时可提供临时生命值。",
    "龙类灵魄召唤术": "选择色彩龙、宝石龙或金属龙，并从其抗性中选择一种与它共享。多重攻击另含一次 30 尺锥形吐息。",
    "邪魔召唤术": "选择恶魔、魔鬼或尤格罗斯魔形态。形态决定移动、攻击方式与额外能力。",
}
for summon, forms in SUMMONS.items():
    DESCRIPTIONS[summon] = (forms + "灵魄在射程内可见的空处出现，共用你的先攻，紧随你的回合行动。"
        "口头指挥无需动作，无指令时采取闪避并避开危险。多重攻击的攻击次数为法术环阶的一半，向下取整。生命值降至 0 或法术结束时消失。")


def reviewed_text(rows):
    by_name = {}
    for row in rows:
        if row[9] and len(row[9]) > len(by_name.get(row[2], "")):
            by_name[row[2]] = row[9]
    return [(DESCRIPTIONS.get(r[2]) or r[9] or by_name.get(r[2]) or "")
            .replace("[构装生物]生物", "[构装生物]") for r in rows]


def audit(write=False):
    book = openpyxl.load_workbook(DATA / "法术.xlsx")
    tab = book["spells"]
    keyword_book = openpyxl.load_workbook(DATA / "关键词.法术.xlsx")
    terms = keyword_book.active
    used = {row[1] for f in DATA.glob("关键词.*.xlsx")
            for row in list(openpyxl.load_workbook(f, read_only=True).active.values)[1:]}
    reviewed_keys = {"剑刃防护", "毒气喷涌", "颤栗之触", "灵体武器", "十字军披风", "魔邓肯之剑", "毕格比之手"}
    generated = {row[1].value: row for row in list(terms.rows)[1:]
                 if str(row[5].value).startswith("5E · ") or row[1].value in reviewed_keys}
    next_id = max(int(row[0]) for row in list(terms.values)[1:]) + 1
    entries, seen, metadata = {}, set(), {}
    changes = additions = updates = 0
    reviewed = reviewed_text(list(tab.values)[1:])
    for cells, revised in zip(list(tab.rows)[1:], reviewed):
        values = [cell.value for cell in cells]
        _, job, name, level, school, time, distance, components, duration, body, ritual, focus, source = values
        if name == "十字军披风" and distance == "自身":
            distance = cells[6].value = "自身（30 尺半径）"
            changes += 1
        assert (job, name) not in seen, (job, name)
        seen.add((job, name))
        assert 0 <= level <= 9 and name and school and revised and time and distance and duration, name
        assert ('专注' in duration) == (focus == '是'), name
        fields = level, school, time, distance, duration, ritual, focus
        assert fields == metadata.setdefault(name, fields), name
        if body != revised:
            changes += 1
            body = cells[9].value = revised
        if name not in entries or len(body) > len(entries[name][-1]):
            head = " · ".join(x for x in [
                '5E', source if source and source != 'TCE-optional' else '', f"{level} 环" if level else "戏法",
                school, time, distance, duration, '仪式' if ritual == '是' else ''
            ] if x)
            entries[name] = head, components, body
    assert not (set(DESCRIPTIONS) - set(entries))
    for name, (head, components, body) in entries.items():
        # The two unqualified names are also paladin Channel Divinity options.
        if name in {"自然之怒", "神圣武器"}:
            name += "（法术）"
        if name in used and name not in generated:
            continue
        summary = re.sub(r'[\[\]]', '', body.split("。")[0])
        if len(summary) > 96:
            summary = head
        text = "\n".join([head, '施法成分　' + (components or '见法术说明'), body])
        if name in generated:
            row = generated[name]
            if (row[4].value, row[5].value) != (summary, text):
                row[4].value, row[5].value = summary, text
                updates += 1
            continue
        terms.append([f"{next_id:08}", name, '法术', name, summary, text, None, '是'])
        next_id += 1
        additions += 1
    print(f"{len(seen)} class spells, {len(entries)} names, {changes} text updates, {additions} missing keywords, {updates} stale keywords")
    if not write:
        assert not (changes or additions or updates), "Run with --write after reviewing differences"
    else:
        if changes:
            book.save(DATA / "法术.xlsx")
        if additions or updates:
            keyword_book.save(DATA / "关键词.法术.xlsx")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true")
    audit(parser.parse_args().write)
