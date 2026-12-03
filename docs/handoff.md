# 交接文档（2026-11-29）

> 给下一次会话的入口文档：现状、怎么跑、待办和坑。内容以 `data/*.xlsx` 为准，
> 改完 xlsx 重启后端即同步；配图和工具都在仓库里。

## 一句话现状

车卡流程的职业内容齐了：**12 个 PHB 职业、40 个子职、654 条关键词、7 个新职业的 1-20 级详情页全部写完并关键词化**；
其中 474 条职业 / 规则 / 种族类词条已按 5E 不全书重审一遍：`content` 都是完整讲解（触发时机 / 数值 / 限制），
顺手修掉十几处名称与机制不符的旧文案（如「幻象真实」改成 10 级的「幻象自我」）。
车卡流程补了「选择法术」：**6 个 1 级就施法的职业共 183 条法术**（戏法 + 1 环），
已知制 / 准备制 / 法师法术书三种选法都按 5E 算好名额；**158 条法术名各有词条**（1 环内 84 + 新增 2-5 环 74），点名字弹窗看完整效果。
**14 个子职的附赠法术表**（圣武士 3 誓约 / 牧师 7 领域 / 邪术师 3 宗主 / 德鲁伊大地结社 8 地形）已经写进 features 并全部括号化。
**12 个职业的起始装备各 2 套（24 套）齐全**，`weapons` 表补到 17 种。
**角色卡不再有状态**（草稿 / 待用 / 使用中 / 留存 / 归档全部删掉，含接口与数据库列），卡上只有「删除」和「升级」；
**升级流程**复用升级页：显示新等级特性、到级选子职、4/8/12/16/19 属性提升，HP 按平均 + 体质、熟练加值按等级表重算。
**12 个职业和 40 个子职的配图全部出齐**（本地 Z-Image Turbo，电影剧照写实风，1200×674），
`data/*.xlsx` 里的 `imageUrl` 与文件名一一对应，52 张图都已就位。
本轮工作**已全部提交并推送**到 `origin/main`：`6771370`（关键词重审 + 配图 + 子职收口）→
`caed356`（1 级法术选择 + 法术名词条）→ `5b8b481`（法术译名校正 + PC 两列）→ `fc696bb`（起始装备补齐）。
下次从这里接着做，先看「待办」。

## 2026-12-02：样式作用域修复 + 升级流程调整

- **车卡样式失效（根因）**：`create-wizard.scss` 原来 import 在 `create.vue` 的 `<style>` 里，uni-app 会给页面样式套上 `data-v` 作用域；
  11-30 把步骤拆成 `components/create/steps/*.vue` 子组件后，子组件内部元素不再带页面的 `data-v`，
  所有面板样式都匹配不上（属性卡变纯文本、`.class-cover-wrap` 高度塌成 0 导致职业/子职图“消失”）。
  修复：把 `@import` 挪到 `App.vue` 的全局 `<style lang="scss">`（规则本来就全包在 `.create-wizard` 下，不污染其它页面）。
  同一次拆分还漏了几个 provide 解构，一并补回：`classes`、`skillRows`、`cantripRows`、`spellRows1`、`weaponOptions`、`skillRows/languageRows`。
- **升级不再重复选**：升级模式在 `visibleSteps` 里整步过滤掉 `class / race / subrace / background`；
  `subclass` 只在「原卡还没有子职，且这次升级正好到达该职业的子职等级」时出现（判断基于原卡，不基于草稿，
  否则选完子职步骤条会少一步、把当前步号挤错）；升级模式的 `canNext` 不再要求重选已有信息；
  保存时把这次新选的 `subclassName` 写回卡（以前选了不保存）。
- **升级保留原卡数据**：装备页展示原卡装备与当前 HP/AC/先攻/速度，技能页展示“原卡已有法术”（都只读）；
  `finishUpgrade` 从原卡 `sheet` 展开，装备 / 法术 / 技能 / 语言 / 熟练 / 特性原样保留；
  初始化时先 `ensureAttributeContext()` 加载种族/亚种，避免属性页先按“无加值”渲染而丢种族加值。
- **升级加限制（依 5E 不全书）**：升级横幅只留「升级模式 + Lv.N → Lv.N+1」，不再写说明文字；
  属性在升级时**只读**（去掉投掷、去掉输入框），只有职业表标了「属性值提升」的等级能加值：
  一项 +2 或两项各 +1、上限 20（战士 4/6/8/12/14/16/19、游荡者 4/8/10/12/16/19、其余 4/8/12/16/19，
  等级由 `/api/classes/{code}/levels` 的 features 判断）；技能和 1 级职业特性在升级时锁定，不能重选。
- **升级生命值**：在「决定属性」页加了「生命值提升」，生命骰按职业（战士/圣武士/游侠 d10、野蛮人 d12、
  其余按 `职业.xlsx` 的 `hitDie`）：可选**固定值**（骰面平均向上取整：d6→4、d8→5、d10→6、d12→7），
  也可以**投自己的生命骰**（调 `/api/generator/roll`，可反复投），骰值写进输入框后**还能手改**，
  或直接填 1–骰面数；加体质调整值（合计最少 +1）；属性提升抬高体质时按原等级回溯补 HP；
  保存时写回 `sheet.combat.hitPoints`。
- **详情页法术排版**：不再用「环阶标签 + 右对齐一串法术名」，改成按环阶分组
  （戏法 / 1 环 / 2 环…），同一环阶**一行放多个**、flex-wrap + gap 留空隙，左对齐，
  保留卡上原有顺序；法术名仍是词条，可点开看效果。
- **详情页动作卡**：战斗区之后按动作经济放卡，**只列名字**（全部词条化，点名字弹解释）：
  - 「动作」：攻击 / 施法 / 疾走 / 撤离 / 回避 / 协助 / 躲藏 / 预备 / 搜索 / 使用物件 / 推撞 / 擒抱；
  - 「移动」：行走 / 跳跃 / 攀爬 / 游泳 / 匍匐 / 起立（5E 的**跳跃属于移动**，不占动作或附赠动作，
    所以单独放这张卡；BG3 把它做成附赠动作，那是电子游戏房规）；
  - 「附赠动作」：双武器战斗（通用）、回气（战士 1）、吟游激励（吟游诗人 1）、武艺（武僧 1）、
    疾风连击（武僧 2）、灵巧动作（游荡者 2）、超魔法（术士 3），以及常见 1–2 环附赠动作法术
    （庇护术 / 治愈真言 / 神恩 / 猎人印记 / 脆弱诅咒 / 迷踪步），名字后面带小字来源；
  - 「反应」：借机攻击。
  新增词条用 `python tools/add_combat_actions.py` 写进 `data/关键词.战斗.xlsx`（动作 11 条 + 移动 6 条）
  并合并进 `tools/keyword_copy.json`；改完要重启后端同步内容（现在词条总数 671）。
  注意：**2014 与 2024 的 5E 里跳跃都是移动**；「跳跃术」2014 是动作、2024 才是附赠动作——要跟 2024 的
  法术施法时间，需要整体改法术数据。
- 验证：临时卡走完 法师 1→2（选子职、固定 +4 / 投 d6 / 手填 / 投完改成 3）、游侠 2→3（首次子职）、
  法师 2→3（已有子职）、法师 3→4（一项 +2 / 两项各 +1）、战士 5→6（战士 6 级有属性提升）、
  法师 5→6（无属性提升）、野蛮人 1→2（d12 → 固定 +7、范围 1–12）；
  数据与加值正确，测试卡已删；`npm run build:h5` / `npm run build:mp-weixin` 通过。

## 2026-12-03：术士译名校正（对照 5E 不全书）

内容里有自造/旧译名，统一改成 5E 不全书（2014《玩家手册》）的译名，不再自己翻：

| 旧文本 | 改为 |
| --- | --- |
| 灵力点 | 术法点 |
| 术法恢复 | 术法复苏 |
| 龙裔血脉 / 龙族血统（术士子职） | 龙族血脉 |
| 龙族韧性 | 龙族体魄 |
| 龙之威仪 | 真龙姿态 |
| 野魔法 | 狂野魔法 |
| 野魔法涌动 | 狂野魔法浪涌 |
| 混乱潮汐 | 混乱之潮 |
| 受控混沌（6 级特性） | 扭曲幸运 |
| 混乱控制（14 级特性） | 操控混沌 |
| 法术炸弹（18 级特性） | 法术轰击 |
| 超魔法「双发」 | 孪生法术 |

另外修了狂野魔法的等级错位：6 级是**扭曲幸运**（反应 +2 术法点，给他人掷骰 ±1d4）、
14 级是**操控混沌**（掷狂野魔法表两次取一）、18 级是**法术轰击**。

- 改到的表：`data/关键词.职业.xlsx`、`data/子职.xlsx`、`data/职业.xlsx`、`data/职业等级.xlsx`，
  以及 `tools/keyword_copy.json`；三个生成脚本（`build_class_keywords.py`、`build_class_levels.py`、
  `build_remaining_classes.py`）也同步改了，避免重新生成时退回旧译名。
- 校正脚本：`python tools/fix_sorcerer_terms.py --check` 只报告，`python tools/fix_sorcerer_terms.py` 写回；
  改完重启后端同步（词条总数仍是 671）。
- **坑 1**：不能全局把「龙族血统」改成「龙族血脉」——龙裔**种族**的「龙族血统」是另一个词（Draconic Ancestry），
  只改术士语境里的。
- **坑 2**：不要用 openpyxl 重写所有 xlsx；它会把富文本等拆掉，文件体积明显变小。这次只重写术士所在的四个表。
- **坑 3**：「狂野魔法」本身含「野魔法」，替换「野魔法→狂野魔法」要加负向后顾（`(?<!狂)`），
  否则会变成「狂狂野魔法」。
- 验证：`/api/generator/subclasses?systemCode=dnd5e&classId=sorcerer` 返回「龙族血脉 / 狂野魔法」；
  `/api/keywords` 里旧 key（灵力点、野魔法涌动等）已消失，新 key（术法点、狂野魔法浪涌、扭曲幸运…）都在。

## 2026-12-03：全职业 / 子职 / 法术 / 背景译名校正

把术士那一轮扩到全部内容，统一按 5E 不全书（2014《玩家手册》）标题里的译名，不再自己翻：

- 职业：**邪术师 → 魔契师**（Warlock；职业表、等级表、装备名、文案一起改）。
- 子职：学识学院 → 逸闻学院；奥术诡术师 → 诡术师；妖精宗主 → 至高妖精；邪魔宗主 → 邪魔；
  古神宗主 → 旧日支配者；附魔学派 → 惑控学派；狂战士 → 狂战士道途；图腾武士 → 图腾武者道途。
- 子职特性：无我 → 无我狂暴、恐吓 → 威慑之姿、报复 → 报偿、兽魂 → 图腾精魄、
  图腾精魂 → 兽之形、魂行者 → 精魄行者、图腾调和 → 图腾同调、切割话语 → 语出惊人、
  祝福治疗 → 神佑医者、至善治疗 → 极效治疗、知识之力 → 岁月知识、守护闪光 → 守御闪光、
  黎明之光 → 黎明曙光、强化闪光 → 精通闪光、自然门徒 → 自然侍僧、风暴门徒 → 风暴狂怒、
  风暴之怒 → 风暴降生、斗篷之影 → 幽影斗篷、强化分身 → 精通分身、战争指引 → 导引打击、
  高效猎人防御 → 高效猎人防术、快速手法 → 快手、攀爬者 → 梁上君子、极顶潜行 → 极效潜行、
  盗贼反射 → 窃盗本能、精通伪装 → 专业渗透、伪造身份 → 冒充者、死亡一击 → 致命一击、
  魔法伏击 → 诡术伏击、诡术师妙手 → 万能诡术、法术盗取 → 法术窃贼、
  妖精临世 → 妖精仪态、迷雾回避 → 雾遁、妖精防御 → 斗转星移、黑暗幸灾乐祸 → 幻影黑幕、
  邪魔韧性 → 黑暗强运、邪魔抗性 → 邪魔体魄、地狱之火 → 直坠噩梦、心灵领域 → 唤醒心灵、
  熵之护盾 → 熵光结界、心灵屏障 → 思维之盾、创造仆从 → 创造奴仆、
  玄秘大师 → 玄秘秘法、契约恩赐 → 魔契恩泽、魔能大师 → 魔能掌控、
  奥术守护 → 奥术守御、强化守护 → 投射守御、咒法学徒 → 咒法学者、次级咒唤 → 次级咒术、
  瞬发咒唤 → 王车易位、专注咒唤 → 咒法专注、持久咒唤 → 强韧召唤、预言预兆 → 预兆、
  专家预言 → 预言专家、第三只眼 → 天眼通、更大预兆 → 高等预兆、附魔学者 → 惑控学者、
  本能魅惑 → 直觉魅惑、分裂附魔 → 分裂惑控、附魔守护 → 编演记忆、塑形法术 → 法术塑形、
  强化塑能 → 强效塑能、超载塑能 → 超限导能、强化幻术 → 精通次级幻象、幻象自我 → 幻影化形、
  幻象现实 → 亦真亦幻、恐怖收割 → 惧怖收割、亡灵奴仆 → 不死奴仆、不死之躯 → 不死适应、
  变形石 → 变化师之石、变形精通 → 变形生物、大师变化 → 变化宗师。
- 法术：冰雨术 → 雪雨暴、定身类人 → 人类定身术、定身怪物 → 怪物定身术、火焰之墙 → 火墙术、
  灵魂守卫 → 灵体卫士、十字军斗篷 → 十字军披风、死亡守护 → 防死结界、卜卦术 → 卜筮术、
  防侦测 → 回避侦测、与死者交谈 → 死者交谈、奥法之眼 → 秘法眼、传说知识 → 通晓传奇、
  捕捉藤蔓 → 擒抱藤、修改记忆 → 篡改记忆、疾风术 → 造风术、粉碎术 → 粉碎音波、
  毁灭波 → 湮灭波、冰锥术 → 寒冰锥、召唤元素生物 → 咒唤元素、制造食水 → 造粮术、
  控水术 → 操控水体、幻景地形 → 幻景、定位生物 → 生物定位术、梦境术 → 托梦术、
  幻影伪装 → 假象术、幻影之力 → 魅影之力、千里眼 → 鹰眼术、发送信息 → 短讯术、
  念动力 → 心灵遥控、目盲/耳聋术 → 目盲术/耳聋术、圣化术 → 圣居、
  尼斯特魔法灵光 → 涅斯图魔法灵光、浮碟术 → 谭森浮碟术。
- 背景特性名：信仰的庇护 → 信仰庇护、罪犯人脉 → 罪犯接头人、平民的款待 → 好客乡民、
  众目所望 → 人见人爱、公会会员 → 公会成员、发现 → 研究发现、权势 → 特权地位、
  学者 → 研究员、城市秘密 → 城中秘密、船运人脉 → 船家路子。

冲突处理（内容库要求关键词 key 全局唯一）：

- 「邪魔」既是怪物类型又是魔契师宗主：怪物词条保留 `邪魔`，宗主词条 key 用 `邪魔宗主`、
  title 仍显示「邪魔」；正文引用改 `[邪魔宗主]`。
- 「幽影斗篷」武僧与诡术领域同名：武僧保留 `幽影斗篷`，诡术领域用 `引导神力：幽影斗篷`。

工具与验证：

- 新脚本 `python tools/fix_all_terms.py`（`--check` 只报告），改 `data/*.xlsx` 与
  `tools/keyword_copy.json`，并同步了 `build_*.py` 生成脚本；旧的 `tools/fix_spell_names.py`
  里的改名表是错的（把「疗伤术」改成「治疗重伤」之类），已删除。
- 改完重启后端同步；`/api/generator/classes` 显示「魔契师」，
  `/api/generator/subclasses`、`/api/keywords`、`/api/generator/backgrounds`、
  `/api/generator/spells` 都已是新名。
- 还没系统校对：种族/亚种名（「卓尔」与「黑暗精灵（卓尔）」都算官方）、装备名。
  下一步可以照同样方式拉 5E 不全书的种族/装备页做对照。

## 怎么跑

```powershell
# 后端（内容同步 + API）
dotnet run --project src/TRPGHelper.Api            # http://localhost:5080，/health、/scalar/v1

# H5 前端
cd frontend; npm install; npm run dev:h5           # http://localhost:5173

# 管理台
cd admin; npm install; npm run dev                 # http://localhost:5174
```

本地生图（ComfyUI，`D:\AI\ComfyUI`）：

```powershell
& 'D:\AI\ComfyUI\python_embeded\python.exe' -s 'D:\AI\ComfyUI\ComfyUI\main.py' --windows-standalone-build --port 8188
```

上次会话结束时服务都停了（5080/5173/5174/8188 都没在跑），下次从上面的命令重新拉起即可。

## 数据与管线

| 文件 | 内容 |
| --- | --- |
| `data/职业.xlsx` | 12 个职业：描述、生命骰、主要属性、豁免、熟练、技能选项、`imageUrl` |
| `data/子职.xlsx` | 40 个子职：描述、`imageUrl`、accent、`features`（按等级的带 `[关键词]` 文本） |
| `data/职业等级.xlsx` | 各职业 1-20 级成长（详情弹窗用），旧 5 职业 + 新 7 职业共 282 行 |
| `data/装备.xlsx` | 护甲 6 / 武器 17 / `kits` 24 套（12 个职业各 2 套） |
| `data/关键词*.xlsx` | 按分类拆文件：法术 / 职业 / 属性 / 规则 / 战斗 / 种族 / 阵营 / 背景 / 技能 / 怪物 / 地形，共 654 条 |
| `tools/keyword_copy.json` | 654 条关键词文案的手写准稿（`summary` + `content`，含全部法术名与施法术语），是词条文字的唯一来源 |
| `tools/spell_data/*.json` | 法术文案：`<职业>.json` 是 1 环内的戏法 + 1 环池，`expanded.json` 是 2-5 环（自带 `level`） |
| `tools/spell_lists.json` | 14 个子职的附赠法术表（圣誓 / 领域 / 扩展 / 结社），`apply_spell_lists.py` 写进子职 features |
| `frontend/src/static/classes/*.jpg` | 职业卡图，1200×674 |
| `frontend/src/static/subclasses/*.jpg` | 子职卡图，1200×674 |

启动后端时 `ContentLoader` 会把 `data/` 整份同步进 SQLite；所以**改完 xlsx 重启后端**才生效。
管理台改内容后要点「概览 → 导出内容到 data/」写回文件，否则下次启动会被 xlsx 覆盖。

改词条文案的正确姿势：改 `tools/keyword_copy.json` → `python tools/apply_keyword_copy.py`
（`--check` 先看差异）→ 重启后端。它也会处理词条改名（脚本里的 `RENAMES`）并同步其它表里的 `[旧名]` 引用。

## 配图风格与命名（已确定）

- 统一用本地 Z-Image Turbo 出「电影剧照」写实风（`generate_class_art.py --engine zimage --styles 电影剧照`），候选 seed 从 20261128 起
- 出图套路：`--count 8` 出候选 → 看 `.tmp/art/<class>-<tag>/_sheet.png` 挑一张 → `fit_class_art.py` 裁成 1200×674 写进 `frontend/src/static/`
- 职业图文件名故意带后缀，避免浏览器缓存（`ranger-forest.jpg` / `fighter-warrior.jpg` / `monk-warrior.jpg` / `druid-circle.jpg`）；
  其余职业直接用 `<classId>.jpg`（这些名字以前没被访问过，不会撞缓存）
- 圣武士三个子职用同一张底图做图生图（`--init/--denoise`），脸和甲保持同一角色
- **2026-11-29 已把 12 职业 + 40 子职全部出齐**（52 张），提示词都在 `ZIMAGE_PROMPTS` 里，键名 = 职业 id / `<职业id>-<子职id>`
- 几个当下的取向：法师系走「长袍 + 尖帽 + 符文」；牧师七领域靠场景区分（营帐治疗 / 书库 / 火把游行 / 森林 / 风暴崖 / 小巷幻影 / 战阵）；
  术士两系一火一彩；邪术师三系分别是地狱火 / 水下触手 / 妖精石阵；野蛮人两条道是狂战（双斧赤膊）与图腾（熊皮兜帽 + 图腾柱）
- 只有 `bard` 的乐器不太听话：Z-Image 不认识鲁特琴，出的是现代吉他形状，但整体可读，先用着

## 本次会话完成的事

1. **圣武士、游侠、战士、武僧、德鲁伊**：职业图和子职图（本地 Z-Image，电影剧照写实风），子职内容按 5E 不全书写入
2. **补齐 7 个职业的文字**：野蛮人 / 吟游诗人 / 牧师 / 游荡者 / 术士 / 邪术师 / 法师，含 27 个子职
3. **全面关键词化**：新职业和子职的 `description` / `features` 全部括成 `[关键词]`；连同子职名与等级表特性共新增约 190 条词条（ID 002001xx 段），总词条 **474**
4. **详情页**：7 个新职业的 1-20 级成长写入 `职业等级.xlsx`（155 行，含子职节点），并关键词化
5. **关键词全面重审**（2026-11-29）：474 条 `content` 全部重写成完整讲解——触发时机（被动/动作/附赠/反应/休息）、
   具体数值（距离、骰子、次数、豁免与恢复）、限制与例外；`summary` 统一成一句话结论。修掉的问题包括：
   - 名称与机制不符：`幻象真实` → `幻象自我`（10 级 Illusory Self，14 级才是 `幻象现实`）
   - 数值/机制错：荒野变形短休回满、狂暴 1 分钟且只长休恢复、黎明之光体质豁免、风暴之怒不在室内/地下、
     `斗篷之影` 持续到你下回合结束且消耗引导神力、破胆斥喝没有重复豁免、月华之光 40 尺高 …
   - 14 组「同一等级行两个特性共用一句 summary」的错位（切割话语/额外熟练、元素亲和/龙族韧性等）
   - 术语统一：吟游激励、灵力点、力竭（不再写诗人激励 / 术法点 / 疲劳）
6. **车卡流程按规则收口子职步骤**：只有 1 级就获得子职的职业（牧师 / 术士 / 邪术师）才在车卡时要求选子职；
   德鲁伊、法师（2 级）和其余 7 个职业（3 级）整个「选择子职」步骤都不再出现。
   H5 / App 步骤条右上角有「开发者模式」开关（`#ifndef MP-WEIXIN`，小程序构建里不存在），
   打开后子职步骤回到流程，方便看卡片与配图效果。
7. **工具**（都在 `tools/`，幂等，尽量带 `--check`）：
   - `keyword_copy.json` + `apply_keyword_copy.py`：词条文案准稿与写回工具（本轮新增）
   - `build_remaining_classes.py`：追加 7 职业 + 27 子职文字
   - `build_class_keywords.py`：把特性名括成关键词并按首现行自动生成词条
   - `build_class_levels.py`：生成 1-20 级成长 + 等级表用到的词条
   - `generate_class_art.py`：本地 ComfyUI 出图（`--engine zimage` 写实 / `--engine illustrious` 二次元，`--count` 多 seed，`--init/--denoise` 图生图）
   - `fit_class_art.py`：把候选图裁成 1200×674 jpg 并覆盖到 static
   - 更早的：`build_race_content.py`、`build_creation_keywords.py`、`build_background_detail.py`、`build_equipment_kits.py`

8. **配图全部出齐**（2026-11-29 第二轮）：野蛮人 3/3、吟游诗人 3/3、牧师 8/8、游荡者 4/4、术士 3/3、邪术师 4/4、法师 9/9，
   连同前 5 个职业共 **52 张**（12 职业 + 40 子职），全部 1200×674，`imageUrl` 与文件名一一对应、已核对无缺。
   提示词一次写进 `ZIMAGE_PROMPTS`（键名 = 职业 id / `<职业id>-<子职id>`），以后加职业照抄这套键名即可。

9. **1 级法术选择**：新增 `data/法术.xlsx`（183 条，6 个职业 × 戏法 + 1 环）与 /api/generator/spells 接口；
   法术直接并进「技能与特性」步骤（不单独占一步），1 级不施法的职业在那一块不出现。
   名额：吟游诗人 2 戏法 / 4 已知、术士 4 / 2、邪术师 2 / 2、牧师 3 戏法 / 感知+1 准备、德鲁伊 2 / 感知+1、
   法师 3 戏法 / 6 条法术书（另提示每长休可准备 智力+1 个）。卡面「法术」区按环阶列出。
   法术文案在 `tools/spell_data/<classId>.json`，改完跑 `python tools/build_spells.py`；译名已跨职业统一
   （颤栗之触 / 克敌先击 / 毒气喷涌 / 治愈真言 / 脚底抹油 / 迷幻手稿 / 巫术箭 / 雷鸣波 / 化兽为友 / 魅惑类人）。
   讲解里 577 处 `[关键词]`，为此补了 28 条术语词条（专注 / 升环 / 戏法 / 法术攻击 / 仪式 / 掩护 / 动作 /
   附赠动作 / 反应 / 免疫 / 隐形 / 失能 / 目盲 / 耳聋 / 中毒 / 昏迷 / 类人 / 妖精 / 元素 / 九种伤害类型…），
   总词条 **502**。批量括词用 `python tools/bracket_spells.py`，同形词误括用 `fix_spell_brackets.py` 修。
   另外 84 个去重后的法术名各自也是词条（`tools/build_spell_keywords.py`；已存在的 6 个手写词条不覆盖），
   点法术名弹窗显示「环阶｜学派｜施法时间｜距离｜成分｜持续时间 + 完整效果」，总词条 **580**（补完 2-5 环后是 **654**）；
   车卡面板和卡面都按 `[法术名]` 渲染，`KeywordText` 新增 `stop` 开关让点名字只弹窗、不误触选中。
10. **步骤说明不再显示**：前端各面板顶部那段长说明已删（`create.vue` 里 8 处 `currentStep.description`），
   `data/车卡流程.xlsx` 的 description 也清空；每一步只留一行短提示（例如「自选 2 项技能」「已选 1 / 2」）。

11. **法术译名校正 + PC 两列**（2026-11-29 收尾，`5b8b481`）：对照 5E 不全书的职业法术列表改了 15 处译名
   （抵抗术 / 疗伤术 / 致伤术 / 光导箭 / 虔诚护盾 / 云雾术 / 燃火术 / 荆棘之鞭 / 繁彩球 / 易容术 / 寻获魔宠 /
   浮碟术 / 净化饮食 / 侦测毒性和疾病 / 造水枯水术），跨职业同名法术合并，唯一法术名 86 → **84**、词条 **580**；
   映射与正文 / 词条引用同步由 `tools/fix_spell_names.py` 完成。法术池提示改成讲清「可选池、只能选 N 个」，
   分组标题带「选 N 个」。PC（≥900px）下卡库与车卡里的职业 / 子职 / 种族列表改成最多两列网格。

12. **起始装备补齐**（`fc696bb`）：`build_equipment_kits.py` 的 `KITS` 从 10 套扩到 **24 套**，野蛮人 / 吟游诗人 /
   牧师 / 游荡者 / 术士 / 邪术师 / 法师各 2 套，按 PHB 的起始装备选项配（巨斧狂战 / 刺剑诗人 / 战锤牧师 /
   短弓盗贼 / 轻弩术士 / 长棍邪术师 / 长棍法师 …）。`weapons` 表补了 8 种原来缺的武器：巨斧 / 手斧 / 钉头锤 /
   战锤 / 长棍 / 刺剑 / 短弓 / 轻弩；脚本现在会补齐 weapons 并校验「套装引用的 id 必须存在」。

13. **子职附赠法术表 + 2-5 环词条**（2026-11-29 第二轮）：
   - `tools/spell_data/expanded.json` 新增 **74 条 2-5 环法术**（自带 `level`，`build_spell_keywords.py` 会一起收），
     词条从 580 → **654**，法术类词条 114 → **188**
   - `tools/spell_lists.json` 记录 14 个子职的法术表：圣武士 3 誓约（3/5/9/13/17 级）、牧师 7 领域（1/3/5/7/9 级）、
     邪术师 3 宗主（扩展法术 1-5 环）、德鲁伊大地结社（8 地形 × 3/5/7/9 级），表已与 PHB 核对过
   - `tools/apply_spell_lists.py` 把它渲染成「圣誓法术：… / 3 级：[防护善恶]、[庇护术]」这样的段落写进
     `子职.xlsx` 的 features，法术名全部括号化（点开就是词条弹窗）；脚本幂等，重跑会替换旧段落
   - 14 个子职卡片现在能直接看到「这一级白拿哪两个法术」，共 194 处法术引用，引用完整性校验 0 缺失

14. **角色卡去掉状态 + 升级流程**（2026-11-29 第三轮）：
   - 删掉 `CardStatus` / `CardRules` / 状态流转接口 / 卡库状态筛选 / 「留存」统计，`CharacterCard` 只留 `Level`（1-20）；
     迁移 `20261129150648_RemoveCardStatusAddLevel` 丢掉 Status / RetainedAt，老卡统一按 1 级处理
   - 卡库与详情页只显示 `Lv.N`，详情页动作只剩「升级」「删除」；`CharacterStats` 改成 total / highestLevel / createdLast30Days
   - 升级**完全复用 `create.vue`**：详情页「升级」跳 `pages/create/create?upgrade=<卡 id>`，页面本身、步骤条、每个面板、
     底部「上一步 / 下一步」全都不变，只是：
     * `init()` 走 `initUpgrade()`：读原卡 → `buildDraftFromCard()` 把职业 / 子职 / 种族 / 亚种 / 背景 / 阵营 /
       六项属性（扣掉种族加值反推初始值）/ 技能 / 法术 / 描述填进草稿，然后照常加载流程
     * 顶部多一条「升级模式 Lv.N → Lv.N+1」横幅；英雄标题变成 LEVEL UP
     * 属性提升就在原「决定属性」页里改初始值（4/8/12/16/19 级），不需要另做一套
     * 装备页只做展示并提示「升级不改装备」，卡上装备原样保留
     * 最后一步按钮变成「保存升级」→ `finishUpgrade()`：`PUT /api/characters/{id}`，等级 +1，
       HP + 骰面平均 + 体质（体质提升按规则回溯），熟练加值按等级表，技能 / 豁免 / 先攻 / 被动察觉 / AC 重算，
       法术保留原卡全部再把新选的补进来
     * 升级模式**不写本地草稿**（`persistDraft()` 直接返回），不会冲掉「车新卡」的草稿
   - 玩家视角：点卡 → 升级 → 就是车卡界面，数据已填好，一路下一步到「保存升级」
   - **已知简化**：装备不能改（保留原卡）、法术池只有 1 环（2 环以上没数据）、HP 固定取平均

15. **create.vue 页面模块化**（2026-11-29 深夜）：
   - 8 个步骤面板全部抽到 `frontend/src/components/create/steps/`（Class / Subclass / Race / Subrace /
     Background / Attributes / Skills / Equipment），面板 markup 与原来逐字一致，父模板用
     `v-if / v-else-if` 链渲染，最后保留未知类型的占位面板
   - 状态与处理函数仍留在 `create.vue`，通过 `provide('createWizard', {...})` 注入；子组件
     `inject` 之后按模板里用到的名字解构，**模板里的变量名一个没改**，所以行为与原来完全一致
   - 样式抽到 `frontend/src/styles/create-wizard.scss`（2567 行），统一挂在 `.create-wizard` 根类下，
     `create.vue` 只 `@import` 一次；子组件是它的后代，视觉不变且不会污染其它页面
   - `create.vue` 从 6531 行降到 3405 行；`tools/extract_create_panels.py` 是这次抽面板用的生成脚本（可重复跑）
   - 升级模式（`?upgrade=<卡 id>`）照样走这套面板，不需要额外的界面

## 待办

本轮改动已全部提交并推送（`6771370` / `caed356` / `5b8b481` / `fc696bb` 以及补词条这一次），`git status` 干净。
`dotnet test tests/TRPGHelper.Tests` 已跑过：31/31 通过（删掉卡状态测试后从 46 降到 31）；
`npm run build:h5` 与 `npm run build:mp-weixin` 都能过。
下面按优先级列还没做的：

### 优先级 1：6-9 环法术词条

现在词条覆盖到 5 环（法术类 188 条：戏法 + 1-5 环），6-9 环还是空白。若要补，照
`tools/spell_data/expanded.json` 的格式加（自带 `level`，`build_spell_keywords.py` 会一起收），
再跑 `python tools/build_spell_keywords.py`。另外「状态词」（中毒、力竭、隐形之外还缺）与常见怪物词条也还能补。

### 优先级 2：升级时的法术池只有 1 环

升级向导的「法术」步骤现在只能从该职业的 1 环池里补选（`法术.xlsx` 只有 183 条 1 环内法术），
2 环以上既没有可选数据也没有按职业分的法术表，所以界面上只能给提示。
另外游侠 / 圣武士在 `职业.xlsx` 里的 `spellcastingAbility` 是空的（那列只填了 1 级就能施法的职业），
所以这两个职业升级时连「法术」步骤都不会出现——他们 2 级起其实就会施法。
补法：给 `法术.xlsx` 加 2-9 环行（`tools/spell_data/expanded.json` 里已有 74 条 2-5 环文案可用），
把「哪些法术属于哪个职业」补进数据，再把游侠 / 圣武士的施法属性填上。

### 优先级 3：升级页的两个已知简化

- HP 用「骰面平均 + 体质」固定算，没有「掷骰」选项（想加就让玩家选平均或掷骰）
- AC 只按敏捷变化调整，重甲（链甲 / 板甲）不调整；没有处理专长、职业特性带来的额外加值

### 优先级 4：润色 `content` 的「教学感」

这轮 `content` 已经补齐数值与限制，但风格偏「规则摘要」。如果想让第一次玩 DND 的人更容易懂，
可以给高频词（优势、豁免、偷袭、法术位）加一句具体情景例子，仍写在 `keyword_copy.json` 里。

### 优先级 5（可选）

- `ClassDetailModal.vue` 底部还写着「子职（武术范型…）暂未接入」；等级表里已经写了子职节点，可以考虑改成真正的子职入口
- 法系职业（牧师 7 领域、法师 8 学派）目前只有文字和色块，出图时建议统一风格

## 约定与坑

- **步骤面板在 `components/create/steps/`**：面板不改状态，只展示；要拿数据就从
  `inject('createWizard')` 里解构（`create.vue` 末尾 provide 了全部顶层绑定）。新增 / 修改面板时
  别在子组件里再存一份状态，否则和父组件不同步。
- **样式在 `src/styles/create-wizard.scss`**：全部规则挂在 `.create-wizard` 下，只对这个页面生效；
  新加类名记得也放进去（别再往 create.vue 里写 `<style>`）。
- **关键词全局唯一**：key 和 id 都不能重复（跨分类文件也算）。重复会让后端启动直接抛 `ContentException`，启动失败。自动生成词条前先读所有 `data/关键词*.xlsx` 的 key。
- **角色卡没有状态**：进度只有 `CharacterCard.Level`（1-20）。升级走 `PUT /api/characters/{id}` 带 `level`，
  服务端在日志里记 `CardAction.LeveledUp`；`CardStatus` / `CardRules` 已经删掉，别再把状态加回来。
- **SUBCLASS_LEVEL 有两份**：`create.vue` 与 `upgrade.vue` 顶部各一份（牧师/术士/邪术师 1 级、德鲁伊/法师 2 级、其余 3 级），
  改职业规则时两处一起改。
- **升级页的 HP / 熟练**：HP 按骰面平均 + 体质（体质提升会回溯补），熟练 = `2 + floor((等级-1)/4)`；
  技能值靠 `skills[].note`（形如「力量熟练」）反推属性，注意别把 note 格式改掉。
- **子职等级**：写在前端 `create.vue` 的 `SUBCLASS_LEVEL`（牧师/术士/邪术师 1 级、德鲁伊/法师 2 级、其余 3 级）。
  加新职业时要在这里补一行，否则默认按 3 级处理。开发者模式开关用 `#ifndef MP-WEIXIN` 包住，别让小程序带上。
- **关键词 summary 不能有方括号**（加载器校验），content 可以有。
- **法术词条有两条来源**：1 环内走 `tools/spell_data/<职业>.json`（`build_spells.py` 生成 `data/法术.xlsx`），
  2 环以上只进 `tools/spell_data/expanded.json`（不写 `法术.xlsx`，因为车卡只选 1 级的法术）。
  两边改完都跑 `python tools/build_spell_keywords.py` 生成 / 刷新词条。
- **子职法术表别手改 xlsx**：改 `tools/spell_lists.json` → `python tools/apply_spell_lists.py`。
  脚本按「`<标签>：` 开头的段落」整体替换，所以重跑不会堆叠；要改渲染格式就改脚本，别改 xlsx 里的成品。
- **改装备同理**：`tools/build_equipment_kits.py` 里 `KITS` 与 `WEAPONS` 是准稿，重跑会重写 `kits` 并补齐 `weapons`；
  直接在管理台改装备不会被保留。
- **图片换名防缓存**：浏览器按 URL 缓存静态图，覆盖同名文件后页面可能一直显示旧图；换新文件名 + 改 `imageUrl` 最稳（游侠、战士、武僧、德鲁伊的职业图都是这么处理的）。
- **生成图尺寸**：sd 出图 1344×768，用 `fit_class_art.py` 居中裁成 1200×674 jpg 再放 static。
- **不要手写关键词 ID 续号**：`openpyxl` 遍历时用 `.value` 取单元格值，别 `str(cell)`（会把 `<Cell ...>` 当 id）。
- **等级行去重**用 `(classId, level, title)` 三元组比较，别拿带 description 的四元组和三元组比。
- **测试与后端冲突**：后端跑着时 `dotnet test` 会因 dll 被锁失败；先停后端，或用 `dotnet test --no-build`（数据改动不需要重新编译）。
- **出图时别跑吃 GPU 的游戏**：2026-11-29 边玩高负载游戏边生成，ComfyUI 中途直接退出（后续请求 `WinError 10061` 连接被拒），
  这一轮图腾武士 8 张一张没写出来。生成前先确认 8188 活着、显存空着，跑完再回游戏。
- **工具和临时产物**：一次性脚本放 `tools/`，不要放 `.tmp/`（`.tmp/` 只放候选图和临时导出，已 gitignore）。
- **职业卡/子职卡图** 1200×674，`imageUrl` 用 `/static/...` 路径。

## 快速验证

```powershell
# 职业 / 子职数量
Invoke-RestMethod http://localhost:5080/api/generator/classes?systemCode=dnd5e | Select-Object -ExpandProperty Count   # 12
(Invoke-RestMethod 'http://localhost:5080/api/generator/subclasses?systemCode=dnd5e&classId=wizard').Count              # 8

# 等级详情
(Invoke-RestMethod 'http://localhost:5080/api/classes/barbarian/levels').features | Measure-Object                     # 22 条

# 词条总数 / 每个职业的起始装备套数
(Invoke-RestMethod http://localhost:5080/api/keywords).Count                                                            # 654
foreach ($c in 'barbarian','bard','cleric','rogue','sorcerer','warlock','wizard') {
  "$c " + (Invoke-RestMethod "http://localhost:5080/api/generator/equipment?systemCode=dnd5e&classId=$c").kits.Count      # 各 2
}

# 卡库（要登录态）
$h = @{ Authorization = "Bearer $((Invoke-RestMethod -Method Post -Uri http://localhost:5080/api/auth/dev-login -ContentType 'application/json' -Body '{}').token)" }
Invoke-RestMethod http://localhost:5080/api/characters/stats -Headers $h                                                # total / highestLevel / createdLast30Days
(Invoke-RestMethod http://localhost:5080/api/characters -Headers $h).items | Select-Object name, level                   # 每张卡的等级

# 子职卡上的法术表（features 里应有「圣誓法术：」这类段落）
(Invoke-RestMethod 'http://localhost:5080/api/generator/subclasses?systemCode=dnd5e&classId=paladin' |
  Where-Object { $_.code -eq 'devotion' }).features

# 测试（先停后端，或 --no-build）
dotnet test tests/TRPGHelper.Tests --no-build
```

