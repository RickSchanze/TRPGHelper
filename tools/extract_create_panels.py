"""把 create.vue 的 8 个步骤面板抽成子组件（外观 / 行为保持不变）。

- 面板 markup 原样搬进子组件，父组件的 setup 绑定用 provide/inject 共享，
  子组件按「模板里用到的名字」解构出来，模板里一个变量名都不改。
- 样式统一抽到 src/styles/create-wizard.scss，挂到 .create-wizard 根类下（仅本页生效），
  子组件是它的后代，视觉效果与原来一致。
"""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CREATE = ROOT / "frontend/src/pages/create/create.vue"
STEPS_DIR = ROOT / "frontend/src/components/create/steps"
STYLE_FILE = ROOT / "frontend/src/styles/create-wizard.scss"

PANELS = [
    ("ClassStepPanel", "isClassStep", 138, 202),
    ("SubclassStepPanel", "isSubclassStep", 203, 265),
    ("RaceStepPanel", "isRaceStep", 266, 328),
    ("SubraceStepPanel", "isSubraceStep", 329, 370),
    ("BackgroundStepPanel", "isBackgroundStep", 371, 666),
    ("AttributesStepPanel", "isAttributesStep", 667, 810),
    ("SkillsStepPanel", "isSkillsStep", 811, 912),
    ("EquipmentStepPanel", "isEquipmentStep", 913, 984),
]

GLOBALS = {
    "true", "false", "null", "undefined", "in", "of", "if", "else", "return",
    "Math", "String", "Number", "Object", "Array", "JSON", "Boolean", "Date",
    "$event", "item", "index",
}

V_FOR = re.compile(r'v-for="\(?([A-Za-z_$][\w$]*)(?:\s*,\s*([A-Za-z_$][\w$]*))?\)?\s+in\s')


def top_level_bindings(script: str) -> list[str]:
    names: list[str] = []
    for match in re.finditer(r"^(?:const|let|var)\s+([A-Za-z_$][\w$]*)", script, re.M):
        names.append(match.group(1))
    for match in re.finditer(r"^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)", script, re.M):
        names.append(match.group(1))
    seen: set[str] = set()
    unique = []
    for name in names:
        if name not in seen:
            seen.add(name)
            unique.append(name)
    return unique


def strip_literals(expr: str) -> str:
    expr = re.sub(r"'[^']*'", "''", expr)
    expr = re.sub(r'"[^"]*"', '""', expr)
    expr = re.sub(r"`[^`]*`", "``", expr)
    return expr


def used_names(template: str) -> set[str]:
    chunks = re.findall(r"\{\{(.*?)\}\}", template, re.S)
    for attr, value in re.findall(r'([:@#][\w.:-]+|v-[\w.:-]+)="([^"]*)"', template):
        if not attr.startswith("v-for"):
            chunks.append(value)
    names: set[str] = set()
    for chunk in chunks:
        for token in re.findall(r"[A-Za-z_$][\w$]*", strip_literals(chunk)):
            names.add(token)
    for match in V_FOR.finditer(template):
        names.discard(match.group(1))
        if match.group(2):
            names.discard(match.group(2))
    return names


def main() -> int:
    raw = CREATE.read_text(encoding="utf-8")
    lines = raw.splitlines(keepends=True)

    start = next(i for i, line in enumerate(lines) if line.startswith("<script setup"))
    end = next(i for i, line in enumerate(lines) if line.startswith("</script>"))
    script = "".join(lines[start:end])
    bindings = top_level_bindings(script)
    binding_set = set(bindings)
    print(f"setup 顶层绑定 {len(bindings)} 个")

    STEPS_DIR.mkdir(parents=True, exist_ok=True)
    generated: list[tuple[str, int, int]] = []
    for component, condition, begin, finish in PANELS:
        block = "".join(lines[begin - 1:finish])
        attr = f'v-if="{condition}"' if condition == "isClassStep" else f'v-else-if="{condition}"'
        if attr not in block:
            print(f"✗ {component}: 找不到 {attr}")
            return 1
        body = block.replace(" " + attr, "", 1)

        names = sorted((used_names(body) - GLOBALS) & binding_set)
        unknown = sorted(used_names(body) - GLOBALS - binding_set)
        tags = sorted(set(re.findall(r"<([A-Z][A-Za-z0-9]*)", body)))
        if unknown:
            print(f"⚠ {component}: 模板里出现未绑定名字 {unknown}")

        imports = ["import { inject } from 'vue'"]
        for tag in tags:
            imports.append(f"import {tag} from '../../{tag}/{tag}.vue'")

        destructure = ",\n  ".join(names)
        content = (
            "<template>\n"
            + body.rstrip("\n")
            + "\n</template>\n\n<script setup lang=\"ts\">\n"
            + "\n".join(imports)
            + "\n\n// 状态与处理函数都来自 create.vue（provide/inject），这里只做展示\n"
            + "const wizard = inject<Record<string, any>>('createWizard')\n"
            + "if (!wizard) {\n  throw new Error('createWizard 上下文缺失')\n}\n\n"
            + "const {\n  "
            + destructure
            + "\n} = wizard\n</script>\n"
        )
        (STEPS_DIR / f"{component}.vue").write_text(content, encoding="utf-8")
        generated.append((component, begin, finish))
        print(f"✓ {component:22s} 绑定 {len(names):2d} 个，标签 {tags}")

    # ---- 改写 create.vue ----
    # 1) 样式抽到独立文件，挂在 .create-wizard 下
    style_start = raw.index("<style")
    style_body_start = raw.index(">", style_start) + 1
    style_end = raw.index("</style>")
    style_content = raw[style_body_start:style_end]
    style_content = style_content.replace("\n.wizard-page-docked {", "\n&.wizard-page-docked {")
    STYLE_FILE.parent.mkdir(parents=True, exist_ok=True)
    STYLE_FILE.write_text(
        "// 车卡向导的样式：挂在 .create-wizard 根类下，只对本页（含拆出去的步骤组件）生效。\n"
        ".create-wizard {\n"
        + style_content
        + "}\n",
        encoding="utf-8",
    )

    new_raw = raw[:style_start] + STYLE_IMPORT + raw[style_end + len("</style>"):]

    # 2) 面板换成组件（从后往前替换，行号不串）
    new_lines = new_raw.splitlines(keepends=True)
    for component, begin, finish in reversed(generated):
        indent = re.match(r"\s*", new_lines[begin - 1]).group(0)
        new_lines[begin - 1:finish] = [f"{indent}<{component} />\n"]
    new_raw = "".join(new_lines)

    # 3) 根节点加 create-wizard 类
    new_raw = new_raw.replace(
        '<view class="page wizard-page" :class="{ \'wizard-page-docked\': flowActive }">',
        '<view class="page wizard-page create-wizard" :class="{ \'wizard-page-docked\': flowActive }">',
        1,
    )

    # 4) 组件 import
    import_anchor = "import ClassDetailModal from '../../components/ClassDetailModal/ClassDetailModal.vue'"
    panel_imports = "\n".join(
        f"import {component} from '../../components/create/steps/{component}.vue'"
        for component, _, _ in generated
    )
    new_raw = new_raw.replace(import_anchor, import_anchor + "\n" + panel_imports, 1)

    # 5) provide 上下文（放在 script 末尾，保证绑定都已初始化）
    provide_block = (
        "\n// 步骤面板拆到 components/create/steps/，通过 provide 拿状态与处理函数\n"
        "provide('createWizard', {\n  "
        + ",\n  ".join(bindings)
        + "\n})\n"
    )
    new_raw = new_raw.replace("\n</script>", provide_block + "</script>", 1)
    new_raw = new_raw.replace(
        "import { computed, nextTick, ref, watch } from 'vue'",
        "import { computed, nextTick, provide, ref, watch } from 'vue'",
        1,
    )

    CREATE.write_text(new_raw, encoding="utf-8")
    print(f"✓ create.vue 改写完成，样式写入 {STYLE_FILE.relative_to(ROOT)}")
    return 0


STYLE_IMPORT = "\n<style lang=\"scss\">\n@import '../../styles/create-wizard.scss';\n</style>\n"

if __name__ == "__main__":
    raise SystemExit(main())
