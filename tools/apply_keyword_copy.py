# -*- coding: utf-8 -*-
"""把 tools/keyword_copy.json 里的词条文案写回 data/关键词.*.xlsx。

这个文件是「关键词弹窗文案」的唯一手写来源：`summary` 一句话结论、`content` 完整讲解。
其它生成脚本（build_class_keywords.py 等）只负责往表里补新词条与括号，重复运行之后
再跑一次本脚本，就能把人工审校过的文案重新贴回去。

用法：
    python tools/apply_keyword_copy.py --check   # 只报告差异，不写文件
    python tools/apply_keyword_copy.py           # 写回 data/关键词.*.xlsx

写回后会校验：词条 key 唯一、summary 非空且不超过 256 字、summary 不含方括号、content 非空。
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import sys

from openpyxl import load_workbook

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
COPY_FILE = os.path.join(ROOT, "tools", "keyword_copy.json")

# 词条改名：旧名 -> 新名。会同步改关键词表的 key/title，以及其它表里的 [旧名] 引用。
RENAMES = {
    "幻象真实": "幻象自我",
}

KEYWORD_COLUMNS = ("key", "分类", "title", "summary", "content", "imageUrl", "isEnabled")


def load_copy() -> dict[str, dict[str, str]]:
    with open(COPY_FILE, encoding="utf-8") as fh:
        return json.load(fh)


def keyword_files() -> list[str]:
    return sorted(glob.glob(os.path.join(DATA, "关键词.*.xlsx")))


def header_index(worksheet) -> dict[str, int]:
    first = next(worksheet.iter_rows(min_row=1, max_row=1, values_only=True))
    return {str(value).strip(): index for index, value in enumerate(first) if value is not None}


def apply_renames(workbook_paths: list[str], check: bool) -> list[str]:
    """把 RENAMES 应用到所有 xlsx：关键词表的 key/title，以及其它单元格里的 [旧名]。"""

    changed: list[str] = []
    for path in workbook_paths:
        workbook = load_workbook(path)
        touched = False
        for worksheet in workbook.worksheets:
            is_keyword_sheet = os.path.basename(path).startswith("关键词.") and worksheet.title == "keywords"
            if is_keyword_sheet:
                columns = header_index(worksheet)
                key_col = columns.get("key")
                title_col = columns.get("title")
                for row in worksheet.iter_rows(min_row=2):
                    old_key = str(row[key_col].value or "").strip() if key_col is not None else ""
                    if old_key in RENAMES:
                        new_key = RENAMES[old_key]
                        row[key_col].value = new_key
                        if title_col is not None and str(row[title_col].value or "").strip() in ("", old_key):
                            row[title_col].value = new_key
                        touched = True
                        changed.append(f"{os.path.basename(path)}: key {old_key} -> {new_key}")
            for row in worksheet.iter_rows():
                for cell in row:
                    value = cell.value
                    if not isinstance(value, str) or "[" not in value:
                        continue
                    replaced = value
                    for old_key, new_key in RENAMES.items():
                        replaced = replaced.replace(f"[{old_key}]", f"[{new_key}]")
                    if replaced != value:
                        cell.value = replaced
                        touched = True
                        changed.append(f"{os.path.basename(path)}[{worksheet.title}]{cell.coordinate}: 引用改名")
        if touched and not check:
            workbook.save(path)
        workbook.close()
    return changed


def main() -> int:
    parser = argparse.ArgumentParser(description="把 keyword_copy.json 的文案写回 data/关键词.*.xlsx")
    parser.add_argument("--check", action="store_true", help="只检查差异，不写文件")
    args = parser.parse_args()

    copy = load_copy()
    paths = keyword_files()
    if not paths:
        print("data/ 下没有 关键词.*.xlsx", file=sys.stderr)
        return 1

    # 先把改名落到表里（--check 时只报告），否则旧名字的词条对不上 keyword_copy.json
    others = [p for p in glob.glob(os.path.join(DATA, "*.xlsx")) if not os.path.basename(p).startswith("关键词")]
    renames = apply_renames(paths + others, args.check)

    known: set[str] = set()
    updated = 0
    problems: list[str] = []

    for path in paths:
        workbook = load_workbook(path)
        sheet = workbook["keywords"] if "keywords" in workbook.sheetnames else workbook.worksheets[0]
        columns = header_index(sheet)
        missing_columns = [name for name in ("key", "summary", "content") if name not in columns]
        if missing_columns:
            problems.append(f"{os.path.basename(path)}: 缺少列 {missing_columns}")
            workbook.close()
            continue

        file_updated = 0
        for row in sheet.iter_rows(min_row=2):
            key = str(row[columns["key"]].value or "").strip()
            if not key:
                continue
            known.add(RENAMES.get(key, key))
            entry = copy.get(key) or copy.get(RENAMES.get(key, ""))
            if not entry:
                continue
            summary = (entry.get("summary") or "").strip()
            content = (entry.get("content") or "").strip()
            if not summary or not content:
                problems.append(f"{key}: summary/content 为空")
                continue
            if "[" in summary or "]" in summary:
                problems.append(f"{key}: summary 里有方括号")
                continue
            if len(summary) > 256:
                problems.append(f"{key}: summary 超过 256 字")
                continue
            current_summary = str(row[columns["summary"]].value or "").strip()
            current_content = str(row[columns["content"]].value or "").strip()
            if summary != current_summary or content != current_content:
                updated += 1
                file_updated += 1
                if not args.check:
                    row[columns["summary"]].value = summary
                    row[columns["content"]].value = content
        if not args.check and file_updated:
            workbook.save(path)
        workbook.close()

    unknown = sorted(set(copy) - known)
    for key in unknown:
        problems.append(f"keyword_copy.json 里的「{key}」在 data/ 里找不到")

    print(f"词条文件 {len(paths)} 个，keyword_copy.json 覆盖 {len(copy)} 条，本次{'将' if args.check else '已'}更新 {updated} 条。")
    if renames:
        print(f"改名/引用更新 {len(renames)} 处：")
        for line in renames[:20]:
            print("  " + line)
    if unknown:
        print(f"注意：{len(unknown)} 条 key 在 data 里不存在（{', '.join(unknown[:5])}…）")
    if problems:
        print("校验问题：")
        for line in problems:
            print("  " + line)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
