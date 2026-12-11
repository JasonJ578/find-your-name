# AI 开发日志 · 网页工坊项目归档

> 开发交接用；玩家使用说明见 `网页工坊使用手册.md`。

> 工作区：仓库内的 `missdream-studio/`（各人本地路径不同）
> 归档日期：2026-12-06（原名 `20261130.md` → `20261203-0103.md` → `20261204-0100.md` → `20261205-0020.md` → `20261205-0100.md` → `20261205-0110.md` → `20261205-1615.md` → `20261205-2255.md` → `20261205-2355.md` → `20261206-0045.md` → `20261206-0055.md` → `20261206-0120.md` → `20261206-0135.md` → `20261206-0150.md` → `20261206-0205.md` → `20261206-0215.md` → `20261206-0230.md` → `20261206-0245.md` → `20261206-0305.md` → `20261206-0315.md` → 当前文件名；历史记录里可能仍写旧名）
> 当前版本：v4（`state.version = 4`；超话字段、`contentFormat`、`sections`、楼中楼结构化、论坛/OO/官网/群消息/可见性字段均未升版本号）
> 当前默认工程：微界 10 页 + OO 5 页 + 噼哩噼哩 4 页 + 论坛 5 页 + 官网 9 页 = 33 页；2026-12-06 03:20 记录「上线后验证微界详情页变动」提醒，并把全部提交推送到 GitHub
> 最近一次：2026-12-06 03:00 回归 **239/239 全过**：修好 D2/D3/D4 的启动崩溃（`p` 未定义）、详情页 `back` 动作被 `syncPostRefs` 覆盖、旧工程群页断言、会话点击按名字匹配等 6 处问题；OO/详情页截图仍待重拍
> 2026-12-08 收工：OO 联系人栏（按账号同步 / 新增置顶 / ↑↓ 调序 / 账号名三处联动 / 历史消息动作补齐）、OO 消息富文本、画布拾取均已落地；回归 **277/277 全过（2026-12-08 00:32）**，首次覆盖 1.56–1.64；未解决事项见 2.6
> 2026-12-11：搜索三把锁（分区 / 账号 / 登录状态）落地，回归 **319/319 全过 + 兼容检查通过**；未解决事项见 2.6
> **下次开工第一件事：页面地址栏直达（`?page=p1` / 直接路径，兼容整包单文件与批量多文件两种导出）的开发与上线；随后是 OO / 详情页截图重拍与 2.3 分区后续。**
> **【已推送】2026-12-08 收工时因 `github.com` 被 DNS 污染（解析到 `57.155.223.240`）未能推送；同日 10:00 重试推送成功：`main` = `origin/main` = `19e106a`（含 `64967b5` / `307debf` / `47578f7`），工作区干净，GitHub API 复核一致。直连仍可能超时：换网络（热点/VPN）、配 `ssh.github.com:443`、或重试 `git push`。**

## 目录

> 按 `AGENTS.md` 第 1 条：新会话先读第 0、2、3 部分。

- [0. 工作区指南针](#0-工作区指南针)——一句话、约束、术语、文件入口；含 [0.9 上线保护约定](#09-上线保护约定2026-12-08-起)
- [1. 已经解决的问题](#1-已经解决的问题)——按 1.x 编号沉淀的结论
- [2. 当前正在解决与计划内未解决的问题](#2-当前正在解决与计划内未解决的问题)——含 [2.6 收工待办](#26-2026-12-08-收工未解决问题)
- [3. 项目架构](#3-项目架构)——目录树、文件职责、数据模型、编辑 / 渲染 / 导出链路、测试、已知边界
- [附录 A：下次开工摘要](#附录-a下次开工摘要)
- [附录 B：本次归档范围](#附录-b本次归档范围)

## 当前状态（2026-12-05 16:00）

### 已经解决的问题

- OO 分区搭建
- 论坛分区搭建
- 官网分区搭建
- OO 初始账号试玩
- OO 群消息空间（群列表 / 群聊 / 群成员 / 群历史）
- OO 群入口并入联系人栏、单聊/群聊高度统一并可滚动
- 微界账号登录与仅好友 / 仅粉丝 / 仅自己可见
- 微界退出登录；非公开帖统一禁转发

### 未解决的问题

1. **OO 群消息真实化（已按用户决定降级）**：用户明确“OO 不需要主控玩家发消息”，故**真实发送、历史写入不做**；仍缺的是「群间原地切换（现在 3 群 3 页，靠联系人栏跳转）」「群历史关键词搜索」「群文件 / 群相册」（见 2.3）。
2. **上线保护约定（暂缓落规则）**：待基本功能无 bug、可打包上线后，新增并执行“此后一旦有组件或功能需要增加、调整或删除，要保障不能影响已经做好的网页的正常功能体验”。目前先只记入未解决，等功能基本齐备后再提醒落成置顶规则。
3. **（已关闭）回归欠账**：2026-12-06 03:00 全量回归 239/239 通过，本项关闭；期间修的 6 个问题见 1.55。
4. **OO 截图陈旧**：`效果图/截图-OO群聊.png`、`截图-OO主界面.png` 还是 12/5 00:58 版本（旧宽栏），与现在的“聊窗 620 + 联系人 380 + 成员抽屉”不符，需要重拍（用 `dev/cdp-shots.js` 或临时脚本）。
5. **【上线后必验】微界详情页变动**：D2 帖子卡「← 返回原帖」、D3 详情页删除确认框（取消 / 只移除引用 / 删除源帖子）、D4 标签栏只剩 4 个主页面（详情页从右侧「页面列表」进入）——这三处目前只过了自动回归（239/239），**还没在真实玩家路径上验过**；上线后请按 2.4 第 6 条的清单逐项确认。

### 暂停与续做记录（2026-12-05）

- **16:15 暂停**：用户有急事要中断。当时状态：代码改动 5 个文件已完成、回归 218/218 通过、样例导出已重生成、两张截图已产出；文档只写了一半（归档头 / 1.45 / 2.4 / 0.7 / 0.8 / 3.x 已改，**「暂停点」段、附录 A/B、文件名与文内引用、README、git 同步都还没做**），临时脚本与测试日志还在 `dev/`。
- **22:55 续做**：补齐「暂停点」段与附录 A/B、文档按规则改名为 `20261205-2255.md`、README 同步退出登录与禁转发说明及两张截图、5 个 js 与文档/截图/样例同步到 git 副本 `find-your-name/missdream-studio/` 并提交、清理 `dev/tmp-shot-weibo.js` 与 `dev/last-test.log`。
- **23:45 用户验收反馈**：试玩里「登录」按不动、未登录时「登录」和头像同时出现、未登录应为橙色药丸。已修：顶栏改双态（药丸 / 昵称+头像）、`weiboSetUser` 改为只写昵称、新增 `ensureWeiboLoginPage`（旧工程缺 `w_login` 页导致的静默不跳转）；回归 223/223，截图重拍。**注意：编辑器画布是设计态、不执行跳转，交互要到试玩/导出里验。**

---

> 书写规则与工作约定见 `../Jason条款/开发规则.md`。

---

# 0. 工作区指南针

## 0.1 一句话

`missdream-studio` 是一个**离线、零安装的可视化“伪网页”编辑器**，名字叫 **网页工坊**；当前用它制作《捕梦网》里虚构社交平台 **微界**、**噼哩噼哩**、**东方中学论坛**、**OO** 和 **南城大学音乐学院官网** 的界面。

## 0.2 它解决什么问题

- 让组内不会写代码的同学也能做“看起来像真网页”的游戏界面。
- 用预设组件搭出微博/微界风格页面：顶栏、帖子卡、评论、热搜、个人主页等。
- 文字、图片、头像、评论、转发都能在编辑器里改。
- 一键导出成**单个 HTML 文件**，玩家离线双击就能玩。

## 0.3 给谁用、怎么打开

- 主要给《捕梦网》组内同学用。
- 推荐 Windows + Chrome / Edge。
- 双击 `打开网页工坊.cmd` 启动编辑器。
- 双击 `打开导出样例.cmd` 直接看导出效果。
- 不需要 Python、Node、Harness，不联网。

## 0.4 当前核心约束

1. **组件锁定**：编辑时不能拖动、不能缩放、不能改位置；宽度按组件类型固定。
2. **高度自动**：组件高度随文字、图片、展开的评论/转发列表自动增长，下方组件自动下移。
3. **只有配置了动作的区域玩家才能点**：编辑器不再画红框；交互区域在右侧“交互区域”里配置。
4. **转发/评论内联**：点帖子的“转发/评论”，在帖子下方展开对应列表。
5. **每帖独立详情页**：详情页引用源帖子，和首页共用同一份数据；`···` 是详情页入口。
6. **页面标签可管理**：双击改名，拖动排序，右侧页面列表可删除。

## 0.5 术语

| 术语 | 含义 |
|---|---|
| 主页面 | 首页、个人主页、热搜词条这 3 个页面 |
| 详情页 | 每张帖子对应的独立页面，默认 6 个 |
| 源帖子 | 首页/个人主页/热搜词条里的真实帖子数据 |
| 引用帖子 | 详情页里引用源帖子的 `post` 节点，带 `refId` |
| 内联列表 | 帖子卡下方展开的评论/转发列表 |
| 交互区域 | 顶栏 Logo/搜索/头像、帖子 `···`/转发/评论/图片等可配置点击的区域 |
| 区域动作 | 跳转页面、提示、设变量、搜索、图片放大、展开/收起列表 |
| 群消息 | OO 群聊页与单聊页同构：聊窗 620 + 联系人 380；群成员是点 👥 展开的抽屉（240 宽，覆盖在聊窗右侧）；群会话在联系人栏，点群进对应群聊页，点「牧星者」回单聊 |
| 可见范围 | 微界帖子的公开 / 仅粉丝 / 仅好友（好友圈）/ 仅自己；登录当前账号后才能看到私密帖 |
| 自动排版 | 按 x / w 分栏后纵向堆叠，页头置顶，间距 16 |

## 0.6 不做什么（当前边界）

- 不是通用建站工具；只服务微界 / 噼哩噼哩 / 论坛这类伪社交页面。
- 不接真实微博/真实账号/真实网络。
- 不做自由画布、任意坐标、任意层级。
- 不做后端、登录、多人协作、在线保存。
- 品牌保持虚构的“微界”，不使用真实微博 logo/商标。

## 0.7 文件入口

| 入口 | 用途 |
|---|---|
| `index.html` | 编辑器主页面 |
| `打开网页工坊.cmd` | 双击启动编辑器（本地保存正常） |
| `打开导出样例.cmd` | 双击打开导出样例 |
| `跑回归.cmd` | **双击跑全部自动回归**（起无头 Chrome → 277 项 → 关 Chrome → 写 `dev/last-test.log`） |
| `示例导出-微界.html` | 当前导出样例（33 页） |
| `网页工坊使用手册.md` | 给使用者看的说明 |
| `Ai开发日志.md` | 本文档，项目指南针/会话归档 |

## 0.8 下次开工的第一件事

**工坊已上线，开启正式工作（2026-12-10）；回归 319/319 已通过（2026-12-11）；导出改造、上线保护约定、画布拾取、空间账号标识、文本填充与 sample、OO 群功能、转发帖、搜索三把锁（1.73）均已完成；下一步：页面地址栏直达的开发与上线；随后是 OO / 详情页截图重拍与 2.3 分区后续。** 微界超话、分区、噼哩（1.16–1.29）、论坛（1.30–1.37）、OO 与官网（1.38–1.40）、OO 初始账号试玩与群消息（1.41–1.42）、群入口整合与聊天高度（1.43）、微界登录与可见性（1.44）、微界退出登录与非公开帖禁转发（1.45）、顶栏「登录/头像」双态与旧工程补登录页（1.46）、未登录可点头像进主页（1.47）、一键回归（1.48）、OO 群聊页三栏同屏（1.49）、OO 布局回调与成员抽屉（1.50）、抽屉入口修复（1.51）、抽屉点空白处收起（1.52）已完成，当前 33 页 + 310 项。日常用法：微界未登录时顶栏右侧是橙色「登录」药丸 + 灰色访客头像（点头像可进个人主页，私密帖仍不可见）→ 点药丸进登录页，账号 `linwan` / 密码 `linwan0523`，登录后药丸变成「林晚 + 头像」、个人主页显示 3 条私密帖，头部右侧「退出登录」退出；官网从噼哩「学校」进入；OO 默认登录初始账号「枯鹃野鹤。」，群聊在联系人栏，群聊页与单聊页同构（聊窗 + 联系人 + 👥 成员抽屉），标题栏「退出」后可切换账号，目标账号 `3302253187` / `20030801dwtgqxzywl`；论坛账号 `20160529` / `moyan0529`。

## 0.9 上线保护约定（2026-12-08 起）

> 目的：之后每次新增或调整功能，不能影响已经导出和保存的网页。

1. **已发布物冻结**：`示例导出-微界.html`、`html/` 下已提交的网页、已分发的工程 JSON 是发布物；不覆盖、不改名、不删除。重新导出前先看差异，覆盖要确认。
2. **兼容优先**：工程 JSON 与导出 payload 的字段只增不改；action 类型、region key 语义只扩不换；必须改名时保留旧名映射。
3. **回归 + 兼容检查**：任何改动收工前必须 `跑回归.cmd` 全绿（当前 319 项），并跑 `node dev/compat-check.js` 通过；回归脚本已内置这一步。
4. **基线只在有意变更后更新**：先确认已发布网页仍正常，再 `node dev/compat-check.js --update`，并在 `docs/变更记录.md` 写明原因。
5. **导出网页归属**：规则见 `docs/协作约定.md`「导出网页的归属」（唯一权威版本）；由 `tools/git/pre-push` 拦截，手动排查用 `tools/git/检查网页归属.ps1`。
6. **限制**：GitHub 不支持按文件授权，本地钩子可被 `--no-verify` 绕过；违规以评审和回退为准。

---

# 1. 已经解决的问题

> 写法：问题本身 + 实现逻辑，简写。详细历史见 3.9 的版本线。

| # | 问题 | 实现逻辑（简写） | 验证 / 落点 |
|---|---|---|---|
| 1.1 | 需要一个不用装环境、组内同学能直接用的伪网页编辑器 | 纯静态 `index.html + css + js`，传统 script，无构建、无 ES module；编辑器/导出共用同一套组件 render | 双击 `打开网页工坊.cmd`；`md` 文件同目录 |
| 1.2 | 编辑器画布在 `file://` / 沙箱里不稳定，iframe 方案会报错 | 画布改为**同文档 Shadow DOM**：`#stage` attachShadow，`MD.PAGE_CSS + MD.EDITOR_CSS` 注入 shadow；不再用 iframe 画布 | `initCanvas`；`host.__md`；28/28 自检 |
| 1.3 | 需要一套可复用、可配置的组件系统 | 组件注册表 `MD.COMPONENTS`，每个组件含名称、分组、默认 props、字段 schema、`render(n)`、`regions(node)`；右侧属性面板由 schema 生成 | `js/components.js`；14 个组件 |
| 1.4 | 组件拖动/缩放容易把版式弄乱，且不同电脑显示不一致 | 去掉拖动、改宽、X/Y 输入、上移/下移/复制；宽度按类型固定；`MD.computeFlow` 按 x / w 分栏，页头置顶，组内按页面顺序纵向堆叠，间距 16；内容/展开列表变化后重排 | `computeFlow`、`reflow`；拖动测试位置不变 |
| 1.5 | 帖子卡需要快速增删 | 悬停帖子右下角出现“+ 增加 / 删除”；增加在当前帖子下方插入新帖，删除源帖子时连带删详情页；详情页里只显示“删除”，删的是引用 | `addPostAfter`、`deletePost`、`decoratePosts`；测试 3→4→3 |
| 1.6 | 之前评论/转发是独立页面，交互跳来跳去 | 合并进帖子：每张帖子有自己的 `commentList` / `repostList`；面板 `data-panel=comment/repost` 默认隐藏；点“转发/评论”在下方展开，再点收起；打开一个会收起另一个 | 组件 `postPanel`；运行时 `togglePanel`；试玩/导出测试 |
| 1.7 | 组件库名称太长、分组不能收起，找组件费劲 | 二级名称简化为“顶栏/帖子卡/…”，一级分组常显；点分组标题折叠/展开；搜索时自动展开有匹配项的分组；组件库底部有“插入到选中组件之后” | `buildPalette`、`bindPalette`；测试分组折叠 |
| 1.8 | 工具需要从“工坊”统一更名为“网页工坊”，并去掉 Demo 感 | 顶栏、标题、README、启动脚本统一为“网页工坊”；删除 `DEMO` 徽标；项目名改为“微界 · 交互界面”；剧情里的音乐 demo 改为“小样”；导出样例不再出现 Demo | 测试“去掉 Demo 标识”；样例无 `demo`/`DEMO` |
| 1.9 | 需要每张帖子有独立详情页，但不想维护两份数据 | 默认给 6 张帖子各建 1 个详情页；详情页里的 `post` 节点带 `refId` 引用源帖子；`MD.syncPostRefs(state)` 在渲染/导出前把源帖子的 `props/regionActions` 同步到引用节点；编辑器用 `findSourceNode` 把字段/列表/区域动作写回源帖子 | 测试“首页评论→详情页”“详情页正文→首页”；9 页 |
| 1.10 | 新增组件只能按栏目追加，不能插到当前选中组件后面 | 组件库底部复选框“插入到选中组件之后”；勾选且已选组件时，`addComponent` 把新节点插到选中节点索引 +1；不勾选仍按栏目追加 | 测试：选中发布框，勾选后加“文本”，确认索引在发布框后 |
| 1.11 | 原设计文档的红框只是给人认读，编辑器里画红框反而干扰 | 删除画布红框、红色选中边、顶栏“▣”按钮；交互区域只在右侧面板列出；玩家仍然只能点配置了动作的区域；“定位”只滚动不画框 | 测试 `.md-region-mark = 0`、无 `#btnMarks` |
| 1.12 | 页面标签提示“双击重命名”但双击没反应；页面多了需要排序 | 双击不靠浏览器 `dblclick`（首次点击会重建标签导致事件丢失），改成点击计时：同一标签 380ms 内点第二次就弹改名框；标签加 `draggable`，`dragstart/dragover/drop` 重排 `state.pages` 并重绘页面列表 | 测试改名“改名测试”、拖拽后顺序 `p3,p1,p4` |
| 1.13 | 编辑器效果需要原样导出成离线游戏 | `MD.Exporter.buildGameHTML` 先 `syncPostRefs`，再嵌入每页 HTML、`flow`、节点动作、区域动作、搜索关键词；运行时提供 `show/reflow/togglePanel/openSearch/openLightbox/run`，详情页 `···`、内联列表、搜索、图片放大都可用 | 导出样例 9 页；独立导出进详情页测试 |
| 1.14 | 改动多，需要能回归验证，不靠肉眼 | `dev/cdp-test.js` 用 Chrome CDP 自动点测；`dev/cdp-shots.js` 拍交付截图；当前 65/65 通过；样例导出约 195KB | 见 3.10 |
| 1.15 | 需要交付示例、截图、启动脚本和说明 | 生成 `示例导出-微界.html`；`效果图/` 13 张截图（含超话、富文本、分区）；`网页工坊使用手册.md`；`打开网页工坊.cmd`、`打开导出样例.cmd` | 文件清单见 3.1 |
| 1.16 | 帖子内容要能挂“超话”，点徽章进该超话自己的页面（与热搜分开） | 帖子字段 `supertopic`（超话名）+ `supertopicPage`（页面下拉）；正文渲染 `#名#` 徽章，`data-region="supertopic"`；字段填全自动写 `regionActions.supertopic = goto`，清空自动移除；新增「超话头」组件（名/简介/数据/关注按钮，`follow` 区域） | 65/65 |
| 1.17 | 超话标识要放在正文第一行，其他正文从第二行开始 | 帖子渲染拆成 `.wj-supertopic-line`（仅挂超话时）+ `.wj-post-body`；时间行只留时间；徽章区域与跳转动作不变；详情页/导出同构 | 65/65；截图 `截图-超话.png` |
| 1.18 | 帖子挂超话后要自动出现在对应超话页 | `MD.reconcileSupertopicPages(state)` 按帖子 `supertopicPage` 维护“自动卡片”（`autoSupertopic` 引用节点）：缺则补、取消/换页/删帖则移除，只动自动卡片；`ensureDetailPage` 与 `deletePost` 改为只认详情页/详情引用，避免误删超话页；导出前先协调 | 65/65；删帖不删超话页 |
| 1.19 | 正文要能改字重/字号/颜色/对齐/行高，且能只作用于选中片段 | `contentFormat: 'text' \| 'html'`（旧数据兼容）；双击正文或右侧「编辑正文」打开弹窗编辑器；行内用 `span style`、段落用 `div style`；保存前白名单净化（标签/属性/数值），详情页、超话页、导出共用同一渲染 | 65/65；含净化校验 |
| 1.20 | 现有内容要收进「微界」分区，并预留 OO / 噼哩噼哩 / 论坛 / 官网 | `state.sections`（5 个固定分区）+ `page.section`；分区条切换、页面栏按分区过滤、页面属性可改所属分区；`defaultProject` 与 `ensureDetailPage` 都写 section；旧工程读取时迁移并备份到 `...v4.bak`；空分区显示引导、页面栏只剩 `+` | 65/65；迁移用例；`截图-分区.png` |
| 1.21 | 不同分区的网页要能互相跳转，新分区也能先搭占位页 | 组件声明 `sections`：微界专属组件只在微界出现，通用/解谜所有分区可用；`goto`、搜索关键词、超话页面的页面下拉都按分区分组，可选任意分区页面；运行时按 pageId 跳转、不感知分区；跨分区跳转在试玩/导出都验证过 | 65/65；试玩与导出跨分区跳转 |
| 1.22 | 噼哩噼哩分区要按 `哔哩哔哩.docx` 的界面索引做组件 | 新增 16 个 B站专属组件（顶栏/空间头/标签栏/置顶视频/视频网格/合集块/空间侧栏/动态筛选/动态卡/视频信息/播放器/点赞投币栏/弹幕栏/创作团队/评论区/接下来播放），全部声明 `sections:['bili']`；B站色板与样式独立于微界；动态卡与评论区支持内联面板 | 83/83；`截图-噼哩空间.png` |
| 1.23 | 噼哩噼哩要有可玩页面，并接回官网分区 | 默认建 4 页：空间主页（置顶视频/投稿网格/合集/侧栏）、动态页（2 张动态卡）、视频页（播放器/创作团队/评论/接下来播放）、合集页；另在官网分区建「南城大学官网」占位页；学校→官网、创作团队/评论者→空间、置顶视频/视频卡→视频页 | 86/86；试玩与导出跨分区跳转 |
| 1.24 | 旧工程打开时看不到新增的噼哩示例页；非微界还残留旧占位文案 | 加载时按页面 id 补齐 `b_space / b_dynamic / b_video / b_collection / o_school`（`demoSeed` 只补一次）；清理非微界页面里“该分区暂时只有通用组件…”的旧文本（页面保留），清理前备份到 `.cleanup.bak`；新建非微界页面只写短提示 | 86/86；含清理/补齐用例 |
| 1.25 | 噼哩个人主页出现组件重叠（顶栏/横幅/标签栏与置顶视频、视频网格叠在一起） | 自动排版新增“通栏组”：页头或宽度 ≥ 页面 95% 的节点先按顺序堆叠；其余栏目的起点取 `max(原 y, 通栏底部)`；编辑器 `reflow` 与导出运行时都改为“先通栏、后各栏”两遍排布 | 87/87；新增“空间页通栏与下方栏目不重叠”用例 |
| 1.26 | 动态正文、动态的转发/评论条目、视频评论与楼中楼都要能富文本编辑 | 富文本弹窗从“只认帖子”改为「目标对象 + 字段」；每个条目各存 `contentFormat`；双击文字或右侧「编辑…」打开；楼中楼从「昵称：内容」文本行升级为结构化列表（昵称/内容/格式）；渲染统一走 `richTextHTML` | 113/113；`截图-动态富文本.png`、`截图-评论富文本.png` |
| 1.27 | 空间页合集块一排四个，与上方三列视频网格不齐 | `.bl-col-grid` 从 `repeat(4,1fr)` 改为 `repeat(3,1fr)`，卡片宽度与 `.bl-grid` 一致；默认 4 条合集排成 3 + 1 | 113/113；`截图-合集三列.png` |
| 1.28 | 标签栏搜索框是静态文字，不能搜当前账号的动态 | 空间标签栏加 `search` 区域 + `dynsearch` 动作（参数：目标动态页）；导出时生成动态正文索引 `dyn`；运行时输入关键词 → 跳动态页 → 命中卡保留、其余 `hidden` 并按原顺序重排 → 提示「找到 N 条动态」；空提交/「显示全部」/无命中恢复全部；`reflow` 跳过被隐藏节点 | 113/113；`截图-动态搜索.png` |
| 1.29 | 旧工程没有标签栏搜索动作，楼中楼还是文本行 | `MD.Store.upgradeBiliFeatures(state)`：幂等补齐 `biliSpaceTabs` 的 `search` 动作与文案，把 `biliComments` 的楼中楼字符串解析为数组；加载与导入工程时执行 | 113/113；升级用例 |
| 1.30 | 论坛分区要按《论坛》文档做成可玩的 3 类页面 + 公告 | 新增 5 页：论坛首页 / 最新发帖 / 帖子·打群架口号 / 帖子·二手吉他 / 停站公告；11 个论坛专属组件（顶栏、公告、分区、最新主题、面包屑、最新发帖列表、帖子标题、工具条、楼层、回复框、侧栏）；学校用「东方中学」，总页数 19 | 136/136；`截图-论坛首页.png` |
| 1.31 | 论坛要求登录后才能浏览帖子 | 论坛页全部加门禁：未登录时只显示顶栏 + 「请先登录后浏览帖子」，其余节点隐藏；账号 `20160529` / 密码 `moyan0529` 配在论坛顶栏属性；运行时 `forumlogin` 动作校验，成功后本次打开内全论坛可浏览（sessionStorage 记忆），错误提示 | 136/136；`截图-论坛登录.png` |
| 1.32 | 最新发帖要能按主题筛选、按最新/热门排序 | 最新发帖列表工具栏：`全部主题` 下拉（新人贴/热门/恋爱/二手/打听）+ 最新/热门切换；运行时按 `data-tag` 显隐、按 `data-replies` 重排，空结果显示提示；节点高度变化后重排 | 136/136；`截图-论坛筛选.png` |
| 1.33 | 主页/最新发帖的帖子标题、帖子页正文要能改字重 | 标题与楼层正文各加「字重：常规 / 加粗」字段，渲染为 `font-weight:700`；不引入其它富文本格式 | 136/136；三个字重用例 |
| 1.34 | 旧工程没有论坛页 | `seedForumPages(state)`：按 id 幂等补 5 页（`forumSeed` 只补一次），不动已有页面 | 136/136；补页用例 |
| 1.35 | 论坛顶栏没有横向占满，品牌被挤成竖排 | 根因：`addComponent` 只对旧 `header` 做通栏，其它组件一律 600 宽。改为按组件默认宽度放置，宽度 ≥ 页面 95% 的自动 `x=0,y=0,w=页面宽` 并置顶；顶栏类每页唯一；旧工程加载时 `repairFullWidthBlocks` 把 600 宽的顶栏/标题栏修成通栏 | 160/160；新增顶栏宽度与旧工程修复用例 |
| 1.36 | 最新发帖列表选中一条帖子后，右侧要直接对应到该帖的编辑栏 | 点画布上的帖子行时记录行号，右侧属性面板渲染后把该条 `<li>` 滚到视口并加 `.focus` 高亮；不改变其它组件的行为 | 160/160；`截图-帖子编辑定位.png` |
| 1.37 | 帖子跳转要在「页码」后直接设置，不想去交互区域手配 | 最新发帖条目的字段在 `pages` 后新增 `link`（可跳转）与 `targetPage`（跳转到）；改动时 `syncForumTopicAction` 自动写/删 `topic.N` 的 goto 动作；旧工程从已有动作回填这两个字段 | 160/160；取消/勾选/改页面用例 |
| 1.38 | OO 分区要按《OO》文档做登录 + 主界面 + 历史消息 | 2 页（登录 / 主界面）+ 4 组件（登录、标题栏、聊天窗、联系人栏）；登录校验账号 `3302253187` / 密码 `20030801dwtgqxzywl`，错误提示、正确进主界面；手机号登录 / 找回密码 / 自动登录置灰；直接打开主界面有门禁；聊天窗时钟展开历史弹层，按日期分组，`oo-date-select` 过滤某一天；旧工程 `seedOOPages` 补页（其中“主界面门禁”已由 1.39 取代） | 160/160；`截图-OO登录.png`、`截图-OO主界面.png`、`截图-OO历史.png` |
| 1.39 | OO 需要第二个账号与切换账号；试玩不该先看到门禁 | 新增初始账号「枯鹃野鹤。」，游戏开始时默认已登录（`ooAuthed=true`、sessionStorage `mdoo=initial`），无需密码；标题栏加「退出」（`oologout`）回登录页；登录页加「切换账号」面板（`oo-accounts`）：初始账号 `ooenter` 一键进入，目标账号 `ooselect` 填入后输密码；去掉 OO 主界面门禁；试玩 OO 主界面固定从 `o_login` 开始（`previewStartId`） | 180/180；`截图-OO登录.png`、`截图-OO切换账号.png` |
| 1.40 | 官网分区只有「南城大学」占位页，要按《音乐学院主页》做完整站点 | 9 页：主页（复用 `o_school`）/ 学校概况 / 机构设置 / 艺术实践 / 2026–2023 创作者比赛 / 404；6 个组件（官网顶栏、轮播、页标题、页签内容、时间线、附件表）；轮播箭头/圆点、概况/机构页签、艺术实践线索卡→比赛页、普通卡→404、顶栏返回噼哩；旧工程 `seedOfficialPages` 替换占位页并补 8 页 | 180/180；`截图-官网主页.png`、`截图-官网概况.png`、`截图-官网艺术实践.png`、`截图-官网比赛.png` |
| 1.41 | OO 初始账号在试玩里体验不到，试玩总是先落到登录页 | 去掉 `previewStartId` 对 `o_main → o_login` 的改写，试玩从当前页开始；OO 主界面默认已登录初始账号「枯鹃野鹤。」，标题栏「退出」后再从登录页切换账号 | 198/198；用例「试玩 OO 主界面直接以初始账号进入」 |
| 1.42 | OO 要有群消息空间（群列表 / 群聊 / 群成员 / 群历史） | 3 个组件（群列表 / 群聊 / 群成员栏）+ 4 个页面（群消息列表 + 捕梦网筹备组 / 高三（3）班 / 动画社 三个群聊页）；群公告可展开、群历史按日期过滤、点成员提示 @、群列表按条目跳转、标题栏「群聊」入口、会话栏补群会话；旧工程 `seedOOGroupPages` 补齐（幂等） | 198/198；`截图-OO群聊.png`（1.43 已合并群列表页） |
| 1.43 | 群不该单独列一页；群聊界面比右侧消息栏高，消息多了把页面撑长 | 删除「OO 群消息」页与「OO 群列表」组件；3 个群会话并入联系人栏（点群进群聊页），群聊页标题栏「消息」回主界面；`.oo-chat` / `.oo-contacts` / `.oo-group-members` 统一 660px，消息区 `overflow-y:auto` 内部滚动，群公告/历史在固定高度内展开；旧工程 `seedOOGroupPages` 升到 v2（删自动群列表页、搬群会话、换标题栏入口） | 209/209；用例「单聊高度与右侧联系人栏对齐」「群聊高度与群成员栏对齐、消息区内部滚动」 |
| 1.44 | 微界要账号密码，以及仅好友 / 仅粉丝 / 仅自己可见 | 新组件「微界登录」（账号登录单栏：去扫码、屏蔽验证码、删除微信登录；橙色按钮/下划线输入框/协议行）与「微界登录提示」；帖子字段 `visibility`，卡片顶部加标注栏（仅粉丝可见 / ◉ 好友圈 / 仅自己可见）；个人主页 p3 新增 3 条私密帖（不建详情页）；运行时 `weibologin` + `applyWeiboVisibility`：未登录隐藏私密帖与提示，登录后显示，顶栏入口变昵称 | 209/209；`截图-微界登录.png`、`截图-微界可见性.png` |
| 1.45 | 微界缺退出登录；私密帖的转发没有限制；切换账号按约定不做 | 个人主页头部新增 `logout` 区域「退出登录」按钮（`data-weibo-authed-only`，未登录时不渲染显示）；新动作 `weibologout`：清 `sessionStorage('mdweibo')`、`weiboAuthed=false`、回指定页（默认 p1），`show` 自动重算昵称/私密帖/提示；非公开帖（fans/friends/self）转发按钮加 `.wj-act-locked` 灰态，运行时 `toggle` 若为 `repost` 且所在节点带 `data-visibility` 只弹「仅 X 的内容不能转发」、不展开面板，评论不受限；旧工程 `upgradeWeiboFeatures()` 幂等补动作；默认不登录、只看公开内容 | 218/218；`截图-微界退出.png`、`截图-微界禁转发.png` |
| 1.46 | 顶栏「登录」点了没反应；未登录时「登录」和头像同时出现；未登录应为橙色药丸 | 顶栏右侧改成「用户区」：未登录只显示橙色药丸「登录」（`data-region=login` + `data-weibo-guest`），登录后药丸隐藏、显示昵称 + 头像（`data-weibo-authed-only`，昵称走 `data-weibo-user-name`；头像仍进个人主页）；`weiboSetUser()` 改为只写昵称、不再把药丸文案改成昵称；CSS 补 `[data-weibo-guest][hidden] / [data-weibo-authed-only][hidden]{display:none!important}` 防止被 `display` 规则盖掉；新增 `ensureWeiboLoginPage()`：旧工程缺 `w_login` 页时自动补登录页，并把顶栏/登录提示里指向**不存在页面**的登录跳转改回 `w_login`（幂等，加载与导入都跑）——这是「登录按不动」的根因 | 223/223；顶栏与登录截图重拍 |
| 1.47 | 未登录时也想点头像进主页（但不能看私密帖） | 头像改为**始终渲染**（去掉 `data-weibo-authed-only`），带 `data-weibo-avatar` + `data-user-src`（本人头像）+ `data-guest-src`（`GUEST_AVATAR` 灰色人形占位，内置 data URI）；运行时 `weiboSetUser()` 按登录态切换 `src` 并加/去 `.is-guest`（灰度）；顶栏字段新增 `guestAvatar`（可换图）；未登录点头像仍走 `goto p3` 进个人主页，个人主页按登录态隐藏 3 条私密帖、显示登录提示 | 223/223（改 3 条断言、链路含「未登录点头像进主页」） |
| 1.48 | 每次跑回归都要人工批准 Chrome，反复弹窗 | 新增 `跑回归.cmd` + `dev/run-regression.ps1`：自动找 Chrome/Edge 与 Node（PATH 找不到就用 DSH 自带 Node）、挑空闲端口 9310–9320、起无头 Chrome、跑 `cdp-test.js`、只关自己起的进程树、结果写 `dev/last-test.log` 并汇总「√ 全部通过 / × 有失败 N 项」。**回归改由使用者双击运行，agent 不再自己启动 Chrome**，因此不再反复申请沙箱权限 | 双击脚本实跑 223/223 通过 |

| 1.49 | 群聊页只有「聊窗 + 群成员」、单聊页只有「聊窗 + 联系人」，三块无法同屏（参考真 QQ） | 群聊页改成三栏同屏：`ooGroupChat` 520 + `ooGroupMembers` 200 + `ooContacts` 280（合计 1000，盖满页面）；3 个群页都加联系人栏，`conv.0`（牧星者）回单聊 `o_main`、`conv.1–3` 跳各群页；`ooContacts` 在宽 <320 时加 `.oo-contacts-narrow` 紧凑样式，成员栏/聊窗也做窄宽压缩；单聊页保持两栏（聊窗 + 联系人）；旧工程由 `seedOOGroupPages` 升到 v3（补联系人栏 + 重排三栏，幂等） | 229 项（**待跑**） |
| 1.50 | 上一版三栏（520/200/280）让联系人栏变窄、两页联系人栏内容不一致、群聊页顶栏多一个「消息」 | 群聊页回到「聊窗 620 + 联系人 380」（与单聊页同宽）；群成员栏改成可折叠抽屉（x=380 w=240，点聊天头部 👥 切换，oomembers 运行时动作，默认收起）；新增 syncOOContacts()：主界面联系人栏按「最近回复」倒序排，并同步到所有群聊页（渲染/导出/加载时都跑，编辑任一边都一致）；群聊页标题栏去掉 homeText/home；seedOOGroupPages 升 v4（删「消息」+ 重排 + 补联系人栏） | 232 项（**待跑**） |
| 1.51 | 群成员抽屉没有入口（点了没反应） | 根因：`members`（👥）动作只写进了新建默认工程，`seedOOGroupPages` 升级时没给旧工程的群聊窗补；修法：升 **v5**，幂等补 `ooGroupChat.regionActions.members = [{ type: 'oomembers' }]`；入口仍在聊天窗标题栏右侧、📢 左边的 👥；编辑器画布成员栏常显（设计态），抽屉只在试玩/导出里收起 | 232 项（**待跑**） |
| 1.52 | 群成员抽屉展开后关不掉 | 根因：抽屉从 y=48 起、宽 240，正好盖住群聊标题栏的 👥 按钮，点不到第二次；修法：运行时新增「点群聊空白处收起」——点击落在 `.oo-gchat` 内、且不在任何 `[data-region]` 或抽屉内部时收起抽屉并重排。（曾把 `.oo-chat-tools` 提到抽屉上层让 👥 可点，2026-12-06 02:15 用户认为太丑，**已撤掉**，只保留空白处收起） | 233 项（当时） |
| 1.53 | 回归报 3 处失败 | ① 真 bug：`syncOOContacts` 只把主界面会话按时间排序，却没重建主界面的 `conv.N` 动作，导致点会话跳错群（捕梦网→缺、高三→捕梦网页）；已补：排序后按名字重建主界面 conv 动作。② 旧断言「群聊高度与群成员栏对齐」按“成员栏常显”写死 → 改为“群聊与联系人等高 660、成员抽屉默认收起、消息区内部滚动”。③ 旧断言「标题栏消息回主界面」→ 改为“群聊页没有消息按钮 + 点联系人牧星者回主界面”。另：那次运行在点已删除的「消息」按钮处异常中断（无 RESULT 行） | 235 项（当时） |
| 1.54 | D2/D3/D4 落地（D1/D5 保持现状） | D2：详情页引用节点加 `sourcePage` + `regionActions.back`，帖子卡头部渲染 `← 返回原帖`（`upgradeDetailBackLinks` 幂等补旧工程，跳过超话自动卡片）。D3：`deletePost` 在详情页改为弹确认框（取消 / 只移除这页引用 / 删除源帖子），抽出 `removeDetailRef` 与 `deleteSourceNode`。D4：`renderTabs` 过滤 `d_*` 详情页，标签栏只剩主页面；详情页从右侧 `data-page-switch` 列表进入 | 239 项（**待跑**） |
| 1.55 | 跑回归时编辑器启动崩溃 / 返回原帖失效 / 4 条断言过期 | ① 建详情页时引用了循环外的 `p` → 启动即 `ReferenceError`（改用 `[p1,p3,p4].find` 求源页面）；② 详情页 `back` 动作被 `syncPostRefs` 用源帖子的 regionActions 覆盖（改为同步后按 `sourcePage` 重建）；③ 旧工程群升级断言仍期待「消息」按钮（改为期待无按钮）；④ 会话点击按整行文本匹配，误中预览里的「牧星者：…」（改为按 `.oo-conv-body b` 名字精确匹配）；⑤ 导出返回原帖断言写死「首页」，而 p1 已被改名测试改成别的名字（改为记录进入前标题）；⑥ 页面列表只在未选中组件时渲染，选中后就无法切详情页（改为始终渲染页面列表） | **239/239 通过（2026-12-06 03:00）** |
| 1.56 | OO 联系人栏未读角标点开不消失 | 运行时加 `ooRead`（按会话名记录已读）：进入某会话页（目标页）或点击任一 `conv.N` 都清掉该行角标，之后任何页面的联系人栏都不再显示它。作者侧未读数、导出样例的初始值不变 | 255 项（**待跑**） |
| 1.57 | 噼哩动态页缺空间头、合集页缺空间头与标签栏；同一账号两处数据不同步 | 默认工程两页补齐「顶栏 → 空间头 → 标签栏」；空间头/标签栏加 `props.space`（默认 `linwan`）作账号标识；`MD.syncBiliChrome(s, node)` 编辑即同步到同账号其他节点（标签栏「当前高亮」按页保留）；`ensureBiliSpaceChrome(s)` 幂等给旧工程补节点，只补动态页/合集页，视频详情页不动 | 255 项（**待跑**） |
| 1.58 | 页面只能新建/删除，不能复制；改名只能双击标签栏 | 新增 `duplicatePage`：深拷贝页面、节点 id 全部重生成、名称加「副本」去重、插在源页后面并切过去；详情页复制转独立普通页（去掉 `refId`/`detailRef`/返回原帖），避免一帖两详情页。标签栏右键与右侧页面列表「⋯」共用同一个菜单（重命名 / 复制 / 删除） | 255 项（**待跑**） |
| 1.59 | OO 联系人栏：改完试玩不同步、新增会话不显示且点空白丢失、↑↓ 没反应 | 根因是 `renderCanvas()` 每次重绘都调 `syncOOContacts`，用 `o_main` 覆盖所有 OO 页并按时间重排。改法：同步按 `props.account` 分组（只动同账号，不碰别的账号）；取消强制排序；改到编辑点触发（`setProp` 与列表增删移）；新增会话置顶；重建 `conv.N` 时先按会话名复用同页旧动作，保留手工配置；`seedOOGroupPages` 只补默认账号 | 262 项（**待跑**） |
| 1.60 | 属性面板输入框每敲一个字符就丢焦点（中文输入被打断） | 根因：1.59 在 `setProp` 的 `ooContacts` / `biliSpaceBanner` / `biliSpaceTabs` 分支里无条件 `renderInspector()`，每个 `input` 事件重建面板、换掉输入框。修法：`input` 事件传 `live=true`，钩子只在提交（`change`）时重绘；另加 `captureFieldFocus` / `restoreFieldFocus`，任何重绘后按 `data-path` 恢复焦点与光标，作为兜底 | 263 项（**待跑**） |
| 1.61 | ① OO 编辑区改了主控账号名，试玩还是旧名字；② 主界面点 🕘 消息记录无反应 | ① 运行时 `show()` 每次都用登录页的 `initialName` 覆盖标题栏「当前用户」和联系人栏「我的昵称」，把编辑成果吃掉；改为只在「目标账号」状态下覆盖，初始账号一律用页面自己写的名字；编辑器新增 `syncOOAccountName`，标题栏 / 登录页 / 联系人栏三处账号名联动。② 旧工程聊天窗缺 `history` 等动作键；新增 `ensureOOActions`，一次性补齐 `ooChat`/`ooGroupChat` 缺失的标准动作（不动已有配置） | 268 项（**待跑**） |
| 1.62 | 列表项不能单独配交互；OO 消息不能改颜色/字重 | ① 新增「列表项区域」：`getRegions` 在组件没有专门列表项区域时，按 `items` / 嵌套列表生成 `cell:<对象路径>`（如 `cell:items.2`、`cell:history.0.items.1`），运行时点击在 `[data-edit]`/`[data-img]` 上反查同一个键触发动作；`regionEl` 支持定位 `cell:` 键。② OO 单聊/群聊气泡与历史消息的 `text` 字段加 `rich: true`，渲染改 `richTextHTML(text, textFormat)`；`controlHTML` 的格式键改为按字段派生；历史消息用 `<div class="oo-h-text">` 避免 div 嵌在 p 里 | 272 项（**待跑**） |
| 1.63 | 交互方案改为「画布拾取」：列表项自动区域不符合预期 | 移除 1.62 的 `cell:` 自动区域与其运行时兜底，改为：节点新增 `customRegions`（key / label / path / hint）；`MD.renderNode` 渲染时把组件 HTML 解析成 DOM，按 path 给元素补 `data-region`（路径失效时用 tag + class + 文字前缀找唯一匹配并回写 path，找不到标 `_broken`）；编辑器「+ 拾取元素」进入拾取态（hover 虚线框、点击绑定、Esc 取消），面板支持重拾取/删除；详情页拾取写到源节点，随 `syncPostRefs` 复制给引用节点 | 277/277 通过（2026-12-08） |
| 1.64 | 页面菜单第二次打开会立刻消失：改名、复制详情页点了没反应 | 根因：`openPageMenu` 用 `document click {once:true}` 收菜单；菜单项点击里的 `stopPropagation` 让这个一次性监听永不触发、一直挂在 document 上，**下一次**打开菜单的点击冒泡到 document 就被它立刻关掉。改为 `pointerdown`（capture）+ 具名监听，`closePageMenu` 里显式移除。另修正回归断言：导出文件里页面 HTML 是 JSON 字符串，属性引号是 `\"`，原来找 `data-region="pick_` 永远不命中 | **277/277 通过（2026-12-08 00:32）** |
| 1.65 | 导出只有「整包单文件」一种，无法按页交付 | `exporter.js` 分层：`collect` 收工程 → `buildPayload` → 运行时 `game` / `file` / `single` 三模式共用；新增 `buildPageHTML`（起点页 + goto 可达闭包，仍单文件）、`buildBatchPlan`（每页一文件 + `_manifest.json`，goto 改写为同目录文件链接）、`writeBatch`（File System Access API 写 `html/`，不支持时降级下载）；导出按钮改为下拉菜单 + 页面勾选对话框；批量模式登录态优先 localStorage、不可用退回 sessionStorage；`buildGameHTML` 签名与行为不变（回归依赖） | **289/289 通过（2026-12-08 10:40）** |
| 1.66 | 没有「上线保护」：改代码可能悄悄改掉已导出网页的行为 | 新增 `dev/compat-check.js`（解析样例 payload，比对页面 / 节点 / 区域 key / 运行时常量函数；`--update` 重建）+ `dev/baseline/baseline.json`；`跑回归.cmd` 末尾自动跑兼容检查并计入退出码；`tools/git/pre-push` 增加导出网页归属（tonariyama / JasonJ578 全权，其他人只能改自己最后提交的网页），配 `tools/git/检查网页归属.ps1`；规则写入 0.9、`docs/协作约定.md`、`AGENTS.md` | **289/289 + 兼容检查通过** |
| 1.67 | 画布拾取会因计数变化 / 条件块 / 详情页结构差异而失效 | 记录改为「语义锚点」（tag + 稳定 class 集合 + `data-edit`/`data-img`/`data-panel` + 同签名兄弟序号）；解析顺序 锚点 → 旧 path → 归一化文字（去数字）→ 多候选不猜；渲染不再依赖绝对下标；加载 / 渲染 / 导出前跑 `MD.repairCustomRegions` 补锚点并落盘；重拾取到已有区域时明确拒绝（不再静默失效）；自定义区域落在折叠面板里自动展开；导出前提示失效 / 冲突数量 | **291/291 通过（2026-12-08）** |
| 1.68 | 兼容基线把随机 id 当成结构变化（详情页 `d_n_*` / 节点 id 每次导出都会变），回归误报「页面清单不一致」 | 指纹改为 id 无关：页面名 + 分区 + 有序节点类型 + 区域 key 集合 + 去 `data-node-id` / `pick_` 后的内容 hash；基线重建为 schema 2。以后只报真实结构 / 内容变化 | **兼容检查通过（2026-12-08）** |
| 1.69 | 空间侧栏没有账号标识：改侧栏 UID / 学校 / 公告不联动，旧工程也不会补 | `biliSpaceSidebar` 增加 `space` 字段（默认 `linwan`）；编辑器 `setProp` 的噼哩同步分支加入侧栏；`syncBiliChrome` 无 source 分支把侧栏加入默认迁移；标签栏字段原本已有，仅统一文案 | **294/294 通过（2026-12-08 22:50）** |
| 1.70 | 文本细节与示例 sample 收尾 | 用户按剧本补齐各页面正文 / OO 消息 / 群公告 / 官网栏目文案；重新导出 `示例导出-微界.html` 与 `html/` 下 7 个单页 HTML（含 `_manifest.json`）并提交 | **294/294 通过（2026-12-08 22:50）** |
| 1.71 | OO 群只能靠跳页切换；群历史「搜索」只是占位，不能按关键词过滤 | 群页联系人栏的群会话动作改为 `oogroupswitch`：运行时把群聊窗 / 成员栏原地替换成目标群的 HTML（页面、地址、联系人栏都不动），旧工程迁移把 `goto` 幂等改过来；动作面板加「群间切换（OO 群）」；群历史搜索框改成真 `<input>`，运行时按关键词 + 日期叠加过滤并显示空状态；群文件 / 群相册按用户决定不做；导出 payload 增加 `ooGroups`（样例约 +76KB） | **302/302 通过（2026-12-09）** |
| 1.72 | 微界帖子只有一层内容，不能展示「转发别人的帖子」 | `post` 新增「显示转发的原帖」：`fwOn` + 原帖头像/作者/认证/时间/超话/正文/媒体；媒体三选一（无 / 图片 / 视频，视频黑底 + 播放键 + 时长、不可播放）；内嵌卡片无交互区域、不生成原帖详情页、不显示原帖转评赞；编辑面板勾选后才展开原帖字段；渲染预留 `fwImages` 多图；示例把 p1「夜航星」改成转发林晚；旧帖输出不变 | **310/310 通过（2026-12-09）** |
| 1.73 | 搜索全站一套关键词：站在噼哩 A 账号的空间页能搜到 B 账号的内容，未登录也能搜到论坛/私密区，搜完没反馈原因 | 关键词行加三把锁（`section` 空=跟随目标页面分区 / `account` 空=跟随页面账号标识 / `loginOnly` 勾选框，论坛默认勾上）；页面设置加手填「账号标识」（空则从噼哩空间横幅/标签栏/侧栏的 `space` 读，读不到就不锁并在面板给提醒）；`MD.upgradeSearchKeywords` 在加载、默认工程、导出三处补默认值；导出 payload 增 `sections`、`pages[].account`，运行时 `kwState` 逐条判 `ok / skip / account / login`，对不上停在原地并给原因；搜索框标题跟分区走、弹窗只留输入框与按钮（不再列「试试：xxx」「当前账号：xxx」提示）、匹配改成双向包含（输半截也中）；「搜索我的微博」未登录直接拦 | **319/319 + 兼容检查通过（2026-12-11）** |

- 组件不能自由摆位/缩放；只能按栏目和“插入到选中之后”控制顺序。
- 跨栏目“插入到选中之后”仍按栏目流走；同栏目最直观。
- 详情页是单帖视图，不提供“+ 增加”；新增帖子回原页面。
- 详情页顶部 Logo 回首页，暂没有“返回原帖所在页”。
- 交互目前只有点击，没有悬停、输入校验、条件组合。
- 搜索是关键词包含匹配（双向：输半截也中），只认登记过的关键词，不是全文搜索；按分区 / 账号 / 登录状态区分可搜范围见 1.73。OO 的账号锁要页面填了「账号标识」才生效，噼哩没有账号标识的页（如纯视频页）这页不锁。
- 推荐 Chrome / Edge；Firefox 未实测。

---

# 2. 当前正在解决与计划内未解决的问题

## 2.1 超话（已完成，见 1.16；这里只留决策记录）

2026-12-02 确认的 6 个决策：

| # | 决策 |
|---|---|
| Q1 | 一条帖子只挂一个超话 |
| Q2 | 时间旁一个可点徽章（`#超话名#`），不写进正文 |
| Q3 | 超话与热搜不是一一对应：每个超话有自己的页面（如 A 超话页），热搜另走 `p4`；超话页用「+ 新建页面」手动建，拖入「超话头」 |
| Q4 | 发布框暂不加“发到超话”选择器 |
| Q5 | 默认工程所有帖子留空超话，需要时在右侧面板手动填 |
| Q6 | 详情页同样显示、可点，动作随源帖子同步 |

实现要点：`supertopic` / `supertopicPage` 两个字段；填全后自动写 `goto` 动作，清空自动移除；详情页引用由 `syncPostRefs` 复制；导出 `goto` 直接可用。

**2026-12-02 修订（已由 1.17–1.18 取代部分决策）**：

- Q2 的“时间旁徽章”改为“正文第一行徽章”，时间行不再显示；其余不变。
- Q3 补充：超话页不需要额外建映射，帖子选哪个页就自动出现在哪个页（完整帖子卡），不再需要手动放卡片。
- Q4/Q5/Q6 维持原决定。

---

## 2.2 5 个设计项（2026-12-06 02:50 已全部确认）

以下 5 项原为“待确认”，2026-12-06 已由用户拍板；D2/D3/D4 已实现（1.54），D1/D5 保持现状。

| # | 问题 | 选项 | 结论（2026-12-06） |
|---|---|---|---|
| D1 | 详情页入口 | A. 保持 `···`；B. 点整张帖子/标题也进；C. 两者都支持 | **A 保持 `···`**（不改） |
| D2 | 详情页回不去原帖 | A. 保持回首页；B. 加“返回原帖”按钮；C. 两者都要 | **B 已实现**：帖子卡头部加 `← 返回原帖`（`data-region=back`，`goto` 源页面） |
| D3 | 详情页删除语义 | A. 保持只移除引用；B. 删除源帖子；C. 弹确认让用户选 | **C 已实现**：删除弹确认框，三选项「取消 / 只移除这页引用 / 删除源帖子」 |
| D4 | 详情页占满页面栏 | A. 保持 9 个；B. 页面栏只显示主页面，详情页收进页面列表；C. 分组 | **B 已实现**：标签栏只放主页面（微界 4 个），详情页从右侧「页面列表」进入 |
| D5 | “插入到选中之后”跨栏目 | A. 保持；B. 加“插入到哪个栏目”的选择；C. 只允许同栏目插入 | **A 保持现状** |

---

## 2.3 分区后续（计划内，未开始）

- **各分区专属组件**：噼哩噼哩（16 组件 + 4 页 + 动态搜索）、论坛（11 组件 + 5 页 + 登录/筛选）、OO（6 组件 + 5 页 + 登录/历史/切换/群消息抽屉）、官网（6 组件 + 9 页 + 轮播/页签/时间线）已完成。
- **官网后续**：搜索页、招生培养/资源服务/学校章程栏目、真实新闻列表、附件下载。
- **OO 后续**：真实发送已作废（用户不需要玩家发消息）；仍缺：群间原地切换（现在 3 群 3 页靠联系人栏跳转）、群历史关键词搜索、群文件/群相册；目前消息是静态示例。
- **噼哩动态搜索后续**：命中关键词高亮、空结果页、搜索范围扩到评论/转发；目前只匹配动态正文，切页/刷新恢复全部。
- **论坛后续**：发帖/回复/引用接真实输入与数据、版块页、真实分页、标题支持部分文字加粗；目前发帖/回复只弹示例提示。
- **分区默认入口**：导出时目前从「当前页」或第一页开始；以后可给每个分区配一个默认入口页（例如官网 → 官网首页）。
- **分区内搜索**：微界搜索关键词已能指向任意分区页面；噼哩标签栏已能做“动态正文”过滤搜索，但还没有通用的“只在当前分区里搜”。2026-12-10 需求进一步明确为「不同分区 / 账号 / 状态可搜索的内容不同」，见 2.6 第 1 条。
- **分区增删/排序**：目前 5 个分区固定（微界 / OO / 噼哩噼哩 / 论坛 / 官网），暂不支持自定义新增或改名；需要时集中改 `MD.defaultSections()`。

## 2.4 2026-12-05 待办（按用户口述）

1. **微界退出登录 / 切换账号**：已完成退出登录（1.45）；**切换账号按 2026-12-05 15:20 的决定不做**——默认不登录、只看公开内容，登录指定账号后只在该账号个人主页看非公开内容。
2. **私密帖的评论 / 转发权限**：已完成（1.45）——所有非公开帖禁转发、评论保留。
3. **OO 群消息真实化**：**真实发送 / 历史写入已作废**（用户 2026-12-06 00:47 明确“OO 不需要主控玩家发消息”）；剩余：群间原地切换、按关键词搜群历史、群文件/群相册。
4. **上线后保护约定（暂缓落规则）**：待基本功能无 bug、可打包上线后，新增并执行“此后一旦有组件或功能需要增加、调整或删除，要保障不能影响已经做好的网页的正常功能体验”。目前先只记入未解决，等功能基本齐备后再提醒落成置顶规则。
5. **已完成（留作记录）**：OO 初始账号试玩、OO 群消息空间、群入口整合与聊天高度、微界登录与可见性、微界退出登录与非公开帖禁转发、OO 布局调整与成员抽屉，见 1.41–1.52。
6. **【上线后必验】微界详情页变动**（2026-12-06 记）——上线后按这四条逐项确认：
   - [ ] 标签栏只有 4 个主页面标签（首页 / 主页 / 热搜 / 微界登录），6 个详情页只在右侧「页面列表」里；
   - [ ] 进任一详情页，帖子卡头部有「← 返回原帖」，点它回到这张帖子原来所在的页面（首页/个人主页/热搜）；
   - [ ] 详情页点帖子「删除」先弹确认框，三个按钮都能用：取消不删、只移除这页引用、删除源帖子（连带详情页）；
   - [ ] 导出文件（示例导出-微界.html）在浏览器里点「返回原帖」也能正常回去；截图更新后再补一遍截图对照。

## 2.5 2026-12-07 用户新需求（已完成，见 1.56–1.58）

1. **OO 角标**：所有账号联系人栏的未读角标，玩家点进该聊天窗口后自动消失。
2. **噼哩空间外壳**：动态页在顶栏与空间标签栏之间加空间头；合集页在顶栏与视频网格之间加空间头 + 空间标签栏；同账号的空间头 / 标签栏数据与个人主页同步，标签栏高亮各页保留。
3. **页面栏**：上部页面栏与右侧页面列表都支持复制、重命名；详情页复制后转为独立普通页。

待办：跑一遍回归确认 255 项（回归会顺带重生成 `示例导出-微界.html`）。

## 2.6 2026-12-10 收工：未解决问题

> 已完成（2026-12-10）：**工坊已上线，开启正式工作**。

1. **页面地址栏直达（开发 + 上线）**：工坊内每个页面已有 `url` 字段（如 `weijie/index.html`），但目前试玩/导出里不能通过浏览器地址栏直接打开或搜索指定页面；需要设计地址格式（如 `?page=p1` / `#p1` / 直接路径），兼容整包单文件与批量多文件两种导出，并上线。
2. **OO / 详情页截图重拍**：`效果图/截图-OO群聊.png`、`截图-OO主界面.png` 还是 12/5 旧宽栏版本；详情页截图也要按 D2/D3/D4 后的界面重拍。
3. **【上线后必验】微界详情页**：D2 返回原帖 / D3 删除确认三选项 / D4 标签栏只留 4 个主页面，只过了自动回归，上线后按 2.4 第 6 条逐项验。
4. **画布拾取的剩余边界**：语义锚点已解决计数变化 / 条件块 / 详情页差异；仍可能失效的只有「两条内容完全相同的列表项被增删 / 重排」或元素被删除（面板标红，点「重拾取」）。
5. **2.3 分区后续**（官网 / 噼哩动态搜索 / 论坛 / 分区通用能力）仍按计划内未开始。
6. **搜索三把锁的收尾**：机制已在 1.73 落地，但数据还没喂满——噼哩 `b_chidi_video` 这类没有账号标识的页今天不锁（编辑器有提醒）；OO 页面还没标账号，所以 OO 的账号锁暂时不会真的拦人；要给 OO 与这些页补锁，就在页面设置里填「账号标识」。

> 已移出：294/294 回归与兼容检查（2026-12-08 22:50）、文本填充与 sample（1.70）、导出底层改造（1.65）、上线保护约定（0.9）、画布拾取语义锚点（1.67）、兼容检查随机 id 误报（1.68）、OO 群间原地切换与群历史关键词搜索（1.71）、转发帖（1.72）、工坊上线开启正式工作（2026-12-10）、搜索框按分区/账号/登录状态区分（1.73，2026-12-11）。<br>
> 按用户决定不做：OO 群文件 / 群相册（2026-12-09）。

---

# 3. 项目架构

## 3.1 目录树

```text
missdream-studio/
├─ index.html                 编辑器入口、顶栏、页面栏、组件库、属性面板、画布容器
├─ 打开网页工坊.cmd          双击启动编辑器
├─ 打开导出样例.cmd          双击打开导出样例
├─ 跑回归.cmd                双击跑全部自动回归（起无头 Chrome → 319 项 → 关 Chrome → 写日志）
├─ 示例导出-微界.html        当前导出样例（33 页：微界 10 + OO 5 + 噼哩 4 + 论坛 5 + 官网 9，单文件）
├─ 网页工坊使用手册.md                  使用者说明
├─ Ai开发日志.md             本文档（原名 20261130.md → 20261203-0103.md → 20261204-0100.md → 20261205-0020.md → 20261205-0100.md → 20261205-0110.md → 20261205-1615.md → 20261205-2255.md → 20261205-2355.md → 20261206-0045.md → 20261206-0055.md → 20261206-0120.md → 20261206-0135.md → 20261206-0150.md → 20261206-0205.md → 20261206-0215.md → 20261206-0230.md → 20261206-0245.md → 20261206-0305.md → 20261206-0315.md → 当前名）
├─ css/
│  └─ app.css                 编辑器外壳样式（深色工作台、组件库、属性面板、页面栏）
├─ js/
│  ├─ page-css.js             页面 CSS（PAGE_CSS）、编辑器标注/帖子工具（EDITOR_CSS）、游戏弹层（GAME_CSS）
│  ├─ components.js           56 个组件注册表（微界 13 + 噼哩 16 + 论坛 11 + OO 6 + 官网 6）、渲染、交互区域、computeFlow、syncPostRefs、超话协调、富文本净化/渲染/纯文本化
│  ├─ store.js                默认工程（3 主 + 6 详情 + 微界登录 + OO 5 + 噼哩 4 + 论坛 5 + 官网 9）、localStorage 持久化、makeNode、旧工程升级/补页/通栏修复
│  ├─ exporter.js             三种导出（整包 / 单页闭包 / 批量多文件 + manifest）、统一运行时（show/toggle/search/dynsearch/forumlogin/oologin/lightbox/reflow）
│  └─ editor.js               编辑器主逻辑（画布、选中、属性、帖子工具、详情页、页面栏、通用富文本弹窗、试玩）
├─ html/                      导出产物：每页一个 HTML + _manifest.json（说明见该目录 README；生成物，不手改）
├─ dev/
│  ├─ cdp-test.js             Chrome CDP 自动点测（319 项）
│  ├─ compat-check.js         兼容基线检查（不依赖浏览器；回归末尾自动跑）
│  ├─ baseline/               基线指纹（baseline.json + README）
│  ├─ run-regression.ps1      一键回归：找 Chrome/Node → 起无头 Chrome → 跑 cdp-test → 兼容检查 → 关 Chrome → 写日志
│  └─ cdp-shots.js            交付截图脚本
└─ 效果图/
   ├─ 截图-编辑器.png
   ├─ 截图-详情页.png
   ├─ 截图-帖子工具.png
   ├─ 截图-帖子评论.png
   ├─ 截图-个人主页.png
   ├─ 截图-试玩评论.png
   ├─ 截图-导出游戏.png
   ├─ 截图-导出详情页.png
   ├─ 截图-超话.png
   ├─ 截图-超话-page.png
   ├─ 截图-富文本.png
   ├─ 截图-分区.png
   ├─ 截图-分区-空.png
   ├─ 截图-噼哩空间.png
   ├─ 截图-噼哩动态.png
   ├─ 截图-噼哩视频.png
   ├─ 截图-合集三列.png
   ├─ 截图-动态富文本.png
   ├─ 截图-动态搜索.png
   ├─ 截图-评论富文本.png
   ├─ 截图-论坛首页.png
   ├─ 截图-论坛最新发帖.png
   ├─ 截图-论坛帖子页.png
   ├─ 截图-论坛登录.png
   ├─ 截图-论坛筛选.png
   ├─ 截图-帖子编辑定位.png
   ├─ 截图-OO登录.png
   ├─ 截图-OO主界面.png
   ├─ 截图-OO历史.png
   ├─ 截图-OO切换账号.png
   ├─ 截图-OO群聊.png
   ├─ 截图-微界登录.png
   ├─ 截图-微界可见性.png
   ├─ 截图-微界退出.png
   ├─ 截图-微界禁转发.png
   ├─ 截图-官网主页.png
   ├─ 截图-官网概况.png
   ├─ 截图-官网艺术实践.png
   └─ 截图-官网比赛.png

## 3.2 文件职责

| 文件 | 职责 | 关键点 |
|---|---|---|
| `index.html` | 外壳结构 | 顶栏、分区条、页面栏、`#stage`、`#palList`、`#inspector`、试玩/导出按钮 |
| `js/page-css.js` | 页面视觉 | `PAGE_CSS` 给编辑器和导出共用；`EDITOR_CSS` 只给编辑器；`GAME_CSS` 只给游戏 |
| `js/components.js` | 组件系统 | 56 个组件：微界 13 + 噼哩 16 + 论坛 11 + OO 6 + 官网 6；`MD.COMPONENTS`、`MD.GROUPS`、`MD.renderNode/renderPage`、`MD.computeFlow`、`MD.syncPostRefs`、`MD.reconcileSupertopicPages`、`MD.sanitizeRichHTML`、`MD.richTextHTML`、`MD.plainText`；组件用 `sections` 声明所属分区 |
| `js/store.js` | 数据与持久化 | `KEY=missdream.studio.project.v4`、`defaultProject()`（微界 10 + OO 5 + 噼哩 4 + 论坛 5 + 官网 9）、`defaultSections()`、`migrate()`、`upgradeBiliFeatures()`、`seedForumPages()`、`seedOOPages()`、`seedOOGroupPages()`、`seedOfficialPages()`、`repairFullWidthBlocks()`、`upgradeForumTopicLinks()`、`upgradeWeiboFeatures()`、`load/saveSoon/saveNow`、`MD.makeNode` |
| `js/exporter.js` | 导出 | `buildGameHTML(state,startId)`；先超话协调再同步；嵌入 pages（含 section）/flow/actions/regions/keywords/dyn/forum/oo；运行时字符串；分区用于论坛门禁与 OO 账号 |
| `js/editor.js` | 编辑 | Shadow DOM 画布、选中/区域、属性面板、帖子工具、详情页、分区条与页面过滤、通用富文本弹窗、帖子行定位、试玩；`applyPostPanels` 对任意 `data-panel` 组件通用 |
| `dev/cdp-test.js` | 回归 | 277 项自动点测；需要 Chrome 远程调试端口 |
| `dev/run-regression.ps1` | 一键回归 | 自动找 Chrome/Node、起无头 Chrome、跑 cdp-test、关 Chrome、写 `dev/last-test.log`；不传 `-NoPause` 时跑完等回车 |
| `dev/cdp-shots.js` | 截图 | 编辑器/详情页/帖子工具/内联评论/个人主页/试玩/导出 |

## 3.3 数据模型

```js
state = {
  version: 4,
  name: '微界 · 交互界面',
  width: 1000,
  sections: [ { id: 'weijie', name: '微界', slug: 'weijie' }, ... ],  // 固定 5 个
  activeSection: 'weijie',
  pages: [page...],
  activePage: 'p1',
  searchKeywords: [{ keys: ['捕梦网','捕梦','新歌'], page: 'p4', label: '热搜：捕梦网' }, ...],
  savedAt: 1234567890
}

page = {
  id: 'p1' | 'p3' | 'p4' | 'd_<sourcePostId>' | 'p_xxx',
  section: 'weijie' | 'oo' | 'bili' | 'forum' | 'official',
  name: '首页',
  url: 'weijie/index.html',
  background: '#f2f3f5',
  nodes: [node...]
}

node = {
  id: 'n_xxx',
  type: 'header' | 'post' | 'trending' | ...,
  x: 140, y: 80, w: 600, h: 56,        // h 仅 hotspot 等需要
  props: { ... },                      // 由组件 defaults + 覆盖
  actions: [],                         // 节点级动作（目前较少）
  regionActions: {                     // 区域级动作
    detail: [{ type: 'goto', page: 'd_n_xxx' }],
    repost: [{ type: 'toggle', panel: 'repost' }],
    comment: [{ type: 'toggle', panel: 'comment' }]
  },
  refId: 'n_sourcePost',               // 引用节点才有
  detailRef: true,                     // 详情页引用
  autoSupertopic: true,                // 超话页自动卡片（系统维护，不可手动删）
  openPanel: 'comment'                 // 详情页引用默认展开评论
}

postProps = {
  avatar, name, time, content, image,
  reposts, comments, likes, verified,
  visibility: 'public' | 'fans' | 'friends' | 'self',   // 可见范围（新增）
  supertopic, supertopicPage,          // 超话：名称 + 跳转页面 id（都可空）
  contentFormat,                       // 'text'（默认，换行渲染）| 'html'（富文本）
  commentList: [postItem],             // 评论条目
  repostList:  [postItem],             // 转发条目
}
// 可见性：public 不登录也可见；fans/friends/self 只在登录当前账号的个人主页显示
// 渲染：非 public 时帖子卡顶部加标注栏（仅粉丝可见 / ◉ 好友圈 / 仅自己可见），节点带 data-visibility
// 非公开帖的转发按钮额外带 .wj-act-locked：运行时点转发只提示「仅 X 的内容不能转发」，不展开列表

profileHeader.props = {
  cover, avatar, name, verified, bio, location, followers, following, posts,
  tabs, active, searchPlaceholder, logoutText,
}
// 区域：searchMine（搜索我的微博）、logout（退出登录；按钮带 data-weibo-authed-only，未登录时不显示）

header（微界顶栏）.props = { logo, nav, active, search, loginText, userName, guestAvatar, avatar }
// 右侧「用户区」两种状态：
//   未登录：橙色药丸「登录」（data-region=login, data-weibo-guest）+ 灰色访客头像（.is-guest，src=data-guest-src）
//   已登录：昵称（data-weibo-user-name, data-weibo-authed-only）+ 本人头像（src=data-user-src，去掉 .is-guest）
// 头像在两种状态下都渲染且都绑 goto p3 —— 未登录也能进个人主页，只是私密帖按登录态隐藏
// 顶栏登录要点：goto 目标页必须存在，否则运行时静默不跳（旧工程由 ensureWeiboLoginPage 补页/修动作）

weiboLogin.props = {
  brand, accountTab: '账号登录', phoneTab: '验证码登录（屏蔽）',
  account: 'linwan', password: 'linwan0523', userName: '林晚',
  accountLabel: '手机号或邮箱', passwordLabel: '密码',
  forgotText, loginText, agreeText, termsText, privacyText, backText
}
// 登录区域：login: weibologin(page)；phoneTab: toast（已屏蔽）；forgot/terms/privacy: toast；back: goto
// 扫码登录与微信登录已删除，只保留账号登录单栏

weiboLoginTip.props = { text, note, buttonText }
// 个人主页顶部登录提示；登录后由运行时隐藏（节点带 data-weibo-guest）

// 退出登录（1.45）：区域 logout 配动作 weibologout，参数 page（默认 p1）
// 运行时 weiboLogout：清 sessionStorage('mdweibo') → show(page)，昵称/私密帖/提示/按钮一起重算

postItem = { avatar, name, time, content, contentFormat, likes }
// 单条评论/转发也有自己的 contentFormat，避免整帖一个格式

biliComment = {
  avatar, name, level, pinned,
  content, contentFormat,              // 主评论富文本
  date, likes, replyCount,
  replies: [replyItem],                // 楼中楼：结构化数组（旧工程由「昵称：内容」文本行自动升级）
  image
}
replyItem = { name, content, contentFormat }

// 空间标签栏的搜索动作（默认工程两页都配）：
biliSpaceTabs.regionActions.search = [{ type: 'dynsearch', page: 'b_dynamic' }]
// biliSpaceTabs.props.search = '搜索视频、动态'（搜索框文案，可改）

forumHeader.props = {
  site, sub, nav, active,
  account: '20160529', password: 'moyan0529',   // 登录校验用，可在属性面板改
  userPlaceholder, passPlaceholder, loginText, registerText
}

forumTopic = {
  title, weight: '400' | '700',        // 标题字重
  tag: '新人贴' | '热门' | '恋爱' | '二手' | '打听',
  author, replies, views, lastAuthor, lastTime, pages,
  link: true | false,                   // 可跳转
  targetPage                            // 跳转到（有 link + targetPage 才有 goto 动作）
}

forumFloor.props = {
  no, host, avatar, author, level, time,
  text,                                 // 正文纯文本
  weight: '400' | '700',                // 正文字重
  signature, quote
}

// 论坛页 page.section = 'forum'，导出时用于登录门禁
// 论坛顶栏登录区域：forumHeader.regionActions.login = [{ type: 'forumlogin' }]

ooLogin.props = {
  brand, account: '3302253187', password: '20030801dwtgqxzywl',
  initialName: '枯鹃野鹤。', targetName: '牧星者',
  userPlaceholder, passPlaceholder, tabAccount, tabPhone, forgot,
  autoLogin, remember, loginText, agreement,
  switchText, accountsTitle, initialLabel, targetLabel, enterText, selectText
}
// OO 登录区域：
// login: oologin(page)   // 校验目标账号密码
// switch / accClose: toggle(panel=accounts)
// useInitial: ooenter(page)   // 初始账号，无需密码
// useTarget: ooselect         // 把目标账号填进输入框
// 标题栏 logout: oologout     // 退出并回登录页
// OO 页 page.section = 'oo'；默认登录初始账号；主界面无门禁；试玩从当前页开始（不再强制回登录页）

ooChat.props = {
  title, myAvatar, friendAvatar, inputPlaceholder, sendText, closeText,
  historyTitle, historySearch, dateLabel,
  items: [ { kind: 'time|text|image|file', side: 'other|me', time, text, image, fileName, fileMeta } ],
  history: [ { date: '2026/11/16', items: [ { time, name, text } ] } ]
}
// 历史按钮：ooChat.regionActions.history = [{ type: 'toggle', panel: 'history' }]

ooTitlebar.props = { brand, title, user, status, homeText: '消息', logoutText }
// 群聊页：homeText='消息' + ooTitlebar.regionActions.home = goto o_main；其他 OO 页 homeText 留空（按钮不渲染）

ooGroupChat.props = {
  title, groupNo, memberCount, announce,
  myAvatar, inputPlaceholder, sendText, closeText,
  historyTitle, historySearch, dateLabel,
  items: [ { kind: 'time|text|image|file', side: 'other|me', name, role, time, text, image, fileName, fileMeta } ],
  history: [ { date, items: [ { time, name, text } ] } ]
}
// 群公告：ooGroupChat.regionActions.announce = toggle(panel=announce)
// 群历史：history / historyClose = toggle(panel=history)；日期过滤复用运行时 oo-date-select
// 固定高度 660px（与右侧群成员栏同高），消息区内部滚动

ooGroupMembers.props = {
  groupAvatar, groupName, groupNo, count, intro, announce, allText,
  members: [ { avatar, name, role, sign } ]
}
// all / announce / member.N 都是可配区域，默认配 toast

// 群入口：群会话写在 ooContacts.props.items 里（捕梦网筹备组 / 高三（3）班 / 动画社），
// ooContacts.regionActions['conv.N'] = [{ type: 'goto', page }]；不再有独立的群列表页/组件

musicHeader.props = { welcome, siteName: '南城大学', sub: '音乐学院', nav, active, backText }
musicHero.props = { slides: [ { image, caption } ] }        // 轮播内置切换
musicPageTitle.props = { title, parent }
musicTabs.props = { interactive, showPanels, tabs: [ { label, title, text, image } ] }
musicTimeline.props = { items: [ { date, year, title, excerpt, image, clue, targetPage } ] }
musicAttachments.props = { year, title, subtitle, items: [ { name, date, note } ] }
// 官网页 page.section = 'official'；o_school 为主页；线索卡正常玩走 goto，普通卡 goto m_404
```

**单一数据源规则**：

- 首页/个人主页/热搜词条里的帖子是**源帖子**，没有 `refId`。
- 详情页里的帖子是**引用**，`refId = 源帖子.id`，`openPanel = 'comment'`。
- `MD.syncPostRefs(state)`：渲染/导出前，把所有 `refId` 节点的 `props`、`regionActions` 从源帖子复制过来。
- 编辑器 `findSourceNode(node)`：选中详情页引用时，字段/列表/区域动作都写回源帖子。
- 所以两种编辑模式不会各改一份。
- 富文本的通用写法：目标对象 + 字段名；格式存到「字段名 + Format」（如 `content` → `contentFormat`），帖子和列表条目共用同一套弹窗。

## 3.4 编辑与渲染链路

```text
MD.Store.load()
  └─ defaultProject() 或 localStorage(v4)
       ↓
initCanvas(): #stage.attachShadow
  └─ shadow.innerHTML = PAGE_CSS + EDITOR_CSS + #md-root
       ↓
renderCanvas()
  ├─ 当前分区没有页面 → renderEmptySection()（空分区引导）
  ├─ MD.reconcileSupertopicPages(state) // 按 supertopicPage 维护超话页自动卡片
  ├─ MD.syncPostRefs(state)         // 详情页/超话页引用从源帖子同步
  ├─ root.innerHTML = MD.renderPage(activePage)
  ├─ decoratePosts()                // 悬停 + 增加/删除（引用只显示删除，自动卡片不显示）
  ├─ applyPostPanels()              // 编辑器里展开当前选中帖子的评论/转发
  └─ reflow()                       // MD.computeFlow 重排 + 页面高度
       ↓
选中组件：
  onCanvasDown → selectNode
    ├─ updateSelection()            // 橙色选择框
    ├─ renderInspector()            // 源帖子内容 + 交互区域
    └─ rAF(reflow)
```

**编辑器关键函数**（`js/editor.js`）：

| 函数 | 作用 |
|---|---|
| `renderCanvas` | 渲染当前页；协调超话卡片；同步引用 |
| `decoratePosts` | 给帖子加悬停工具；引用帖子不显示“+ 增加”，自动卡片不显示任何按钮 |
| `applyPostPanels` | 根据选中区域/详情页 `openPanel` 控制评论/转发面板 |
| `addPostAfter` / `deletePost` | 增删源帖子；自动增删详情页；删引用只移除引用 |
| `ensureDetailPage` | 给新帖子建详情页，写入 `detail` 动作 |
| `addComponent` | 组件库添加；支持“插入到选中之后”；详情页阻止加帖子 |
| `renderInspector` / `nodeInspectorHTML` | 字段/区域面板；引用帖子用源帖子数据 |
| `setProp` / `setActField` / add/del list | 写回 `selectedContentNode()`（源帖子）；列表支持嵌套路径（楼中楼） |
| `startInlineEdit` | 双击文字/头像/图片直接改；引用节点写源帖子 |
| `openRichEditor(target, field, label)` | 通用富文本弹窗：写目标对象字段 + 「字段名Format」；帖子/动态/评论/转发/楼中楼共用 |
| `resolveListTarget` / `addListItem` / `delListItem` / `moveListItem` | 按路径解析列表（含嵌套），楼中楼可逐条增删/上下移 |
| `renderSectionBar` / `switchSection` | 分区条渲染与切换；切分区后页面栏、组件库、画布一起刷新 |
| `pageOptionsHTML` | 页面下拉（goto / 搜索 / 动态搜索 / 超话页面）按分区分组，跨分区可选 |
| `renderEmptySection` | 空分区画布引导；页面栏只剩 `+` |
| `bindTabs` | 页面标签双击改名、拖拽排序（分区内） |
| `exportGame` | 调用导出器下载单文件 |
| `openPreview` | 试玩 iframe；区域点击/内联列表/搜索/放大 |

## 3.5 导出与运行时

```text
buildGameHTML(state, startId)
  ├─ MD.reconcileSupertopicPages(state)   // 导出前补齐超话页卡片
  ├─ MD.syncPostRefs(state)
  ├─ 遍历 pages：
  │    ├─ pages[id] = { name, section, width, bg, html: MD.renderPage(p), flow: MD.computeFlow(p) }
  │    ├─ dyn[pageId] = [{ id, text }]    // 动态卡正文（MD.plainText 去标签）供动态搜索
  │    ├─ forum = { account, password }   // 第一个论坛顶栏的登录校验信息
  │    ├─ oo = { account, password, initialName, targetName, loginPage, mainPage }  // 第一个 OO 登录组件的账号信息
  │    ├─ weibo = { account, password, userName, loginPage, targetPage }  // 第一个微界登录组件的账号信息
  │    └─ actions/regions 收集每个节点的动作
  ├─ payload = JSON.stringify({ pages, actions, regions, keywords, dyn, forum, oo, weibo, start })
  └─ 嵌入 runtime 字符串 → 单个 HTML
```

运行时能力：

| 能力 | 说明 |
|---|---|
| `show(id)` | 切页；设置 HTML/宽度/背景/标题；`reflow` + `forumGate` + `markHot` + `weiboSetUser` + `applyWeiboVisibility` |
| `reflow()` | 用 `flow` 重排；跳过 `hidden` 节点（动态搜索/论坛门禁/私密帖过滤后不留空位）；页面高度自适应 |
| `run(action, regionEl)` | `goto / toast / setVar / search / dynsearch / forumlogin / oologin / ooenter / ooselect / oologout / weibologin / lightbox / toggle` |
| `togglePanel` | 打开一个面板并收起同帖另一个；重新排版 |
| `openSearch` | 关键词包含匹配；命中 `keywords` 跳页；无结果提示 |
| `openDynSearch(action)` | 只搜动态正文：跳目标动态页 → 命中卡保留、其余隐藏并重排 → toast「找到 N 条动态」；空提交/「显示全部」/无命中恢复全部 |
| `forumGate(page)` | 论坛页未登录时隐藏除顶栏外的节点，插入「请先登录后浏览帖子」；已登录或非论坛页直接返回 |
| `forumLogin()` | 读顶栏账号/密码与 `D.forum` 比对；成功置 `forumAuthed`（sessionStorage），重渲染解锁；失败 toast |
| `filterTopics(select)` | 按行 `data-tag` 显隐；空结果显示「没有符合条件的帖子」 |
| `sortTopics(el)` | `data-fm-sort=hot` 按 `data-replies` 降序；latest 按 `data-order` 恢复原序 |
| `ooLogin(action)` | 读 `.oo-user/.oo-pass` 与 `D.oo` 比对；成功置 `ooAuthed/ooAccount=target`（sessionStorage）并 `show` 目标页；失败 toast |
| `ooEnterInitial(action)` | 初始账号一键进入：置 `ooAuthed/ooAccount=initial`，直接 `show` 主界面，并把标题栏/联系人昵称改成 `initialName` |
| `ooSelectTarget()` | 把目标账号填进账号框、收起账号面板、聚焦密码框 |
| `ooLogout()` | 退出：`ooAuthed=false`、session 记 `none`，回 `loginPage` |
| `weiboLogin(action)` | 读 `.wj-user/.wj-pass` 与 `D.weibo` 比对；成功置 `weiboAuthed`（sessionStorage `mdweibo=1`）并 `show` 目标页；失败 toast |
| `weiboSetUser()` | 把 `[data-weibo-user-name]`（顶栏昵称）写成当前账号昵称；药丸/头像的显隐由 `applyWeiboVisibility` 负责 |
| `weiboLogout(action)` | 退出：清 `sessionStorage('mdweibo')`、`weiboAuthed=false`，toast「已退出登录」，`show(action.page || 'p1')` |
| `applyWeiboVisibility()` | 未登录：隐藏 `[data-visibility]` 私密帖、显示 `[data-weibo-guest]` 提示、隐藏 `[data-weibo-authed-only]`（退出按钮）；登录后反向；隐藏后重排 |
| `filterOOHistory(select)` | 历史弹层按 `data-date` 显隐日期分组；「全部日期」恢复 |
| `musicCarousel(el)` | 轮播左右箭头/圆点切换 `.mc-slide` 与 `.mc-dot` |
| `musicTab(el)` | 页签切换 `.mc-tab` 与 `.mc-panel`，切完重新排版 |
| `openLightbox` | 图片放大；Esc/遮罩关闭 |
| `markHot` | 给配置了动作的区域加 `md-hot`（可点光标/键盘） |

**注意**：导出里的“详情页”不是运行时新生成的，它就是 `state.pages` 里的一个普通页面；`···` 的 `goto` 指向它。

**OO 群消息没有单独运行时动作**：群会话在联系人栏用 `goto`，群公告 / 群历史用 `toggle`，发送与点成员用 `toast`；群历史的日期过滤复用 `.oo-date-select` + `filterOOHistory`。

**微界可见性**：私密帖在节点上带 `data-visibility`，登录提示节点带 `data-weibo-guest`，退出按钮带 `data-weibo-authed-only`；`applyWeiboVisibility` 只按“是否登录”判断，不区分好友/粉丝关系列表。

**非公开帖禁转发**：`run()` 里 `toggle` 且 `panel==='repost'` 时，先找 `regionEl.closest('[data-visibility]')`；找到（即非公开帖）就不调 `togglePanel`，只 toast「仅粉丝可见 / 好友圈 / 仅自己可见 + 的内容不能转发」。评论（`panel==='comment'`）不受影响。

## 3.6 交互区域与动作

### 组件清单（56 个）

| 分组 | 组件 |
|---|---|
| 微界 | 顶栏、左侧导航、发布框、信息流标签、帖子卡、评论列表、热搜榜、个人主页头部、感兴趣的人、热搜词条头、超话头、微界登录、微界登录提示 |
| OO | OO 登录、OO 标题栏、OO 聊天窗、OO 联系人栏、OO 群聊、OO 群成员栏 |
| 噼哩噼哩 | 噼哩顶栏、空间头、空间标签栏、置顶视频、视频网格、合集块、空间侧栏、动态筛选、动态卡、视频信息、播放器、点赞投币栏、弹幕栏、创作团队、评论区、接下来播放 |
| 论坛 | 论坛顶栏、停站公告、论坛分区、最新主题、面包屑、最新发帖列表、帖子标题、帖子工具条、楼层、回复框、论坛侧栏 |
| 官网 | 官网顶栏、首页轮播、页标题、页签内容、艺术实践时间线、比赛附件表 |
| 通用 | 文本、图片、按钮 / 链接 |
| 解谜 | 隐藏热点 |

组件通过 `regions(node)` 暴露区域，运行时/编辑器只认 `regionActions` 里有动作的区域。

**分区归属**：微界专属（13）、噼哩专属（16）、论坛专属（11）、OO 专属（6）、官网专属（6）用 `sections` 声明；文本、图片、按钮、隐藏热点不声明，所有分区可用。组件库按当前分区过滤，切分区时自动重建。

| 组件 | 区域 |
|---|---|
| 顶栏 | `logo` / `search` / `login`（登录药丸，未登录时显示）/ `avatar`（头像，始终显示；未登录为灰访客图，点击进个人主页） |
| 帖子卡 | `detail`（`···`）/ `repost` / `comment` / `image`（有配图时）/ `supertopic`（挂了超话时） |
| 微界登录 | `login` / `phoneTab`（屏蔽）/ `forgot` / `terms` / `privacy` / `back` |
| 微界登录提示 | `login` |
| 热搜榜 | `item.N` |
| 个人主页头部 | `searchMine` / `logout`（退出登录，登录后显示） |
| 超话头 | `follow`（关注按钮） |
| 噼哩顶栏 | `logo` / `search` / `upload` / `avatar` |
| 空间标签栏 | `tab.home` / `tab.dynamic` / `tab.videos` / `tab.collections` / `tab.favorites` / `search`（动态搜索） |
| 置顶视频 | `cover` |
| 视频网格 | `video.N` |
| 合集块 | `more` / `playAll` / `item.N` |
| 空间侧栏 | `school`（官网）/ `live` |
| 动态卡 | `avatar` / `repost` / `comment` |
| 播放器 | `player` |
| 点赞投币栏 | `like` / `coin` / `fav` / `share` |
| 弹幕栏 | `send` / `settings` |
| 创作团队 | `creator.N` |
| 评论区 | `avatar.N` / `image.N` / `replies.N` |
| 接下来播放 | `video.N` |
| 论坛顶栏 | `logo` / `login` / `register` |
| 停站公告 | `notice`（整块） |
| 论坛分区 | `board.N`（「最新发帖」进列表） |
| 最新主题 | `topic.N` |
| 面包屑 | `crumb.N` |
| 最新发帖列表 | `topic.N`（筛选/排序由运行时 `fm-filter-select` 与 `data-fm-sort` 处理） |
| 帖子工具条 | `post` / `back` / `next` |
| 楼层 | `avatar` / `reply` / `quote` |
| 回复框 | `submit` / `login` |
| 论坛侧栏 | `related.N` |
| OO 登录 | `login` / `phoneTab` / `forgot` / `switch` / `useInitial` / `useTarget` / `accClose` / `terms` / `privacy` |
| OO 标题栏 | `avatar` / `home`（消息，群聊页用）/ `logout` / `win.min` / `win.max` / `win.close` |
| OO 聊天窗 | `call` / `video` / `history` / `historyClose` / `more` / `send` / `close` |
| OO 联系人栏 | `me` / `search` / `conv.N`（含 3 个群会话） |
| OO 群聊 | `announce` / `history` / `historyClose` / `more` / `send` / `close` |
| OO 群成员栏 | `all` / `announce` / `member.N` |
| 官网顶栏 | `home` / `about` / `org` / `practice` / `back` / `search` |
| 首页轮播 | 无 region（箭头/圆点内置 `data-mc-*`） |
| 页标题 | `home`（面包屑首页） |
| 页签内容 | 无 region（页签内置 `data-mc-tab`） |
| 艺术实践时间线 | `card.N` |
| 比赛附件表 | 无 region |
| 图片 | `image` |
| 按钮/链接 | `button` |
| 隐藏热点 | 节点级 actions（无区域） |

动作类型：

| 类型 | 参数 | 用途 |
|---|---|---|
| `goto` | `page` | 跳页面；详情页/头像/Logo/热搜都用它 |
| `toast` | `text` | 弹提示 |
| `setVar` | `name/value/text` | 记录变量（目前简单） |
| `search` | `scope: all/mine` | 打开搜索层（微界关键词搜索） |
| `dynsearch` | `page` | 打开动态搜索；命中后只显示目标动态页里的相关卡片 |
| `forumlogin` | 无 | 校验论坛顶栏账号密码；成功后解锁论坛，失败提示 |
| `oologin` | `page` | 校验 OO 登录页账号密码；成功后进入目标页，失败提示 |
| `ooenter` | `page` | 初始账号一键进入，不需要密码 |
| `ooselect` | 无 | 把目标账号填进登录框 |
| `oologout` | 无 | 退出当前 OO 账号，回登录页 |
| `weibologin` | `page` | 校验微界登录页账号密码；成功后进入目标页（个人主页），失败提示 |
| `weibologout` | `page` | 退出微界账号：清 session、隐藏非公开内容、回目标页（默认首页） |
| `lightbox` | 无 | 图片放大 |
| `toggle` | `panel: comment/repost/replies.N/history` | 展开/收起内联列表或 OO 历史弹层 |

## 3.7 详情页与数据同步

```text
源帖子（p1/p3/p4，无 refId）
   │  ensureDetailPage() / defaultProject()
   ▼
详情页 d_<sourceId>
   └─ post 节点：refId = sourceId, openPanel = 'comment'
        props/regionActions 由 MD.syncPostRefs 从源帖子复制
```

- 默认 6 张源帖子：p1 三张、p3 一张、p4 两张。
- 详情页默认展开评论；点“转发”切转发；再点收起。
- 详情页顶部 Logo 回首页；目前没有“返回原帖”。
- 详情页删引用：`deletePost` 检测 `node.refId`，只从当前页移除节点。
- 删源帖子：`deletePost` 删除源节点，删除 `d_` 详情页，并移除其他页上的自动卡片；**不删超话页**。
- 新增帖子：`ensureDetailPage` 建详情页，并在源帖子 `regionActions.detail` 写 `goto`。
- 超话页自动卡片：`autoSupertopic` 引用节点，随帖子 `supertopicPage` 增删；不可手动删，取消超话即可移除。
- 分区：详情页与超话卡片都继承源页面/目标页面的 `page.section`；跨分区（例如噼哩噼哩页面的按钮跳到微界首页）由 `goto` 直接按 pageId 完成。

## 3.8 自动排版

`MD.computeFlow(page)`：

1. **通栏组**：`type === 'header'` 或宽度 ≥ 页面宽度 95% 的节点单独成组，`start = 0`，组内按节点顺序从 0 堆叠。
2. 其余节点按 `Math.round(x/10) + '|' + Math.round(w/10)` 分组（左栏/主栏/右栏）。
3. 每组 `start` 取组内最小 `y`；实际排布时取 `max(start, 通栏组底部)`，避免顶栏/横幅/标签栏这类通栏把下方栏目压住。
4. 组内按 `page.nodes` 顺序纵向堆叠，间距 `gap = 16`。
5. 编辑器 `reflow` 与导出运行时都按“先通栏、后各栏”两遍排布；导出运行时用同一份 `flow`。
6. 导出运行时的动态搜索会给未命中的动态节点加 `hidden`；`reflow` 跳过 `hidden` 节点，所以保留下来的卡片依次紧排、不留空位。

约束：宽度不改；组件高度变化（文字、图片、展开列表）后必须重排；通栏永远在顶部，下方各栏不得早于通栏底部开始。

## 3.9 版本线（按会话阶段）

> 这里的 v1–v4 是会话阶段，不严格等于代码里的 `state.version`；当前代码 `state.version = 4`。

| 阶段 | 主要变化 |
|---|---|
| 阶段 1 | 确定“离线伪网页编辑器”；搭静态编辑器、组件注册表、Shadow DOM 画布、单文件导出 |
| 阶段 2 | 5 页交互 Demo；红框交互索引；消防通道/向日葵/网暴/热搜/评论/转发等页面 |
| 阶段 3 | 工具更名“网页工坊”；组件锁定 + 自动纵向排版；帖子悬停增删；评论/转发内联；组件库简化；3 页 |
| 阶段 4 | 每帖独立详情页 + 双模式同步；插入到选中之后；去掉红框；页面标签双击改名/拖拽排序；去掉 Demo；9 页；28/28 自检 |
| 阶段 5 | 帖子超话：`supertopic` / `supertopicPage` 字段、时间旁可点徽章、自动 `goto` 动作；「超话头」组件；详情页同步；39/39 自检 |
| 阶段 6 | 徽章移到正文第一行；超话页自动绑定完整帖子卡（`reconcileSupertopicPages`）；正文富文本（弹窗编辑器、选中片段、白名单净化）；52/52 自检 |
| 阶段 7 | 分区架构：`sections` + `page.section`、分区条与页面过滤、空分区引导、组件库按分区隔离、跨分区 `goto`/搜索/导出；旧工程迁移与备份；65/65 自检 |
| 阶段 8 | 噼哩噼哩：16 个 B站专属组件、4 个示例页 + 官网占位页；空间/动态/视频/合集交互与跨分区跳转；83/83 自检 |
| 阶段 9 | 旧工程补齐噼哩示例页（`seedDemoPages`，只补一次）+ 清理非微界占位文案 + 新页短提示；86/86 自检 |
| 阶段 10 | 通栏排版修复：顶栏/横幅/标签栏先叠，下方各栏不早于通栏底部；空间页不再重叠；87/87 自检 |
| 阶段 11 | 噼哩细化：动态/评论/转发/楼中楼富文本（通用弹窗 + 条目 `contentFormat` + 楼中楼结构化）；合集块一排三个；标签栏动态搜索（`dynsearch` + 动态正文索引 + 过滤重排）；旧工程升级；113/113 自检 |
| 阶段 12 | 论坛分区：5 页 + 11 组件；登录门禁（`forumlogin` + 页面 section + sessionStorage）；最新发帖主题筛选/热门排序；标题/正文字重；旧工程 `seedForumPages`；136/136 自检 |
| 阶段 13 | OO 分区：2 页 + 4 组件；登录校验（`oologin`）、OO 主界面门禁、历史消息弹层与日期过滤；`seedOOPages`；同时修复顶栏通栏（`addComponent` + `repairFullWidthBlocks`）与最新发帖行编辑定位/可跳转字段；160/160 自检 |
| 阶段 14 | 官网分区：9 页 + 6 组件；轮播、页签、艺术实践时间线→比赛/404、比赛附件表；OO 双账号（初始账号、切换账号、退出、试玩固定登录页）；`seedOfficialPages`；180/180 自检 |
| 阶段 15 | OO 初始账号试玩修复（`previewStartId` 不再强制回登录页）；OO 群消息空间：群聊 / 群成员栏 + 群列表页与 3 个群聊页、群公告展开、群历史日期过滤、成员 @ 提示、`seedOOGroupPages`；198/198 自检 |
| 阶段 16 | 群入口整合：删「OO 群消息」页与群列表组件，3 个群会话并入联系人栏，群聊页标题栏「消息」回主界面；单聊/群聊/联系人栏/群成员栏统一 660px，消息区内部滚动；旧工程升级 `seedOOGroupPages` v2；209/209 自检 |
| 阶段 17 | 微界登录与可见性：账号登录单栏（去扫码、屏蔽验证码、删除微信登录）、顶栏登录入口、个人主页登录提示；帖子 `visibility` 与顶部标注栏；私密帖不建详情页；运行时 `weibologin` + `applyWeiboVisibility`；209/209 自检 |
| 阶段 18 | 微界可见性收尾：个人主页头部 `logout` 区域 + `weibologout` 运行时（清 session、回首页）；`applyWeiboVisibility` 同步 `[data-weibo-authed-only]`；非公开帖统一禁转发（`wj-act-locked` + `run()` 拦截，评论保留）；`upgradeWeiboFeatures` 升级旧工程；218/218 自检 |
| 阶段 19 | 顶栏双态修正：未登录只显示橙色药丸「登录」，登录后显示昵称 + 头像；`weiboSetUser` 改为只写昵称；`hidden` 被 `display` 覆盖的问题用 `!important` 兜底；新增 `ensureWeiboLoginPage`（旧工程补 `w_login` 页 + 修失效登录跳转，解决「登录按不动」）；223/223 自检 |
| 阶段 20 | 未登录也能进主页：头像改为始终渲染，带 `data-user-src` / `data-guest-src`（灰色人形占位 `GUEST_AVATAR`），运行时按登录态换 `src` 并切换 `.is-guest` 灰度；顶栏新增 `guestAvatar` 字段可换图；未登录点头像进个人主页、私密帖仍隐藏；223/223 自检（改断言，不增项） |
| 阶段 21 | OO 群聊页三栏同屏：群聊 520 + 群成员 200 + 联系人 280（合计 1000）；联系人栏窄宽加 `.oo-contacts-narrow`，成员/聊窗同步压缩；群页 `conv.0` 回单聊、`conv.1–3` 跳群页；单聊页保持两栏；`seedOOGroupPages` 升 v3（补联系人栏 + 重排）；229/229 自检 |
| 阶段 22 | OO 群聊页布局回调：聊窗 620 + 联系人 380（同单聊）、群成员抽屉 240（👥 开关，默认收起）、删顶栏「消息」；syncOOContacts 统一两页联系人栏并按回复时间倒序；seed 升 v4；232 项自检 |
| 阶段 23 | 修抽屉入口：`seedOOGroupPages` 升 v5 幂等补群聊窗 `members` 动作；文档注明画布常显 vs 试玩抽屉 |
| 阶段 24 | 修抽屉关不掉：工具区 z-index 提到抽屉之上；新增「点群聊空白处收起」监听 |
| 阶段 25 | 修回归失败：主界面 conv 动作按排序重建（真 bug）；两条旧断言改成抽屉/无消息的新形态 |
| 阶段 26 | D2/D3/D4 落地：详情页返回原帖、删除确认弹层、标签栏收起详情页；`upgradeDetailBackLinks` 升级旧工程 |

## 3.10 自动测试

`dev/cdp-test.js`（Chrome CDP）当前 277 项：

| 组 | 检查 |
|---|---|
| 结构（9） | 初始渲染、10 个微界页面标签、33 页、首页 9 组件、无启动错误、无 Demo、无红框、二级名称“顶栏”、详情页标签存在 |
| 导出（1） | 生成 33 页样例，含 `flow` / `togglePanel` / 详情页名 |
| 详情同步（4） | 找到源/详情、详情默认展开评论、首页评论→详情页、详情页正文→首页 |
| 页面栏（2） | 双击改名“改名测试”、拖拽顺序 `p3,p1,p4` |
| 插入（1） | 选中发布框 + 勾选开关 + 加文本，索引在发布框后 |
| 帖子增删（2） | 加帖子 3/14→4/15；删帖子回到 3/14 |
| 试玩（6） | 打开预览、正文不跳、评论展开、`···` 进详情页、详情页评论展开、详情页正文同步 |
| 超话与富文本（24） | 新建超话页、超话头、字段写入、自动 `goto`、徽章首行、时间行无徽章、自动卡片、清空后卡片移除、重挂恢复、第二帖进页、删帖不删页；富文本弹窗、保存 HTML、选区字重/字号/颜色、段落对齐/行高、画布/卡片/详情页同步、导出含格式、徽章可点与超话页卡片 |
| 分区（16） | 5 个分区、页面归属、分区条、页面列表分组、OO 分区 5 页、组件库隔离、OO 分区建页、短提示、通用组件、跨分区 `goto`、旧工程迁移、占位文案清理、示例页补齐且只补一次、试玩跨分区、导出跨分区 |
| 噼哩噼哩（19） | 4 个默认页、页面栏跟随、16 个专属组件、空间页组件与跳转、通栏与下方栏目不重叠、动态卡面板、评论图/楼中楼/评论者、试玩置顶视频、学校→官网→返回、视频页楼中楼与创作者、动态评论、导出跨分区 |
| 噼哩细化（26） | 合集一排三个且与视频网格同宽；动态正文/评论/转发富文本（弹窗、标题、保存、画布/面板渲染）；视频评论与楼中楼富文本；楼中楼结构化；两个标签栏的动态搜索动作；旧工程补动作/楼中楼升级；试玩搜索只显示命中、提示条数、清空恢复、无命中恢复；导出含动作与索引、保留富文本、合集三列 |
| 论坛（23） | 5 个默认页、11 个专属组件、首页 5 组件与账号密码；未登录门禁/隐藏、错误密码、正确解锁；最新发帖入口；二手筛选、热门排序、清空后热门第一；帖子页 3 层与楼主；返回列表；停站公告正文；最新发帖/主页标题字重、帖子正文字重；旧工程补 5 页且只补一次；导出含门禁/筛选/样式；独立导出未登录门禁与登录解锁 |
| 论坛修复（5） | 组件库新增顶栏自动通栏、旧工程 600 宽顶栏修复、选中帖子行定位编辑栏、可跳转字段顺序、旧工程回填/取消/勾选/改页面动作同步 |
| OO（24） | 登录、主界面、3 个群聊页；6 组件；登录页账号/动作；错误登录、正确进主界面；目标昵称；三栏与历史默认收起；时钟展开、日期过滤、恢复全部、关闭；发送提示；退出→登录；切换面板；初始账号一键进入；试玩主界面直接以初始账号进入；补页；导出含登录/切换；导出默认初始账号→退出→切换回初始；群在联系人栏且指向群聊页；单聊/群聊高度对齐并可滚动；群聊页名/成员/公告收起；公告展开；群历史日期过滤；成员 @ 提示；群聊发送；标题栏「消息」回主界面；动画社群聊；`seedOOGroupPages` 升级只跑一次；导出里联系人栏进群聊 |
| OO 布局 v4（10） | 群页 = 聊窗 620 + 联系人 380 + 成员抽屉 240 且顶栏无「消息」；单聊页仍两栏；两页联系人栏内容一致并按回复时间倒序（首条为捕梦网筹备组）；群页点群/牧星者跳转正确（按名字匹配）；旧工程升 v5（补联系人 + 补成员动作 + 删「消息」+ 重排，幂等）；试玩聊窗与联系人等高 660、抽屉默认收起；点 👥 展开并显示成员；再点收起；点群聊空白处也能收起；点联系人里的群可切页 |
| 微界登录与可见性（12） | 登录页与账号配置；3 条私密帖与可见范围；只有公开帖有详情入口；顶栏登录入口；未登录隐藏私密帖且公开帖可见；错误密码；登录成功回个人主页；可见范围标注；登录提示在登录后隐藏；导出未登录隐藏私密帖、登录后显示 |
| 微界可见性收尾（9） | 个人主页头部配置 `weibologout` 动作；登录后显示「退出登录」按钮；3 条非公开帖转发按钮 `.wj-act-locked`；点转发只提示不展开；点退出回首页 + 清 `mdweibo` + 昵称回「登录」；退出后私密帖与按钮一起隐藏（含 computed display）；导出未登录隐藏退出按钮 / 登录后显示；导出里非公开帖点转发不展开 |
| 微界顶栏双态（5） | 未登录顶栏为「橙色药丸 + 灰色访客头像（`.is-guest`、src 为内置 svg）」，登录后药丸隐藏、头像换回本人（去掉 `.is-guest`）且昵称=林晚（试玩 + 导出各一组）；未登录点头像进个人主页且 3 条私密帖仍隐藏；旧工程缺 `w_login` 页时自动补页并把顶栏登录跳转修成 `w_login`（幂等） |
| 详情页 D2/D3/D4（3） | 详情页帖子卡有「← 返回原帖」入口；详情页点删除先弹确认（3 个选项），取消后帖子仍在；导出里点「返回原帖」回到首页 |
| 官网（11） | 9 个页面、6 个组件；主页结构/导航动作/5 张轮播；轮播切换；导航进概况；页签切内容；艺术实践；线索卡→2026 比赛页（3 行附件）；非线索卡→404；404 返回首页；返回噼哩；旧工程占位页升级并补 9 页；导出含轮播/时间线 |
| 独立导出（3） | 首页 3 帖、进详情页、详情页评论展开 |

> 分组数字以实际脚本为准；`RESULT OK total=239` 是当前基线。

`dev/cdp-shots.js`：拍编辑器、详情页、帖子工具、内联评论、个人主页、试玩、导出截图。

## 3.11 已知边界

- 组件位置/宽度锁定；不能自由摆位/缩放。
- 自动排版按栏目纵向堆叠；非常规布局要拆栏目。
- 交互只有点击。
- 跨栏目“插入到选中之后”仍按栏目流。
- 详情页是单帖视图；新增帖子回原页面。
- 详情页 Logo 回首页；没有返回原帖按钮。
- 6 个详情页都在页面栏；页面栏可横向滚动。
- 搜索是包含匹配，个人主页/全站共用关键词。
- 推荐 Chrome/Edge；Firefox 未实测。
- 一条帖子只挂一个超话；多超话需要改数组模型（方案 C）。
- 超话页要手动新建（`+ 新建页面` + 「超话头」）；默认工程不含超话页。
- 超话徽章要“超话名 + 超话页面”都填才可点；只填名字时只显示、不可点。
- 超话页与热搜词条页是两套，互不影响；热搜仍走 `p4`。
- 超话页的自动卡片由系统维护，不能在页面上手动删除；取消帖子超话即移除。
- 富文本只做字重/字号/颜色/对齐/行高五项，没有字体种类、斜体、下划线、缩进、列表。
- 对齐与行高按段落生效（选中哪段作用于哪段）；字重/字号/颜色可作用于任意选中的文字。
- 富文本保存为 HTML 片段，旧纯文本数据保持兼容；首次保存富文本后 `contentFormat` 变为 `html`。
- 富文本覆盖：帖子正文、动态正文、帖子/动态的评论与转发条目、视频主评论、楼中楼；组件标题/简介/弹幕等其它文字仍是纯文本。
- 动态搜索只匹配动态正文，不搜索昵称、日期、评论、转发或视频；切换页面或刷新后恢复全部，不保留筛选状态。
- 合集块一排三个；默认 4 条合集排成 3 + 1，最后一条单独换行。
- 分区固定 5 个（微界 / OO / 噼哩噼哩 / 论坛 / 官网），暂不支持新增、改名、拖动排序。
- 微界 / OO / 噼哩 / 论坛组件只在各自分区出现；通用/解谜组件所有分区可用。
- 新增顶栏/标题栏（微界顶栏、噼哩顶栏、论坛顶栏、OO 标题栏）自动整页宽并置顶，每页只能有一个；旧工程 600 宽的顶栏会在加载时由 `repairFullWidthBlocks` 修复。
- 最新发帖的「可跳转 / 跳转到」在条目字段里，勾选后自动维护 `topic.N` 的 goto 动作；取消勾选会删除动作，改页面会更新动作。
- 噼哩噼哩默认 4 页：空间主页 / 动态 / 视频 / 合集；顶栏导航、右侧工具是静态文本，只有 Logo/搜索/投稿/头像配了动作。
- 视频播放器是静态示意（黑底 + 播放图标 + 控制条），不播放真实视频；点赞/投币/收藏/转发/弹幕只弹提示。
- 评论楼中楼是结构化列表（昵称 / 内容 / 格式），只支持一层回复；旧工程的「昵称：内容」文本行在加载时自动升级（`upgradeBiliFeatures`）。
- 论坛默认 5 页：首页 / 最新发帖 / 帖子·打群架口号 / 帖子·二手吉他 / 停站公告；登录状态只在同一次打开内有效，关闭标签页/重新打开导出文件会重置。
- 论坛的筛选与排序只在试玩/导出里可操作；筛选按标签匹配，热门按回复数排序；编辑器画布是静态预览。
- 论坛只有 2 个普通帖子页，列表里的其它标题也指向这两页；发帖/回复/引用只弹提示，不写入数据。
- 论坛标题和正文字重只有「常规 / 加粗」两档，不支持部分文字加粗或颜色/字号等其它格式；首页公告块与公告页是两份数据。
- OO 默认 5 页：登录 / 主界面 / 群聊·捕梦网筹备组 / 群聊·高三（3）班 / 群聊·动画社；游戏开始时默认登录初始账号「枯鹃野鹤。」，不需要密码；登录状态只在同一次打开内有效，关闭标签页/重新打开导出文件会重置。
- OO 的目标账号是 `3302253187` / `20030801dwtgqxzywl`；退出后可从「切换账号」选初始账号一键回到主界面。
- OO 手机号登录、找回密码、自动登录是置灰演示；协议勾选不参与校验；试玩从当前页开始，主界面不再有整页门禁。
- 群成员抽屉：点标题栏 👥 展开；抽屉打开时会盖住 👥 图标，此时**点群聊空白处（消息区等非按钮区域）收起**；点 📢/🕘/⋯ 或抽屉内部不会误关。
- OO 只有 1 个单聊会话和 1 组单聊历史；3 个群会话直接列在联系人栏里（不再有独立群列表页/组件），点群进对应群聊页。
- 群消息：3 个群各有一页，每页与单聊页同构——聊窗 620 + 联系人 380；群成员是点聊天头部 👥 展开的抽屉（240 宽，覆盖在聊窗右侧，默认收起）；点联系人里的群切到对应群页，点「牧星者」回单聊；群历史在聊天头部时钟展开；群聊页标题栏**没有**「消息」按钮，回主界面走联系人栏。
- 单聊页仍是两栏（聊窗 620 + 联系人 380），没有群成员栏，因为单聊没有成员概念。
- 窄宽三栏做了紧凑处理（联系人栏 <320 自动加 `.oo-contacts-narrow`；成员头像 24px、聊窗内边距压缩），字过多时按省略号截断，不再撑破栏宽。
- 群发送、群成员 @、群公告查看都是示例提示/展开，不写入数据；群多时若要一页切换所有群，需要运行时重渲染（暂未做）。
- 单聊、群聊、联系人栏、群成员栏统一 660px 高，消息超长时在消息区内部滚动（鼠标滚轮），不再把页面撑长。
- 微界默认 10 页（3 主 + 6 详情 + 微界登录）；登录页只保留账号登录单栏，扫码登录与微信登录已删除，验证码登录点击提示「已屏蔽」。
- 微界账号 `linwan` / 密码 `linwan0523`（在「微界登录」组件属性里改）；登录态存 sessionStorage，关标签页重置。
- 可见范围只按“是否登录当前账号”判断，不区分好友/粉丝关系；私密帖只在登录后的个人主页出现，详情页不生成（避免绕过）。
- 非公开帖（仅粉丝 / 仅好友 / 仅自己）不能转发：点转发只弹「仅 X 的内容不能转发」，不展开列表；评论不受限。是统一限制，不做好友/粉丝名单判定。
- 退出登录入口在**个人主页头部右侧**（`logout` 区域），登录后才显示；退出会清 `mdweibo` 并回首页。顶栏昵称点击仍是「回登录页」，不等于退出。
- 切换账号不做：退出后重新输入账号即可换号；当前只有 1 个演示账号 `linwan`。
- 未登录时顶栏是「橙色药丸 + 灰色人形访客头像」，**未登录也能点头像进个人主页**，只是 3 条私密帖仍隐藏、顶部显示登录提示；登录后药丸消失、头像换成本人并显示昵称。
- 头像在画布与运行时都始终渲染（画布显示本人头像方便换图，试玩/导出未登录时换成灰色访客图）。
- 编辑器画布是**设计态**：点区域只选中/定位，不执行跳转与互动（登录、转发、退出都如此）；要在「试玩」或导出文件里验。画布里药丸、昵称、头像会同时出现，属设计态刻意行为，不是 bug。
- 旧工程若缺「微界登录」页（`w_login`），打开/导入时由 `ensureWeiboLoginPage` 自动补页，并把顶栏、登录提示里指向不存在页面的登录跳转改回 `w_login`；否则点「登录」会静默无反应。
- 关闭标签页后登录态重置。
- 视频封面均为内置渐变占位图；如需真实封面，双击替换图片即可。
- 官网默认 9 页；学校名沿用「南城大学」，内容按音乐学院设置；轮播图为内置渐变占位图。
- 官网页签切换、轮播、时间线跳转只在试玩/导出里可操作；编辑器画布是静态预览；附件的搜索/招生培养/资源服务等菜单只显示不响应。
- 学校「南城大学」（大学/官网）与「东方中学」（论坛）都是虚构的；官网已替换旧占位页，不再是单独占位。
- 旧工程首次打开会自动补 4 个噼哩示例页 + 官网主页（`seedDemoPages`，只补一次）；论坛 5 页由 `seedForumPages`、OO 2 页由 `seedOOPages`、OO 群聊页由 `seedOOGroupPages`（v2 时删掉旧的群列表页、把群会话搬进联系人栏）、官网 9 页由 `seedOfficialPages` 分别补一次；删掉示例页后不会再被加回来。
- 非微界旧占位文案在加载时清理（页面保留），清理前备份到 `missdream.studio.project.v4.cleanup.bak`；新建非微界页面只写一句短提示。
- 排版按“通栏组优先”：页头或宽度 ≥ 页面 95% 的组件整行堆叠，下方各栏不会早于通栏底部开始；窄栏组件仍按原 x/y 分栏。
- 页面栏只显示当前分区的页面；跨分区页面在右侧「页面列表（按分区）」里切换。
- 页面标签拖拽排序只在分区内生效；跨分区顺序不可调。
- 分区不构成权限/可见性边界：任何页面都可以 `goto`、搜索命中或超话卡片连到任意其他分区的页面。

## 3.12 怎么跑、怎么测

**使用者：**

1. 双击 `打开网页工坊.cmd`。
2. 双击 `打开导出样例.cmd` 看导出。
3. 或在本地浏览器打开 `index.html`。

**开发回归（推荐，双击即可）：**

1. 双击工程根目录的 `跑回归.cmd`（底层是 `dev/run-regression.ps1`）。
2. 它会自动：找 Chrome / Edge → 找 Node（PATH 找不到就用 DSH 自带的 Node）→ 挑一个空闲调试端口 → 起无头 Chrome → 跑 `dev/cdp-test.js` → 关掉自己起的 Chrome → 结果写到 `dev/last-test.log`。
3. 跑完窗口会停在「√ 全部通过」或「× 有失败：N 项」，失败时把日志里 `FAIL` 开头的行贴给我即可。
4. 回归通过再更新 `示例导出-微界.html` 和 `效果图/`。

**手动跑法（备用）：**

1. Chrome 开远程调试端口（例如 9240），打开 `index.html`。
2. `node dev/cdp-test.js 9240`。
3. 需要截图时跑 `node dev/cdp-shots.js 9240`。

> 测试需要 Node 24 + 本地 Chrome；普通使用者不需要。
> 无头跑法：`chrome --headless=new --remote-debugging-port=9240 --user-data-dir=<临时目录> file:///.../index.html`。
> 注意：在 DSH 沙箱里 Chrome 会因命名管道被拒（0x5）起不来，需要放开权限；所以**回归改由使用者双击 `跑回归.cmd`，agent 不再自己启动 Chrome**（见 1.48 / 置顶工作约定）。

## 3.13 维护流程

1. **开工**：读第 0（指南针）、第 2（未解决）、第 3（架构）。
2. **确认需求**：按“选项 + 推荐项”提问；不明确的写进第 2 部分。
3. **开发**：先改代码，再跑至少核心回归。
4. **兼容检查**：导出 / 渲染有改动时跑 `node dev/compat-check.js`；有意变化先确认已发布网页仍正常，再 `--update` 并在变更记录写明原因（见 0.9）。
5. **收工**：把已解决的从第 2 部分按第 1 条精简，移入第 1 部分；架构有变化同步第 3 部分。
6. **记录**：更新归档日期、当前版本、下次开工第一件事。
7. **不改历史结论**：被新方案取代的，保留一句“已由 X 取代”，不要静默删除。

---

# 附录 A：下次开工摘要

1. **超话 + 富文本 + 分区 + 噼哩 + 论坛 + OO + 官网 + 群消息 + 微界可见性 + 退出登录/禁转发 + 顶栏双态 + 未登录可进主页 + 一键回归 + OO 布局 + 详情页 D2/D3/D4 已落地**（1.16–1.55）：**239/239 已通过（2026-12-06 03:00）**。
2. 用法：微界未登录时顶栏是「橙色药丸 + 灰色访客头像」（点头像也能进个人主页，私密帖不可见）→ 点药丸进登录页，账号 `linwan` / 密码 `linwan0523`；登录后 3 条私密帖出现，头部右侧「退出登录」。详情页从右侧「页面列表」进入（标签栏只有 4 个主页面），帖子卡有「← 返回原帖」，删除会弹确认。分区条切「噼哩噼哩」/「论坛」/「OO」/「官网」；OO 群聊页与单聊页同构（聊窗 + 联系人 + 👥 成员抽屉）。
3. **2.2 的 5 个设计项已确认**（D1 保持 `···`、D2 已加返回原帖、D3 已加删除确认、D4 标签栏收起详情页、D5 保持现状），见 2.2 与 1.54。
4. 下一步：重拍 OO/详情页截图；然后群历史搜索 / 群文件群相册、上线保护约定；官网搜索/栏目与论坛真实发帖随后。真实发送已作废（不需要玩家发消息）；微界切换账号按约定不做。
5. 回归：**双击工程根目录 `跑回归.cmd`**（自动起 Chrome、跑 277 项、关 Chrome、写 `dev/last-test.log`）；通过后重新生成 `示例导出-微界.html`（现在含 33 页）。agent 不要再自己启动 Chrome（沙箱里每次都要人工批准）。
6. 可选：富文本补斜体/下划线/字体；分区默认入口页；视频播放器接真实视频；OO 群间原地切换/群历史搜索/群文件。

# 附录 B：本次归档范围

- 仅整理 **《捕梦网》网页工坊本项目** 的会话，按主题提炼，不混入其他 DSH 会话，不逐字贴聊天。
- 时间：2026-11-30 会话，整理跨到 2026-12-01 凌晨；2026-12-03 晚追加噼哩细化与论坛分区；2026-12-04 凌晨追加 OO 分区、论坛顶栏/帖子编辑修复、官网分区与 OO 双账号；2026-12-04 01:00 更新归档状态、文档改名与同步 GitHub；2026-12-05 00:20 追加 OO 初始账号试玩修复与 OO 群消息空间；2026-12-05 01:00 追加群入口整合、聊天高度统一、微界登录与可见性；2026-12-05 16:15 追加微界退出登录与非公开帖禁转发（218/218，中途因急事暂停）；2026-12-05 22:50 续做并补齐收尾（文档段落、README、改名、同步提交、清理）；2026-12-05 23:45 修正顶栏登录/头像双态并补旧工程登录页（223/223，用户验收反馈）；2026-12-06 00:45 未登录也可点头像进个人主页（灰色访客头像，私密帖仍隐藏）；2026-12-06 00:55 回归改为一键双击 `跑回归.cmd`（223/223，agent 不再自启 Chrome）；2026-12-06 01:10 OO 群聊页改三栏同屏、单聊保持两栏（229 项）；2026-12-06 01:30 OO 群聊页改回「聊窗 + 联系人」同构布局、成员改抽屉、删「消息」、联系人栏统一同步（239 项）；2026-12-06 02:00 抽屉支持点空白处收起、工具区提到抽屉上层。
- 当前代码与样例以工作区实际文件为准；本文档描述的是“当前状态 + 下次待办”，不是逐字历史。
