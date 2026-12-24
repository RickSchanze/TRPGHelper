# 车卡与检定的规则校对记录

本次复查覆盖仓库已收录的规则。整表检查验证条目完整性、同名数据一致性、特性链接和成长路径。人工校对集中在会改变玩家选择、掷骰结果或资源消耗的条目。未逐句核验全部出版物。遇到团规、变体或资料冲突时，请按本团选用的版本裁定。

## D&D 5E

- 角色升级按 [2014 职业规则](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes)处理。武僧从 14 级起熟练所有豁免，游荡者从 15 级起熟练感知豁免。已有同项熟练时不重复加值。可靠才能从游荡者 11 级起对熟练技能生效。
- [2014 战斗规则](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/combat)中，重击增加伤害骰，固定调整值只加一次。巨武器战斗重掷武器骰中的 1 和 2，每颗只重掷一次。玩家判断是否满足偷袭条件。
- 5E 法术表有 1,198 条职业记录，涉及 508 个法术名。不同职业的同名法术可以有不同的授予来源。补正文时保留每条职业记录的来源。关键词表保留原有人工条目，新生成的条目以「5E · 」开头。
- 车卡和施法页通过书目、法术名、环阶三项匹配已有的扩展译文。匹配范围包括《珊娜萨的万事指南》《塔莎的万事坩埚》、《费资本的巨龙宝库》及部分冒险资料。仅复用版本一致的旧书条目。核心法术、可选职业法表以及同名的 2024 重印法术不能据此替换。
- 例子见[珊娜萨勘误](https://www.dndbeyond.com/sources/dnd/sae/xanathars-guide-to-everything)、[剑湾勘误](https://media.wizards.com/2021/dnd/downloads/SCAG-Errata.pdf#page=2)与[元素邪恶玩家指南](https://media.wizards.com/2016/downloads/DND/EE-Players-Companion.pdf#page=22)。治愈之魂有总次数上限，按施法属性调整值加一计算，至少两次。轰雷剑需目标自愿移动至少 5 尺才触发移动伤害。冰刃命中与否都要另行处理爆炸豁免。
- 扩展法术的特殊结算包括[灾厄之刃](https://dnd5e.wikidot.com/spell:blade-of-disaster)的自然 18–20 重击与 12d12 伤害、[负能量洪流](https://dnd5e.wikidot.com/spell:negative-energy-flood)对亡灵的临时生命值，以及[浓酸球](https://dnd5e.wikidot.com/spell:vitriolic-sphere)仅增加首次伤害的升环规则。延迟伤害、召唤物行动、法术位及材料消耗由玩家记录。

## D&D 5R

- 基础职业按 [2024 职业规则](https://www.dndbeyond.com/sources/dnd/br-2024/character-classes)处理。可靠才能从游荡者 7 级起生效。职业等级与角色总等级分开处理，兼职不会提前解锁高阶特性。狂暴时可选择原初学识适用的技能改用力量检定。
- 旧扩展子职按本项目的 5R 成长表适配，资料卡显示来源书。若团内采用原版获得等级，请按原书裁定。人物卡会展示已选择的子职、专长属性与附加选项，缺失的历史选择不自动猜测。
- 伤害、重击与优势抵消参照 [2024 规则术语](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary)。法术逐击结算参照 [2024 法术说明](https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions)和对应扩展条目。通用法术攻击用于未建立专用公式的情况。
- 装备、升阶与扩展目录的具体操作见 [5R 角色卡](dnd5r.md)。

## COC7

- 按 [Chaosium 衍生属性](https://cthulhuwiki.chaosium.com/investigators/step-two-secondary-attributes.html)计算伤害加值、体格等数值。购点预算、初始技能上限及背景填写要求是本项目的默认设置。旧版七项传教士卡仍可读取，新卡要求本职技能包含急救。
- [战斗简表](https://cthulhuwiki.chaosium.com/rules/combat.html)中的枪械和近战武器属于快速入门示例。近战同级成功时，闪避方胜过主动攻击，主动攻击胜过反击。反击成功仅结算普通伤害。射击距离按英尺计，每次结算一发。守秘人决定实际武器规格、难度、掩体、故障及其他修正。
- 成长阶段按[快速入门规则](https://www.chaosium.com/content/FreePDFs/CoC/CHA23131%20Call%20of%20Cthulhu%207th%20Edition%20Quick-Start%20Rules.pdf#page=11)区分标记与结算。玩家确认适用的技能，再由服务端结算并记录骰值。信用评级和克苏鲁神话不参与普通技能成长。

## 本地复查

在仓库根目录执行以下命令。Python 脚本需要 openpyxl，前端测试需要安装 frontend 依赖。

```sh
python -X utf8 tools/proofread_classic.py
python -X utf8 tools/build_spells.py --check
node tests/dnd5r.cjs
dotnet test TRPGHelper.slnx
```

修改法术来源后先检查差异。确认要更新两份 5E 工作簿时才给 `tools/proofread_classic.py` 加 `--write`。5R 资料生成器会调用 `tools/proofread-dnd5r.cjs`，直接执行它也会改写本地两份说明文件。网页端流程测试会创建临时用户与角色，使用独立测试数据库运行。
