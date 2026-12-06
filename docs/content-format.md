# 内容文件格式（data/*.xlsx）

内容以仓库根目录 `data/` 下的 xlsx 为准，后端启动时读进数据库（`ContentSynchronizer`）。
**文件名用中文，工作表名用英文**；跨表引用一律用 id。玩家数据（用户 / 角色卡 / 操作记录）不在这些文件里，只存在 SQLite。

通用规则：

- 第一行是表头，之后每行一条；**行顺序就是展示 / 抽取顺序**（加载时按 10、20、30… 生成排序值）。
- 空行会被忽略。
- `isEnabled` / `available` 列填 `是` / `否`（也接受 `true` / `false` / `1` / `0`，留空默认为「是」）。
- 关键词按分类拆成多个文件：`关键词.<分类>.xlsx`，分类可以带点（`关键词.法术.一环.xlsx` → `法术.一环`）。

## 规则系统.xlsx

### systems

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 规则系统 id（同时也是 code），小写，例如 `coc7`、`dnd5e`；被其他表用 `systemId` 引用 |
| `name` | 是 | 展示名，例如「龙与地下城 5版」 |
| `description` | 否 | 一句话介绍 |
| `nameTemplate` | 否 | 姓名生成模板，用 `{分组}` 引用 `姓名片段.xlsx > names` 的 `category`，例如 `{surname}{given}`、`{first}·{epithet}`；留空默认 `{surname}{given}` |
| `iconUrl` | 否 | 规则书图标，例如 `/static/rulebooks/dnd5e.png` |
| `accent` | 否 | 图标底色 / 卡片主色，例如 `#5a1b1b` |
| `available` | 否 | 是否已开放（`否` 时前端显示「即将开放」且不可选），留空默认「是」 |

### attributes

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `systemId` | 是 | 引用 `systems.id` |
| `key` | 是 | 属性键，例如 `STR` |
| `label` | 是 | 展示名，例如「力量」 |
| `formula` | 是 | 骰子表达式，例如 `3d6*5`、`4d6kh3`；加载时用骰子引擎校验，写错会启动失败并指出行号 |

## 姓名片段.xlsx（工作表 names）

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `systemId` | 是 | 引用 `systems.id` |
| `category` | 是 | 片段分组，例如 `surname` / `given` / `first` / `epithet`，和系统 `nameTemplate` 里的占位符对应 |
| `value` | 是 | 片段本身 |

## 职业.xlsx（工作表 classes）

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 职业 id（小写，例如 `ranger`），被 `职业等级.xlsx > classId` 引用 |
| `systemId` | 是 | 引用 `systems.id` |
| `name` | 是 | 职业名 |
| `description` | 否 | 职业卡描述（支持 `[关键词]`） |
| `hitDie` | 是 | 生命骰，例如 `d10` |
| `primaryAbility` | 是 | 主属性描述（支持 `[关键词]`） |
| `imageUrl` | 否 | 职业卡配图：`/static/classes/xxx.jpg` 或 `/uploads/xxx.png` |
| `features` | 否 | 职业卡上的特性列表，**一行一条**（Excel 单元格内 Alt+Enter 换行） |
| `accent` | 否 | 职业卡主色（没配图时用色块），例如 `#3f5a3a` |
| `savingThrows` | 否 | 豁免熟练，逗号分隔，例如 `力量,体质`；决定属性步骤的豁免加值 |
| `spellcastingAbility` | 否 | 1 级即可施法时的施法属性，例如 `魅力`；留空表示 1 级不施法（游侠 2 级才拿施法） |
| `skillChoiceCount` | 否 | 从职业技能名单里选几项（游侠 3，其它 2） |
| `skillOptions` | 否 | 可选的技能名单，逗号分隔 |
| `armorProficiencies` | 否 | 护甲熟练文案，例如「全部护甲,盾」 |
| `weaponProficiencies` | 否 | 武器熟练文案，例如「简易武器,军用武器」 |
| `cantripsKnown` | 否 | 1 级可学戏法数量；0 / 留空表示 1 级不施法（牧师 3、法师 3、术士 4…） |
| `spellsKnown` | 否 | 1 级已知法术数量（已知制职业）；法师填 6（法术书条数），准备制填 0 |
| `preparedStat` | 否 | 准备制职业的准备属性，例如 `感知` / `智力`；留空表示按已知制算 |

## 子职.xlsx（工作表 subclasses）

车卡流程「选择子职」这一步的卡片数据，按职业分组。

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 子职 id（小写，例如 `devotion`），同一职业内唯一 |
| `classId` | 是 | 所属职业 id，例如 `paladin`，会在 `职业.xlsx` 里校验 |
| `name` | 是 | 子职名，例如「奉献之誓」 |
| `description` | 否 | 一句话定位（支持 `[关键词]`） |
| `imageUrl` | 是 | 卡片配图，例如 `/static/subclasses/paladin-devotion.jpg`；没图会退化成色块，但正式内容要求配图 |
| `accent` | 否 | 没配图时的色块颜色 |
| `features` | 否 | 卡片上的特性列表，**一行一条**（Excel 单元格内 Alt+Enter 换行） |

配图提示词见 [image-prompts.md](image-prompts.md)。

## 随机职业.xlsx（工作表 occupations）

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `systemId` | 是 | 引用 `systems.id` |
| `value` | 是 | 职业名 |

## 背景.xlsx（工作表 backgrounds）

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `systemId` | 是 | 引用 `systems.id` |
| `value` | 是 | 背景名 |

职业生成器会把同一系统的 `随机职业.xlsx` 和 `背景.xlsx` 混在一起抽。

## 种族.xlsx（工作表 races）

车卡流程「选择种族」这一步的卡片数据。每个种族和它的特质都会在 `关键词.种族.xlsx` 里登记成词条（`key` = 种族名 / 特质名），卡片文字里用 `[方括号]` 引用后即可点击；生成与校验见 [race-content.md](race-content.md)。

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 种族 id，例如 `elf` |
| `systemId` | 是 | 引用 `systems.id` |
| `name` / `description` | 是 / 否 | 展示名与描述（描述支持 `[关键词]`） |
| `abilityBonus` | 是 | 属性加值，例如「[敏捷] +2」；方括号里的属性名要在词条库里登记 |
| `speed` | 否 | 速度（尺），留空按 30 |
| `traits` | 是 | 种族特质列表，**一行一条**（可为空，但列必须在）；按职业卡的写法写成「`[关键词]`：说明」，方括号里的特质名要在词条库里登记 |
| `abilityBonuses` | 是 | 决定属性用的结构化加值：`敏捷+2`、`力量+2，魅力+1`、`全部+1`（全六项）、`任选两项+1`（玩家自己挑）；列可以为空，但列必须在 |
| `skills` | 否 | 种族直接给的技能熟练，逗号分隔（精灵察觉、半兽人威吓） |
| `skillChoiceCount` | 否 | 种族允许自选的技能数量（半精灵 2） |
| `languages` | 否 | 种族母语，逗号分隔（人类「通用语」、精灵「通用语,精灵语」） |
| `languageChoiceCount` | 否 | 种族给的额外语言数量（人类 1、半精灵 1） |

## 亚种.xlsx（工作表 subraces）

车卡流程「选择亚种」这一步的卡片数据，按种族分组；没有亚种的种族（人类、半精灵、半兽人、提夫林）不写行，前端会自动允许跳过。

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 亚种 id（小写，例如 `high-elf`），全局唯一 |
| `systemId` | 是 | 引用 `systems.id` |
| `raceId` | 是 | 所属种族 id，例如 `elf`，会在 `种族.xlsx` 里校验 |
| `name` | 是 | 亚种名，例如「高等精灵」 |
| `description` | 否 | 一句话定位（支持 `[关键词]`） |
| `traits` | 否 | 亚种特质，**一行一条**，按「`[关键词]`：说明」写 |
| `abilityBonuses` | 是 | 亚种给的属性加值，写法同 `种族.xlsx`：`智力+1`、`力量+2`；没有加值时留空（列必须在） |

`abilityBonuses` 是给「决定属性」算来源用的：加载时会按规则系统的属性模板把中文属性名换成属性 key，认不出来会直接报「第几行、哪个名字不认识」。它和卡片上展示的 `abilityBonus` / `traits` 文案是两份数据：改文案不会改数值，改数值也不会改文案，两边要一起改。

## 阵营.xlsx（工作表 alignments）

车卡流程「决定背景」里第一个选择项的数据：九宫格阵营，**只需要图标 + 名字**，具体解释全部放在关键词里（`关键词.阵营.xlsx`，`key` = 阵营名）。

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 阵营 id（小写，例如 `lawful-good`），全局唯一 |
| `systemId` | 是 | 引用 `systems.id` |
| `name` | 是 | 阵营名，例如「守序善良」；同名的关键词词条决定点开后的解释 |
| `iconUrl` | 否 | 九宫格图标，例如 `/static/alignments/lawful-good.svg` |
| `accent` | 否 | 图标底色 / 格子顶边颜色，例如 `#B58A3C` |

行顺序按九宫格三行排列：守序善良 / 中立善良 / 混乱善良 → 守序中立 / 绝对中立 / 混乱中立 → 守序邪恶 / 中立邪恶 / 混乱邪恶。前端固定按 3×3 网格渲染。

## 技能.xlsx（工作表 skills）

18 项技能，供「选择技能」与卡面技能使用。

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 技能 code（小写，例如 `athletics`） |
| `systemId` | 是 | 引用 `systems.id` |
| `name` | 是 | 技能名，例如「运动」 |
| `ability` | 是 | 关联属性，「力量 / 敏捷 / 智力 / 感知 / 魅力」之一 |
| `description` | 否 | 一句话说明 |

## 语言.xlsx（工作表 languages）

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 语言 code（例如 `lang-std-1`） |
| `systemId` | 是 | 引用 `systems.id` |
| `name` | 是 | 语言名，例如「精灵语」 |
| `kind` | 是 | `标准语` / `异界语` |
| `description` | 否 | 说明 |

## 背景详情.xlsx（工作表 backgrounds）

「决定背景」里选的背景，和 `背景.xlsx` 的随机背景池是两份数据。

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 背景 code（例如 `soldier`） |
| `systemId` | 是 | 引用 `systems.id` |
| `name` | 是 | 背景名，例如「士兵」 |
| `description` | 否 | 一句话介绍，显示在背景卡片上 |
| `detail` | 否 | 详细介绍，点「详情」时显示；留空则只显示一句话介绍 |
| `skills` | 是 | 固定技能熟练，逗号分隔，例如「运动,威吓」 |
| `tools` | 否 | 工具熟练文案 |
| `languageCount` | 否 | 背景给的额外语言数量 |
| `equipment` | 否 | 背景起始装备（文案） |
| `featureName` / `featureText` | 否 | 背景特性名与说明 |

## 职业选项.xlsx（工作表 options）

1 级职业特性选项，按 `classId` 分组，`optionType` 决定前端归到哪一类。

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `systemId` | 是 | 引用 `systems.id` |
| `classId` | 是 | 职业 code，例如 `fighter` |
| `optionType` | 是 | `fightingStyle` / `favoredEnemy` / `naturalExplorer` |
| `name` | 是 | 选项名，例如「防御」「异怪」「森林」 |
| `description` | 否 | 选项说明 |

## 法术.xlsx（工作表 spells）

按 `classId` 分组，`level` = 0 是戏法、1 是 1 环（车卡目前只用到 0 / 1）。

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `systemId` | 是 | 引用 `systems.id` |
| `classId` | 是 | 职业 code，例如 `wizard`，必须在 `职业.xlsx` 里存在 |
| `name` | 是 | 法术名，同一职业内不能重复 |
| `level` | 是 | 0（戏法）到 9，车卡只展示 0 / 1 |
| `school` | 否 | 学派：防护 / 咒法 / 预言 / 惑控 / 塑能 / 幻术 / 死灵 / 变化 |
| `castingTime` | 否 | 施法时间，例如「1 个动作」「1 个附赠动作」「1 个反应」 |
| `range` | 否 | 距离，例如「自身」「触及」「60 尺」 |
| `components` | 否 | 成分，例如「语言, 姿势, 材料（一小块毛皮）」 |
| `duration` | 否 | 持续时间，例如「瞬间」「专注，至多 1 分钟」 |
| `description` | 否 | 规则讲解（支持 `[关键词]`，写清伤害骰 / 豁免 / 距离 / 升环） |
| `ritual` | 否 | 是 / 否，能否作为仪式施展 |
| `concentration` | 否 | 是 / 否，是否需要专注 |

内容在 `tools/spell_data/<classId>.json` 里维护，改完跑 `python tools/build_spells.py` 写回
（`--check` 只看差异）；它会顺带把 `职业.xlsx` 的戏法 / 已知列和 `车卡流程.xlsx` 的「选择法术」步骤补齐。

## 装备.xlsx

三个工作表：

- `armor`：`id`、`systemId`、`name`、`type`（轻甲 / 中甲 / 重甲 / 盾）、`baseAc`、`dexCap`（重甲填 0、中甲填 2、轻甲留空）、`strengthReq`、`stealthDisadvantage`、`description`
- `weapons`：`id`、`systemId`、`name`、`damage`（例如 `1d8`）、`damageType`、`ability`（力量 / 敏捷）、`ranged`、`properties`
- `kits`：每个职业 2～3 套起始装备，玩家在「起始装备」里挑一套。列：`kitId`（套装稳定 id）、`classId`、`systemId`、`name`（套装名）、`armorId`、`shield`、`weaponIds`（逗号分隔）、`defaultWeaponId`（默认主手）、`pack`。整套由 `tools/build_equipment_kits.py` 生成，改套装优先改脚本再重跑。

## 职业灵感.xlsx（工作表 inspirations）

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `systemId` | 否 | 引用 `systems.id`；留空表示通用 |
| `title` | 是 | 灵感标题 |
| `text` | 是 | 灵感正文（支持 `[关键词]`） |

## 车卡流程.xlsx（工作表 steps）

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `systemId` | 否 | 引用 `systems.id`；留空表示通用 |
| `kind` | 是 | 步骤类型：`class` / `subclass` / `race` / `subrace` / `background` / `attributes` / `skills` / `languages` / `features` / `equipment` / `description` / `name` / `summary`；`background` = 决定背景（阵营 → 背景 → 语言 → 描述角色，四段都在这一步），`attributes` = 决定属性，`skills` = 技能与 1 级职业特性，`spells` 保留但流程不再使用（法术已并进 `skills` 面板，1 级不施法的职业不显示），`equipment` = 起始装备；`features` / `languages` / `description` 仍保留兼容，但新流程不再单独使用（特性和技能合并、语言和描述并进决定背景） |
| `title` | 是 | 步骤标题（stepper 上显示） |
| `description` | 否 | 步骤说明 |
| `isEnabled` | 否 | 是否启用 |

**选规则书（DND / COC）是流程前置条件，不写在这里。**

## 职业等级.xlsx（工作表 levels）

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `classId` | 是 | 职业名（中文，例如 `游侠`）或职业 id（英文，例如 `ranger`）；两种都认，导出时统一写成中文职业名 |
| `level` | 是 | 1-20 |
| `title` | 是 | 特性名，例如「额外攻击」 |
| `description` | 是 | 特性说明（支持 `[关键词]`） |
| `isEnabled` | 否 | 是否启用 |

同一职业同一级可以有多行（例如 1 级同时有「战斗风格」和「回气」）。子职没有独立的表：在子职获得特性的等级（战士 3/7/10/15/18、游侠 3/7/11/15、武僧 3/6/11/17、德鲁伊 2/6/10/14、圣武士 3/7/15/20）写一行概述，正式的选子职步骤以后再加。

## 关键词.<分类>.xlsx（工作表 keywords）

文件按分类拆分，例如 `关键词.属性.xlsx`、`关键词.战斗.xlsx`、`关键词.法术.xlsx`、`关键词.种族.xlsx`、`关键词.阵营.xlsx`。分类编号与名称登记在 `关键词分类.xlsx`（当前：001 法术 / 002 职业 / 003 属性 / 004 规则 / 005 战斗 / 006 种族 / 007 阵营 / 008 背景）。

| 列 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 否 | 关键词 ID（8 位，前三位是分类编号）；留空时加载会按分类顺序自动补号，导出时写回 |
| `key` | 是 | 关键词本身（不含方括号，例如 `敏捷`），跨文件保持唯一（大小写不敏感） |
| `分类` | 否 | 分类名；留空时用文件名里的分类，例如 `关键词.战斗.xlsx` → `战斗` |
| `title` | 否 | 弹窗标题，留空用 `key` |
| `summary` | 是 | 简略描述：一句话结论，显示在弹窗标题下、词条列表与卡面提示；不写 `[方括号]`，最多 256 字 |
| `content` | 是 | 详细解释（支持再嵌 `[其它关键词]`，弹窗会一层层叠起来） |
| `imageUrl` | 否 | 弹窗配图 |
| `isEnabled` | 否 | 是否启用；没有启用的词条，前端会原样显示 `[关键词]` |

`summary` 和 `content` 分工：`summary` 回答「这是什么」，`content` 回答「具体怎么算」；`summary` 里不嵌关键词，避免弹窗后再套弹窗。

新增分类不需要改代码：新建 `关键词.<新分类>.xlsx`，表头保持一致即可。

## 加载流程

1. 启动时 `ContentPaths` 找到 `data/`（默认从内容根目录 / 程序目录向上找含 `规则系统.xlsx` 的目录；也可以用配置 `Content:DataPath` 指定）。
2. `ContentLoader` 读 xlsx 并校验：必填列、id 唯一、`systemId` / `classId` 引用存在、骰子公式可解析、等级在 1-20、关键词跨文件不重名。
3. `ContentSynchronizer` 把内容整份写进 SQLite：规则系统按 id upsert，其余内容表整份替换；玩家数据不动。
4. 导出时 `ContentExporter` 按分类重新生成关键词文件，其余文件用固定的中文文件名。
5. 任何一步出错都会在启动时报出「文件名 / 工作表 / 行号」，不会带着半份内容启动。
