# 龙与地下城 5R 角色卡

5R 的规则代码为 `dnd5r`。规则系统表负责注册和属性模板，后端返回五个独立步骤。前端的 `frontend/src/dnd5r/` 负责一级车卡、职业成长和兼职、资源和法术准备。修改表格后重启后端，修改规则或选项后重新构建前后端，API 会嵌入同一份职业和子职目录。

## 资料与核对

采用 [5etools 中文站](https://5e.kiwee.top/index.html) 的 XPHB 物种、背景、职业、子职、专长和法术数据。中文译名归该站汉化者与条目标注的译者所有，使用时请遵循原站授权。界面中的玩法提示是简述。数值和恢复条件另对照 2024 基础规则的[创建角色](https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character)、[职业](https://www.dndbeyond.com/sources/dnd/br-2024/character-classes)和[术语](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary)。

- `catalog.json` 保存一级选项。背景限制可加的三项属性，物种不再额外加属性。标准数组按职业推荐分配后仍能交换。
- `progression.json` 保存成长表。将参考数据的 12 个 class-*.json、spells-xphb.json、gendata-spell-source-lookup.json、optionalfeatures.json、feats.json 放在同一目录，从仓库根目录执行 `node tools/build-dnd5r.cjs <目录>`。职业特性引用的最后一段可能指定其他来源，导入时要排除。
- `books.json` 由 `node tools/build-dnd5r-books.cjs <目录>` 生成。在核心数据的同一目录补齐书目、背景、物种、奇械师、法术索引和对应书目的法术文件。来源见[中文站书目](https://5e.kiwee.top/books.html)。包括《艾伯伦：奇械锻炉》《被遗忘的国度：费伦英雄》等新版选项，也提供部分旧书兼容选项。由主持人决定本团开放的书目。扩展选择通过 `BookOptions` 按来源放在默认收起的 `CollapingHeader` 中。折叠保留选择。
- 在角色详情点“升级”，选择已有职业继续提升，或展开“新增兼职”。界面显示不满足的属性条件。按[2024 兼职规则](https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character#Multiclassing)检查新旧职业，兼职只获得指定训练。总等级上限 20，决定熟练加值和物种成长。生命骰按面数合并，按各职业等级计算职业能力与准备法术，共享施法法术位，契约位另计。
- `multiclass.ts` 以总等级减去各兼职等级得到初始职业等级。初始职业和子职仍用原字段，兼职使用 `featureChoices` 的 `5r:level:`、`5r:sub:` 键。无这些键的旧卡按单职业读取。兼职法术备注带职业前缀，长休时分职业调整。
- `growth.ts` 每次只升一级，职业达到 3 级时确定其子职。子职授予的法术与占用准备名额的法术分开保存。升至新等级会按新的体质调整值追溯生命变化。
- `combat.ts` 根据当前卡面生成资源上限。资源值表示剩余数量，死亡豁免、力竭等计数则记录已累计值。升级时保留已经消耗的数量。休息按每项规则恢复，额外消耗次数的可选恢复由玩家主动执行。
- 角色更新使用 `expectedUpdatedAt`。一次受伤、休息或资源转换通过同一次请求写入所有变化，旧页面遇到 409 时应重新读取角色。自定义计数器的上限和恢复方式保存在 `featureChoices` 中，键以 `pool:` 开头。

## 验证

1. 运行 `node tests/dnd5r.cjs`。验证一级组合、156 种有序双职业组合、132 条子职升级路径以及伤害、短长休、专长和施法案例。每条路径采用一组合法选择，不能覆盖所有组合。
2. 运行 `dotnet test tests/TRPGHelper.Tests`。确认三套规则都能导入，并且重复同步不增加记录。
3. 在 frontend 运行 `npm run build:h5` 和 `npm run build:mp-weixin`。运行 `node tests/h5/dnd5r.cjs` 时需能解析 playwright-core，并通过 CHROME_PATH 指定浏览器。默认使用模拟接口。仅在独立临时数据库上设置 DND5R_TEST_API 为本机 127.0.0.1 的 API 地址，测试会注册临时账号并保存角色。

## 使用边界

当前目录覆盖 13 个职业。扩展部分包含 58 个背景、42 个物种、84 条子职路线和部分专长、法术。扩展特性的名称与成长等级、直接授予的法术和部分计数器已接入。部分专长前置、可变物品方案、召唤物、变体和旧版特性的具体效果仍需对照原书处理。有条件的能力由玩家判断是否触发，伤害类型、抗性、掷骰修正、持续效果和目标合法性仍需桌上确认。临时或团内资源可以自行设置上限和恢复方式。
