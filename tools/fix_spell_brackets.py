# -*- coding: utf-8 -*-
"""修掉关键词化时被误括的同形词，并把「天族」统一成 [天界]。"""

import glob
import json
import re

# 这些词条和普通用语同形，括进去会指错词条
BLOCKLIST_REPLACEMENTS = [
    ("[报复]", "报复"),
    ("[保护]", "保护"),
    ("[防御]", "防御"),
    ("[先攻]", "先攻"),
    ("超[自然]", "超自然"),
    ("[气]味", "气味"),
]

touched = 0
for path in sorted(glob.glob("tools/spell_data/*.json")):
    data = json.load(open(path, encoding="utf-8"))
    changed = False
    for group in ("cantrips", "spells1"):
        for spell in data.get(group, []):
            text = spell["description"]
            original = text
            for old, new in BLOCKLIST_REPLACEMENTS:
                text = text.replace(old, new)
            # 生物类型统一叫「天界」（词条里只有 天界）
            text = text.replace("天族", "天界")
            if "[" not in text and "[天界]" not in text:
                pass
            if "天界" in text and "[天界]" not in text:
                text = text.replace("天界", "[天界]", 1)
            if text != original:
                spell["description"] = text
                changed = True
                touched += 1
    if changed:
        json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

print(f"修正 {touched} 条法术讲解")
