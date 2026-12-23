# 龙与地下城 5R 角色卡

建卡和升级列表保留简述。职业详情列出各级特性、一级能力、起始装备和成长表，点击特性名称可单独查看规则。子职详情按等级展开能力，物种详情包括之后才解锁的特性，背景详情包括起始装备与专长效果。法表详情列出施法成分、触发条件、法术效果和适用的强化或升环规则。展示后续能力不会提前授予这些能力。

提升术士职业等级时，在「本级成长」下方的「升级替换 · 可选」里点选旧法术或戏法，换入列表会就地展开。选好后立即显示替换结果，无需先选新增法术。每次可各替换一道，新增名额另算。点「重新选择」可改选换入项，点「不替换」可取消该类替换。保存升级后生效。

角色卡法术区可切换「只看仪式法术」。通常需已准备，额外花费 10 分钟，不消耗法术位，不能升环。法师可阅读法术书以仪式施展书中未准备的仪式法术。仪式标签及书之魔契、仪式施法者的一环候选均取自 `guideData.json`。魔宠与人工生命仆从可在伙伴面板点「仪式完成」，其他法术沿用手动资源记录。

更新核心与扩展目录后，运行 `node tools/build-dnd5r-guide.cjs <目录>`，同步生成 `guideData.json`、`spellDescriptions.json` 和 `ruleDescriptions.json`。除职业、物种、背景、专长、可选特性和法术文件外，同一目录还需放入 `items-base.json`、`items.json`、`languages.json`、`skills.json`、`actions.json`、`senses.json`、`conditionsdiseases.json` 和 `variantrules.json`。规则正文沿用中文站译文，部分奇械师仿制方案依据[装备变体数据](https://github.com/5etools-mirror-3/5etools-src/blob/main/data/magicvariants.json)整理。

职业特性以「职业名/特性名」查找，子职和物种同理。旧扩展可能复用旧版能力，详情保留书中原有描述，角色获得等级以本项目的 5R 成长表为准。新增条目后运行 `node tests/dnd5r.cjs`，检查目录中的特性链接能否打开对应正文。

5R 的规则代码为 `dnd5r`。规则系统表负责注册和属性模板，后端返回七个步骤。无需选择血系的物种会跳过血系页。前端的 `frontend/src/dnd5r/` 负责一级车卡、职业成长和兼职、资源和法术准备。修改表格后重启后端，修改规则或选项后重新构建前后端，API 会嵌入同一份职业和子职目录。

## 车卡简介

职业、物种和背景的故事是可改写的扮演参考，不会写入角色经历或限定阵营。血系卡片先显示传说与生活环境，再单列游戏效果。点“详情”可查看身世提问。龙裔的吐息形状每次使用时决定，规则见 [2024 角色起源](https://www.dndbeyond.com/sources/dnd/br-2024/character-origins)。

维护时在 `guidance.ts` 更新职业和选项组提示，在 `originStories.ts`、`speciesGuide.ts` 和 `lineageGuide.ts` 更新背景、物种和血系。同名特性有不同效果时，用“物种名/特性名”区分。专长、工具和语言等用途见 `choiceGuide.ts`，戏法和一环法术的用途见 `spellUses.ts`。重新生成目录后运行 `node tests/dnd5r.cjs` 检查覆盖。补充核对了[锐眼](https://dnd2024.wikidot.com/feat%3Asharp-eye)、[无休狂宴](https://dnd2024.wikidot.com/feat%3Atireless-reveler)、[科拉瓦](https://dnd2024.wikidot.com/species%3Akhoravar)、[半血裔](https://dnd2024.wikidot.com/species%3Adhampir)等扩展条目。部分扩展能力仍需在桌上记录和结算。

## 职业与子职配图

`portraits.ts` 按中文名称索引 145 张图片。50 张沿用 5E 的职业和子职素材，奇械师及另外 94 个子职使用 `frontend/src/static/5r/` 下的独立剧照。编号固定，调整书目或选项顺序时保持原有对应关系。

新增配图使用 16∶9 横构图和真人电影剧照风格，先根据能力选择场景，再确定人物正在做什么、观察什么和当时的情绪。用自然光、实景道具与人物互动传达职业特点，避免反复使用仰拍半身像。导出宽 640 像素的 JPEG 后，在手机宽度检查动作、视线和关键道具。卡片与详情弹窗均应完整显示横图。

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

## 扩展规则与车卡交互

- 在职业详情预览技能、护甲训练和子职。切换职业暂存该职业的细节选择，切回时按当前背景与物种重新筛选。背景可以按技能或专长搜索。属性页可比较推荐的两项加值和三项均分。技能与特性页选择训练和法术，最后一步核对装备和战斗数值。
- `featRules.ts` 使用[中文站专长表](https://5e.kiwee.top/feats.html)的分组前置条件。组内同时满足，组间任一满足。战役默认随背景确定，也可手动指定。初始背景、额外起源专长、战斗风格和升级专长一起参与判断。龙纹扩展法表、始终准备、随意施展和休息后免费施展分别处理。专长条件由前端车卡和升级流程检查。
- `companions.ts` 对照[职业](https://5e.kiwee.top/classes.html)、[法术](https://5e.kiwee.top/spells.html)和[怪物图鉴](https://5e.kiwee.top/bestiary.html)。在“伙伴与召唤”选择形态和可用消耗。生命、形态与施法环阶记录在 `pet:` 资源中。重新召唤或更换专注时会一起写入资源变化。原本已有魔宠时，战斗魔宠面板记录替代形态的临时生命，结束后重新显示原魔宠。
- 龙兽伙伴的中文图鉴生命字段给出了使用施法环阶的公式。这里采用[威世智发布的龙兽守卫预览](https://media.wizards.com/2021/dnd/downloads/dnd_fizban_preview2.pdf#page=2)，生命上限为 5 加五倍游侠等级，护甲等级为 14 加熟练加值。
- `conditions.ts` 和 `triggers.ts` 区分可由卡面判定的状态与玩家确认的外部条件。先确认目标、距离、伤害来源和时机，再按“条件触发”中的按钮。魔法吸收和活力守御直接使用上方输入的伤害结算，请勿再按一次“受伤”。普通计数器可用于手动纠错。

## 验证

1. 运行 `node tests/dnd5r.cjs`。验证一级组合、156 种有序双职业组合、132 条子职升级路径以及伤害、短长休、专长和施法案例。每条路径采用一组合法选择，不能覆盖所有组合。
2. 运行 `dotnet test tests/TRPGHelper.Tests`。确认三套规则都能导入，并且重复同步不增加记录。
3. 在 frontend 运行 `npm run build:h5` 和 `npm run build:mp-weixin`。运行 `node tests/h5/dnd5r.cjs` 时需能解析 playwright-core，并通过 CHROME_PATH 指定浏览器。默认使用模拟接口。仅在独立临时数据库上设置 DND5R_TEST_API 为本机 127.0.0.1 的 API 地址，测试会注册临时账号并保存角色。

## 使用边界

当前目录覆盖 13 个职业。扩展部分包含 58 个背景、42 个物种、84 条子职路线和部分专长、法术。扩展特性的名称与成长等级、直接授予的法术和部分计数器已接入。本次导入 120 项扩展专长的结构化条件和授法数据。召唤物面板覆盖职业伙伴、炮台、魔宠及多种召唤法术。群体召唤、随意指定其他生物数据卡、部分变体、复选专长与旧版特性的完整效果仍需对照原书。战斗面板不跟踪地图、现实计时或其他角色的状态。有条件的能力由玩家判断是否触发，伤害类型、抗性、掷骰修正、持续效果和目标合法性仍需桌上确认。临时或团内资源可以自行设置上限和恢复方式。
