# 跑团手记（TRPGHelper）

从首页选择本次跑团的身份。

- **前世记忆** 供玩家创建、管理和升级角色。访客可以先车卡，完成时登录或注册，回到最后一步确认保存。草稿按账号保存在本机，提交后的角色卡存入服务器。
- **守秘人的秘密屋** 在桌面网页打开 [PC 剧情编辑器](docs/keeper.md)，支持模组、剧情分支、NPC 与怪物卡、音乐、战斗和多团存档。登录后同步到服务器，访客仅保存在当前浏览器。手机版和小程序继续使用简易主持工具，旧记录保存在原设备，可在 PC 端同源浏览器中复制到工作台。

仓库：<https://github.com/RickSchanze/TRPGHelper>

- 后端：.NET 10（ASP.NET Core Minimal API + EF Core + SQLite）
- 前端：uni-app（Vue 3 + TypeScript + Vite），一套代码编译到微信小程序和 H5
- 管理台：Vue 3 + Vite + Element Plus（`admin/`），维护规则系统、属性模板与生成器素材
- 素材已经**全部可配置**：姓名片段、职业、背景、职业卡、种族、灵感都存在 SQLite 里，由管理台维护。
- 最近一次会话的进度、待办与踩坑记录见 [docs/handoff.md](docs/handoff.md)。

## 目录结构

```
TRPGHelper/
├─ src/
│  ├─ TRPGHelper.Api/             # Web API 入口（端点、DTO、鉴权、Swagger/Scalar）
│  ├─ TRPGHelper.Domain/          # 实体、骰子引擎、卡规则、属性生成
│  └─ TRPGHelper.Infrastructure/  # EF Core DbContext、迁移、JWT、账号密码认证
├─ tests/TRPGHelper.Tests/        # 骰子 / 状态流转 / 属性生成 / 素材库的单元测试
├─ frontend/                      # uni-app 前端（微信小程序 + H5）
├─ admin/                         # 后台管理台（Vue 3 + Element Plus）
├─ keeper/                        # 守秘人 PC 工作台（Vue 3 + Vue Flow + TipTap）
├─ docs/
└─ TRPGHelper.slnx
```

## 快速开始

使用 `global.json` 指定的 .NET 10 SDK，并在仓库根目录运行 `dotnet tool restore`。三个前端均可用 Node.js 24 和 npm 构建。管理台的 Vite 8 要求 Node.js 20.19 及以上的 20.x 版本，或 22.12 及以上版本。

### 1. 后端

```powershell
dotnet run --project src/TRPGHelper.Api
```

- 监听 `http://localhost:5080`
- 启动时自动建库（SQLite，位于 `src/TRPGHelper.Api/App_Data/trpghelper.db`），并从 `data/*.xlsx` 同步内容（规则系统、素材、车卡流程、关键词、职业等级成长）
- API 文档（仅 Development）：<http://localhost:5080/scalar/v1>
- 健康检查：<http://localhost:5080/health>

### 2. 前端

```powershell
cd frontend
npm ci
npm run dev:mp-weixin   # 开发产物在 frontend/dist/dev/mp-weixin，用微信开发者工具导入
npm run build:mp-weixin # 正式产物在 frontend/dist/build/mp-weixin
npm run dev:h5          # 浏览器预览 http://localhost:5173
```

微信开发者工具里请勾选「不校验合法域名」（本地调试 http://localhost:5080 需要）。

H5 在桌面浏览器下也有适配：宽度 ≥ 900px 时使用居中版心（最大 1100px）、固定顶栏、卡片网格和鼠标悬停反馈，隐藏小程序式的导航条与底部 tabBar。

已经启动的地址：

- 后端：<http://localhost:5080>（健康检查 /health，文档 /scalar/v1）
- 前端 H5：<http://localhost:5173>
- 管理台：<http://localhost:5174>

开发 PC 工作台时，另开终端在仓库根目录执行 `npm --prefix keeper ci` 和 `npm --prefix keeper run dev`。从 <http://localhost:5173/keeper/> 访问，H5 开发服务代理到 5175 端口，与玩家端共享账号和存储来源。

### 3. 管理台（内容配置）

```powershell
cd admin
npm ci
npm run dev        # http://localhost:5174，/api 代理到 5080
npm run build      # 产物在 admin/dist
```

管理台功能（素材库、规则系统页面暂时从菜单隐藏，代码保留）

| 页面 | 能改什么 |
| --- | --- |
| 概览 | 系统 / 素材 / 用户 / 卡数量；右上角「导出内容到 data/」把数据库里的内容写回 xlsx |
| 角色卡管理 | 按玩家账号或角色名搜索服务器上的角色卡，查看原始卡面和最近 100 条操作记录。D&D 5E、5R 可调整已有职业选择、专长、技能和法术，其他系统只读 |
| 车卡流程 | 配置车卡流程有几步、先后顺序、每步的标题与说明；**「选择职业」这一步点「编辑职业」可以逐张改职业的描述和配图**，点「成长」维护该职业 1-20 级获得什么；右侧实时预览前端职业卡；右侧抽屉可以预览前端 stepper（选规则书不算步骤） |
| 关键词 | 维护 `[方括号]` 词条：关键词、标题、解释正文（可再嵌关键词）、配图（可上传）；弹窗预览与「未定义引用」提示 |
| 规则系统（暂隐藏） | 属性模板（key + 名称 + 骰子公式）；姓名模板（`{surname}{given}`、`{first}·{epithet}`） |
| 素材库（暂隐藏） | 姓名片段、职业、背景、职业卡、种族、灵感的增删改查 |

职业卡配图可以填地址（`/static/classes/ranger.jpg`、`https://...`），也可以直接在管理台上传（存到 `App_Data/uploads/`，通过 `/uploads/...` 提供）。

职业卡支持**关键词标记**：描述 / 特性 / 主属性 / 生命骰里用 `[方括号]` 包起来的部分，前端渲染成「斜体 + 粗体 + 下划线」。有词条的关键词可以点击，弹出解释（解释正文里还能继续嵌关键词，弹窗是栈式，有「关闭」和「关闭全部」）；没有词条的关键词原样显示 `[关键词]`。词条在管理台「关键词」页签维护，接口是 `GET /api/keywords`。

**给单张术士卡换超魔**

登录 `/admin/#/characters`，搜索账号或角色名，核对玩家和规则版本，点「查看详情」→「职业与专长」。在对应等级的「超魔法」里把「孪生法术」（成双）换成「远程法术」（远距），点「保存修改」并确认。让玩家重新打开卡片。保存会记录管理员 ID 和修改前后的内容，玩家也能看到。若提示卡片已更新，重新打开后再改。

超魔选项数量保持不变，不能重复。其他选择按原格式填写，5E 专长的子选项用 JSON 保存。修改不会重跑升级流程或重算属性、技能及附赠法术，请核对关联数据。

管理台使用同一套账号密码，只有 `Users.Role` 为 `admin` 的账号能访问管理接口。首次设置管理员时，先在玩家页注册自己的账号，再由服务器维护者在实际使用的 SQLite 数据库中运行以下 SQL，替换示例账号名后重新登录管理台。

```sql
UPDATE Users SET Role = 'admin' WHERE AccountName = 'your_account';
```

内容以仓库 `data/*.xlsx` 为准：启动时同步进 SQLite（规则系统 / 素材 / 流程 / 关键词 / 职业成长），玩家数据（用户、卡）不受影响。在管理台改完内容要点「概览 → 导出内容到 data/」写回文件，否则下次启动会被 xlsx 覆盖。

### 4. 登录

- 网页和小程序均可用账号密码注册或登录。账号为 3–32 位英文字母、数字或下划线，忽略大小写。密码为 8–128 个字符。从首页注册成功后进入个人卡库，从车卡流程注册后返回草稿。
- 公开部署时让网页和 API 都使用 HTTPS。启动新版本后 EF Core 自动迁移原 SQLite 数据库。

### 5. 服务器 Publish 构建

在仓库根目录执行以下命令。构建机需要项目指定的 .NET SDK、Node.js 和 npm。

```bash
npm --prefix frontend ci
npm --prefix admin ci
npm --prefix keeper ci
dotnet publish src/TRPGHelper.Api -c Publish -o artifacts/server
```

产物包含 API、`data/` 规则素材、`wwwroot/` 玩家网页、`wwwroot/keeper/` 守秘人工作台和 `wwwroot/admin/` 管理台。三个网页均从当前站点请求 API，因此同一份产物可以部署到 IP 或域名。Publish 固定使用 Production 环境，JWT 密钥由服务器的 `Jwt__Key` 提供，至少 32 个字符。

在发布目录中启动 `dotnet TRPGHelper.Api.dll`。Nginx 可将整个站点代理给该服务；若沿用已有 Nginx 静态网站目录，部署时同步 `wwwroot/` 的内容至网站根目录，保留现有的 API、健康检查和上传路径反代。保留 `App_Data/` 中的玩家数据；配置过 `Content__DataPath` 的服务会从该配置指定的位置读取素材。管理台入口为 `/admin/`。

### 6. OpenCloudOS 自动更新

已有部署可安装 systemd 定时器。它每次检查结束两分钟后再次从 GitHub 拉取 `main`，按提交号判断是否需要执行测试、Publish 构建和上线。服务器主动访问 GitHub、npm 和 NuGet（出站 TCP 443）；健康检查走本机 5080。安装前确认 `/opt/dotnet/dotnet`、系统安装的 Node/npm 和现有 `trpghelper.service` 可用。

在服务器 root 终端执行一次：

```bash
cd ~/TRPGHelper &&
git pull --ff-only origin main &&
dnf install -y rsync &&
bash deploy/install.sh
```

安装时会立即检查更新。终端显示部署日志，等待期间每 10 秒打印一次耗时和当前阶段。成功后显示服务器记录的提交号，失败时显示最近 30 行服务日志。若已退出安装窗口，可用 `journalctl -fu trpghelper-update.service` 继续查看进度。

构建账号 `trpgbuild` 在 `/var/lib/trpghelper-build` 使用独立检出目录。安装脚本只在本机设置服务，仓库可以匿名读取，无需 GitHub Secret。能够改动 `main` 的人可以发布新版本。

脚本按现有布局更新 API（`/opt/trpghelper/api`）、Nginx 网站目录（`/var/www/trpghelper`）和规则素材（`/opt/trpghelper/content`）。规则 Excel 以仓库为准；如在管理台编辑过素材，应先导出并提交到仓库。构建期间旧站继续服务。切换前短暂停止 API，备份这三个目录到 `/var/lib/trpghelper-deploy/previous`（保留最近一次）。更新保留 `App_Data` 和服务器上的 JWT 配置。启动或健康检查失败时尝试恢复备份，失败详情记入 journal。

```bash
systemctl list-timers trpghelper-update.timer    # 下次检查
journalctl -u trpghelper-update.service -n 60 --no-pager
cat /var/lib/trpghelper-deploy/deployed         # 成功上线的提交
systemctl start trpghelper-update.service       # 立即检查
systemctl disable --now trpghelper-update.timer # 停止后续自动部署
```

以后若改动 `deploy/` 下的部署脚本或单元文件，重新执行安装命令更新服务器上的副本。

## 配置说明

| 配置 | 说明 |
| --- | --- |
| `ConnectionStrings:Default` | SQLite 连接串，相对路径按内容根目录解析 |
| `Jwt:Key` | 至少 32 字符，生产环境务必替换 |
| `Jwt:AccessTokenMinutes` | 登录有效期，默认 7 天 |
| `Content:DataPath` | 内容目录 `data/` 的路径；留空自动从仓库根目录查找 |
| `Cors:AllowedOrigins` | 允许的浏览器来源；为空表示允许任意来源（开发环境已含 5173 / 5174） |

开发时后端地址通过 `VITE_API_BASE` 覆盖，默认 `http://localhost:5080`（见 `frontend/.env.example`）。

## 已有接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/auth/register` | 注册账号并登录 |
| POST | `/api/auth/login` | 账号密码登录 |
| GET / PUT | `/api/auth/me` | 当前用户 / 更新昵称头像 |
| GET | `/api/systems` | 规则系统与属性模板 |
| GET | `/api/characters` | 卡库列表（status / systemCode / keyword / favorite / sort / 分页） |
| GET | `/api/characters/stats` | 卡库统计（总数、留存、各状态） |
| POST | `/api/characters` | 新建卡（不传属性时按规则自动掷一组） |
| GET | `/api/characters/{id}` | 卡详情（含操作记录、可流转状态） |
| PUT | `/api/characters/{id}` | 更新资料 / 卡面 |
| DELETE | `/api/characters/{id}` | 删除卡 |
| POST | `/api/characters/{id}/status` | 状态流转：待用 / 使用中 / 留卡 / 归档 |
| POST | `/api/characters/{id}/notes` | 加一条备注 |
| POST | `/api/characters/{id}/development` | COC7 标记或取消标记一项技能，或由服务端结算本次成长。需传入卡片的 `expectedUpdatedAt` |
| POST | `/api/generator/roll` | 掷骰（`d20`、`4d6kh3`、`3d6*5`、`2d6*5+30`） |
| POST | `/api/generator/attributes` | 按规则生成属性（掷骰 / 标准数组） |
| GET | `/api/generator/classes` | 职业卡列表（数据来自素材库，含 `imageUrl`） |
| GET | `/api/generator/subclasses` | 子职卡列表（按 `classId` 过滤，含 `imageUrl` 与特性） |
| GET | `/api/generator/subraces` | 亚种卡列表（按 `raceId` 过滤，含特质） |
| GET | `/api/generator/races` | 种族列表（数据来自素材库） |
| GET | `/api/generator/alignments` | 阵营列表（九宫格，含 `iconUrl` / `accent`） |
| POST | `/api/generator/ability-scores` | 投掷一组属性值（4d6 取高 3），给「决定属性」的投掷按钮用 |
| GET | `/api/generator/skills` | 18 项技能（关联属性） |
| GET | `/api/generator/languages` | 语言（标准语 / 异界语） |
| GET | `/api/generator/backgrounds` | 背景详情（技能 / 工具 / 语言 / 装备 / 特性） |
| GET | `/api/generator/class-options` | 1 级职业特性选项（战斗风格 / 宿敌 / 自然探索者） |
| GET | `/api/generator/equipment` | 护甲 / 武器 / 职业起始装备包 |
| GET | `/api/generator/names` | 随机姓名（按系统的姓名模板拼） |
| GET | `/api/generator/occupations` | 随机职业（职业 + 背景池） |
| GET | `/api/generator/inspirations` | 车卡灵感 |
| GET | `/api/creation-flow` | 车卡流程步骤（按 `systemCode` 过滤；规则书选择不算步骤） |
| GET | `/api/keywords` | 关键词词条（启用中的，供前端点击弹窗） |
| GET | `/api/classes/{classCode}/levels` | 职业等级成长（1-20 级，子职暂未接入） |

管理台接口（都需要 `admin` 角色，见 `AdminEndpoints.PolicyName`）：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/admin/overview` | 概览统计（系统 / 素材 / 用户 / 卡 / 各类型素材数） |
| GET | `/api/admin/characters` | 账号或角色名搜索（keyword、page，每页 20 张） |
| GET | `/api/admin/characters/{id}` | 卡面、日志、可编辑键与超魔候选项 |
| PUT | `/api/admin/characters/{id}` | 提交 expectedUpdatedAt 和变更的 featureChoices 键、skills 或 spells 整表，版本冲突返回 409 |
| GET | `/api/admin/systems` | 规则系统列表（含属性模板、姓名模板） |
| POST | `/api/admin/systems` | 新建规则系统 |
| PUT | `/api/admin/systems/{id}` | 更新规则系统（改 code 会同步搬移素材） |
| DELETE | `/api/admin/systems/{id}` | 删除规则系统（有卡引用时 409） |
| GET | `/api/admin/generator` | 素材列表（`kind` / `systemCode` / `keyword` / `enabled` / 分页） |
| POST | `/api/admin/generator` | 新增素材 |
| PUT | `/api/admin/generator/{id}` | 更新素材（含启停） |
| DELETE | `/api/admin/generator/{id}` | 删除素材 |
| GET | `/api/admin/creation-steps` | 车卡流程步骤列表 |
| POST | `/api/admin/creation-steps` | 新增流程步骤 |
| PUT | `/api/admin/creation-steps/{id}` | 更新流程步骤 |
| DELETE | `/api/admin/creation-steps/{id}` | 删除流程步骤 |
| POST | `/api/admin/assets` | 上传图片（multipart，字段名 `file`，≤5 MB），返回 `/uploads/...` 地址 |
| GET | `/api/admin/keywords` | 关键词词条列表（可按关键字搜索） |
| POST | `/api/admin/keywords` | 新增关键词词条 |
| PUT | `/api/admin/keywords/{id}` | 更新关键词词条 |
| DELETE | `/api/admin/keywords/{id}` | 删除关键词词条（前端恢复成原样显示） |
| GET | `/api/admin/classes/{classCode}/levels` | 职业等级成长（含停用项） |
| PUT | `/api/admin/classes/{classCode}/levels` | 整份替换职业等级成长 |
| POST | `/api/admin/content/export` | 把数据库里的内容导出成 `data/*.xlsx`（人类可读） |

素材类型（`kind`）：`namePart`、`occupation`、`background`、`class`、`race`、`inspiration`。职业卡 / 种族的扩展字段放在 `extra` 里，例如职业卡：
```json
{ "description": "荒野的猎手", "hitDie": "d10", "primaryAbility": "敏捷 / 感知", "features": ["宿敌", "战斗风格"] }
```

## 车新卡流程

目前专注 DND 5E 车卡，页面顶部只写 **WHO ARE YOU / 你是谁**（标题用宋体，其余保持默认字体）。选规则书是流程前置条件，不占步骤；流程现在是 8 步，顶部步骤条一屏最多露出 3 个、步骤之间用连线连接，鼠标按住或手指左右拖动可以查看前后的步骤。点步骤可以直接跳转：子职需要先选职业，亚种需要先选种族，决定背景需要先选好职业和种族，决定属性需要先决定阵营，技能需要先选背景，特性 / 装备需要先选职业：

1. **职业**：游侠、战士、武僧、德鲁伊、圣武士五张职业卡（大图单列 + 特点两栏），选中后「下一步」才可用
2. **子职**：按所选职业过滤的子职卡（大图 + 描述 + 特性），目前先做了圣武士的三个神圣誓言：奉献 / 古贤 / 复仇；其它职业的子职还在整理，这一步会提示可以直接跳过
3. **选择种族**：人类、精灵、矮人、半身人、龙裔、侏儒、半精灵、半兽人、提夫林九个核心种族（数据来自 `data/种族.xlsx`）。卡片上写属性加值、速度和种族特质，描述与特质按职业卡的写法用 `[关键词]` 标出可点词条（黑暗视觉、妖精血统、吐息武器、地狱遗赠…）；右侧有和职业一样的进度条，可以点着跳到对应种族。面板顶部有一个开关「种族加值：任意两项 +2 / +1」，打开后不再使用各族的固定属性加值，所有种族都改为自选两项属性分别 +2 / +1。选中后「下一步」才可用
4. **选择亚种**：按所选种族过滤的亚种卡（数据来自 `data/亚种.xlsx`）：精灵有高等 / 木 / 卓尔，矮人有丘陵 / 山地，半身人有轻足 / 敦实，侏儒有森林 / 岩石，龙裔按十种龙族血统分；人类、半精灵、半兽人、提夫林没有亚种，这一步会提示直接跳过。亚种特质同样支持 `[关键词]`，右侧进度条同种族
5. **决定背景**：这一页是四张分开的卡片，顺序是 **阵营 → 背景 → 语言 → 描述角色**。
   - **阵营**：点开后弹出 3×3 九宫格（守序 / 中立 / 混乱 × 善良 / 中立 / 邪恶），每格只有图标 + 名字，选中后收起；阵营名是关键词，点开能看词条。
   - **背景**：13 个 PHB 背景卡片，只显示名字和一句话介绍，技能 / 工具 / 语言 / 装备 / 特性点卡片上的「详情」看弹窗；最后一张是**自定义背景**，可以自己填名称、描述、技能熟练（任意多选）、工具、额外语言数量、装备、特性名与说明——填多少都按 DM 同意处理。背景名都是关键词。
   - **语言**：种族母语自动给，背景 / 种族再给额外门数，在这里挑；可以一门都不选。
   - **描述角色**：名字（可随机）、性别、年龄、身高、体重、外貌、性格 / 理想 / 牵绊 / 缺点；全部可以留空，名字留空时提交会用随机名。
6. **决定属性**（`data/车卡流程.xlsx` 的 `attributes`，依赖决定背景）：进来时六项都是空的，全部自己填；标题旁边的「投掷」按 4d6 取高 3 给一组参考数值直接填进去，之后想改成多少就改成多少（1–99，清空算没填）。六张卡只负责填初始数值；面板底部有「最终属性」栏（初始值 + 种族 / 亚种加值），**点最终属性里任意一项弹出「属性来源」**：初始 15、种族 +2（例如精灵敏捷 +2）、亚种 +1（例如高等精灵智力 +1）——半精灵的「任选两项 +1」和「任意两项 +2 / +1」的加值同样记在种族名下。再往下顺带算好生命值上限（生命骰 + 体质）、AC、先攻、被动察觉，这四项也能点开看是怎么算出来的（AC 会写清来自哪件护甲、有没有盾）。数据来源：`data/种族.xlsx` / `data/亚种.xlsx` 的 `abilityBonuses` 列（写法见 [docs/content-format.md](docs/content-format.md)）
7. **技能与特性**：18 项技能——职业按书里的数量从名单里选（游侠 3、战士 / 武僧 / 德鲁伊 / 圣武士 2），背景（含自定义背景）固定给的技能自动锁定，种族再补（精灵察觉、半兽人威吓，半精灵自选 2 项）；同一页下面接着选 1 级职业特性——战士「战斗风格」5 选 1，游侠「宿敌」13 选 1 +「自然探索者」8 选 1，其它职业 1 级没有可选特性
8. **起始装备**：每个职业 2～3 套起始装备（护甲 / 盾 / 武器 / 装备包，数据在 `data/装备.xlsx > kits`），先挑一套，再在这套的武器里选一把当主手（其余随身携带）；面板实时算生命值上限、AC、先攻、攻击加值。重甲不吃敏捷、中甲敏捷上限 2、盾 +2、武僧无甲用 10 + 敏捷 + 感知；没配套装表的职业直接跳过这一步


「上一步 / 下一步」固定在页面右下角（每一步都在），种族 / 亚种这种长列表不用滚到底；它和右侧竖排进度条（垂直居中、只做步骤内的快速跳转）在位置和样式上分开，进度条另有最大高度，列表再长也不会压到按钮上。右侧索引平时收成贴着屏幕右边的一条细线，一开始滑动就展开，停下滑动 1 秒后再用 0.5 秒慢慢收回去，避免挡住正在读的卡片。

职业卡配图：默认用 `frontend/src/static/classes/*.jpg`，路径和主色在 `data/职业.xlsx > classes` 的 `imageUrl` / `accent` 列配置（管理台也能上传替换）。

子职卡配图：`frontend/src/static/subclasses/*.jpg`，路径在 `data/子职.xlsx > subclasses` 配置；生图提示词见 [docs/image-prompts.md](docs/image-prompts.md)。

选择进度存在本机（uni storage，key `trpg_create_draft`）：同一次车卡会话里切步骤、刷新都会保留；点「＋ 车新卡」会清掉上一次的草稿、从空白开始，点「完成」才 `POST /api/characters` 提交，卡名暂由后端随机生成，等后续加上命名步骤再替换。

流程中可以点顶部已完成步骤（或「上一步」）退回去改；每个职业的选择单独存着，切到别的职业、再切回来，之前的子职选择会自动恢复。

职业来自后端：`GET /api/generator/classes?systemCode=dnd5e`
子职来自后端：`GET /api/generator/subclasses?systemCode=dnd5e&classId=paladin`（提交时随卡存 `subclassName`）
亚种来自后端：`GET /api/generator/subraces?systemCode=dnd5e&raceId=elf`（提交时随卡存 `subraceName`）
种族来自后端：`GET /api/generator/races?systemCode=dnd5e`（提交时随卡存 `raceName`）
阵营来自后端：`GET /api/generator/alignments?systemCode=dnd5e`（提交时随卡存 `alignmentName`）
属性来自后端：`POST /api/generator/ability-scores`（目前只用 `method=roll`，返回六项 4d6 取高 3 的数值；提交时把最终值和来源摘要写进 `sheet.attributes[].formula`）

译名与内容取材以 [5E 不全书](https://5echm.kagangtuya.top) 为准（当前按《玩家手册》2014 译名），约定和易错词表见 [docs/translation.md](docs/translation.md)。

### DND 卡面与升级

建卡提交前可回到对应步骤修改，升级前可核对本级数值变动。点属性、技能或豁免可以直接掷骰，填写 DC 后显示结果。5E 卡上点武器发起攻击，在「调整装备」里更换主手、副手和护甲，核对 AC 和速度后保存。穿脱耗时与攻击条件参见 [2014 装备规则](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/equipment)及[战斗规则](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/combat)。

5R 的职业成长、兼职、专长选择和战斗操作见 [5R 角色卡](docs/dnd5r.md)。两版的专长、武器属性和职业特性分别计算。

升级时点「原卡法术」可按名称、环阶或来源查看已有法术，包括不能在本级换出的选项。「详情」只查看规则，点法术名称才选择换出。车卡和角色卡上的「查规则与物品」按当前系统检索，点说明里的下划线词语可继续查看，再逐层返回。

角色卡上的「记录施法」会列出施法方式和预计消耗。确认后扣除所选资源，记录专注及持续时间。只查看、掷骰或重掷都不会自动付费。开始新回合和完成休息时可推进时间，目标、触发条件及是否已满足休息要求由玩家确认。两版来源与校验范围见[逐项核对索引](docs/edition-index.md)。

点先攻也可以掷骰。检定弹窗会列出熟练、护甲、力竭等修正。请按现场情况开关守护灵光、危机感应、战地施法者、神导术等选项。点带下划线的名称查看说明。武器和法术攻击的「战场条件」可指定掩护、近身干扰和祝福术。输入的是目标未计掩护时的 AC。扩展书的版本处理、自动结算范围和复查方法见[规则校对记录](docs/rules-review.md)。

### 规则书图标替换

开发期用的是临时素材，正式版可以随时替换：

- 直接同名覆盖：`frontend/src/static/rulebooks/dnd5e.png`、`coc7.png`
- 想换文件名或加新规则书：改 `data/规则系统.xlsx > systems` 的 `iconUrl` / `accent` 列（还可以用 `available` 控制是否已开放）

当前素材来自 [game-icons.net](https://game-icons.net)（Delapouite，CC BY 3.0），说明见 `frontend/src/static/rulebooks/README.md`。

### COC7 调查员

在「前世记忆」选择「克苏鲁的呼唤 7版」。COC7 的属性与年龄、职业可以任意先填，两项完成后才能分配技能。管理台的 DND5E 步骤配置不会改变调查员车卡顺序。

1. 选择 1920 年代或现代。天命按标准方式掷骰，购点可填写本团总额（默认 460）。八项基础属性合计须等于总额，幸运单独掷骰。年龄按 15–89 岁的修正表计算，改年龄时沿用原来的骰值。
2. 按职业名或本职技能搜索并选择预设职业，也可自定义职业，按要求选择技能、专攻和职业点计算依据。信用评级可在选定职业后或分配技能时填写，两处共用同一份点数。
3. 「分配技能」默认列出当前年代的全部技能。本职技能可分配本职点和兴趣点，非本职技能可分配兴趣点。输入框填写新增点数，两种点数分别扣减。确认保存后，剩余点数失效。
   - 本职技能默认上限为 80%，非本职技能为 60%。玩家可分别设置为 1–99%，也可点「恢复默认」。上限按基础值和两种投入的合计计算，调低上限后会提示超出的点数。
   - 母语以教育为基础，闪避以敏捷的一半为基础。基础值已达到或超过上限时保留原值，不能继续加点。信用评级单独遵循职业范围，克苏鲁神话在建卡时固定为 0。
4. 填写姓名和至少三项背景，从已填写的背景中指定一项关键连接。
5. 核对资产、衍生数值，记录物品与同伴。保存后可在调查员卡上投百分骰、更新生命、魔法、理智和幸运。

技能上限与购点预算可按团规修改。战斗检定采用 [Chaosium 快速入门示例](https://cthulhuwiki.chaosium.com/rules/combat.html)。选武器后，近战可选择闪避或反击并填写对方成功等级。射击按英尺填写距离，勾选枪械是否已就绪、是否多发及目标是否成功扑向掩体。精确武器规格、射程难度和故障由守秘人裁定。

检定时可选一到两颗奖励骰或惩罚骰。技能使用成功后，按守秘人裁定点技能右侧的「＋」标记，点「✓」可取消。信用评级和克苏鲁神话不参与这项成长。守秘人宣布成长阶段时点「结算成长」，再次确认后服务端逐项掷 D100，超过技能值或超过 95 时增加 1D10。结算会清除本轮标记，成长点数独立于建卡时投入的点数。参见 [Chaosium 快速入门中的技能成长](https://www.chaosium.com/content/FreePDFs/CoC/CHA23131%20Call%20of%20Cthulhu%207th%20Edition%20Quick-Start%20Rules.pdf#page=11)。

职业和技能表位于 `frontend/src/coc7/catalog.json`。前端与服务端共用该表，更改后需重新构建两端。规则测试见 `InvestigatorTests.cs`，可对独立的本地测试服务运行 `node tests/h5/coc7.cjs http://127.0.0.1:5293`。

## 状态流转

```
草稿 --→ 待用 --→ 使用中
           │  ╰──────→ 留存 --→（取出）→ 待用 / 使用中
           ╰──────────→ 归档 --→ 待用 / 留存
```

- 「留卡」= 转入 `retained`，并记录 `retainedAt` 与一条操作日志；
- 每次状态变更都会写 `CardLogs`，详情页按时间展示，方便回看"这张卡什么时候留的"。

## 开发命令

```powershell
dotnet build TRPGHelper.slnx          # 构建
dotnet test TRPGHelper.slnx           # 单元测试
dotnet ef migrations add <Name> --project src/TRPGHelper.Infrastructure --startup-project src/TRPGHelper.Api --output-dir Data/Migrations
python tools/build_race_content.py    # 重新生成种族词条与 traits（需要 openpyxl，说明见 docs/race-content.md）
python tools/build_creation_keywords.py    # 补技能 / 怪物 / 地形词条与「技能与特性」步骤描述
python tools/build_background_detail.py    # 补背景的详细介绍（detail 列）
python tools/build_equipment_kits.py       # 重新生成每个职业的起始装备套装（装备.xlsx / kits）
python tools/generate_class_art.py --class paladin --engine zimage   # 本地 ComfyUI 出职业卡候选图（见 docs/image-prompts.md）
python tools/fit_class_art.py --src <候选图> --dst frontend/src/static/classes/paladin.jpg   # 裁 16:9 并转 jpg
```

一次性内容处理脚本统一放在 `tools/`（都需要 openpyxl），按「脚本 → xlsx」可重跑（都支持 `--check` 只校验）；`.tmp/` 只放临时产物，不写脚本。

## 下一步（待一点一点加）

完整的车卡缺口对照（背景 / 技能 / 语言 / 装备 / 法术 / 卡面，按优先级）见 [docs/character-creation-gaps.md](docs/character-creation-gaps.md)，近期顺序：背景与描述 → 装备与战斗数值 → 法术与子职。

- [ ] 卡面编辑：技能、物品、背景、头像上传
- [ ] 微信小程序订阅消息 / 分享卡片
- [ ] 多规则系统自定义属性模板
- [ ] 留卡夹分类、标签、检索
- [ ] 车卡历史统计与导出

## 车卡流程与回归测试

车卡页面位于 `frontend/src/pages/create/`。修改规则时，`create.vue` 负责规则计算和各步完成条件，`useWizardNavigation.ts` 负责前进、回退和按步骤 ID 恢复位置，`useDraftPersistence.ts` 负责本机保存和提交成功后的清理。`useCreationCatalogs.ts` 合并重复请求，在规则书、职业或种族变化时使对应的旧请求失效。展示组件在 `frontend/src/components/create/`。

使用独立的本机 Publish 实例和测试数据库运行浏览器回归测试。测试会创建一个账号和一张角色卡，检查 KP 记录、资料加载失败后的重试、访客草稿、注册、升级和卡库。分页使用模拟数据。以下示例假设本机实例监听 5080 端口。

```powershell
npm install --prefix .tmp/pw playwright-core
$env:NODE_PATH = (Resolve-Path .tmp/pw/node_modules).Path
$env:CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
node tests/h5/portal.cjs http://127.0.0.1:5080
```
