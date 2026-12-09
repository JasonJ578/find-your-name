# Git 同步策略

> 四个人共用 `main`。这份文档说明：每次 pull / push 到底会带哪些文件，以及哪些东西永远不该进 Git。

## 一句话

Git 只同步**已经提交、且没有被 `.gitignore` 排除**的文件。

## 三种状态

| 状态 | 例子 | pull 会更新 | push 会带上 |
|---|---|---|---|
| 已跟踪 | HTML、CSS、`docs/` 下的 Markdown、脚本、模板 | 会 | 会（只带已提交的） |
| 未跟踪、未忽略 | 新图片、新页面，还没 `git add` | 不会 | 不会 |
| 已忽略 | 本地交接、`新手教程/`、运行缓存 | 不会 | 不会 |

## 当前仓库同步什么

- 游戏本体：`missdream-studio/`（`js/`、`css/`、`dev/`、`docs/` 截图、`示例导出-微界.html`）
- 导出产物：`missdream-studio/html/`（每页一个 HTML + `_manifest.json`；生成物，由「导出」写入，不手改）
- 仓库工具：`上传修改.bat`、`同步线上.bat`、`tools/git/`
- 文档：`README.md`、`AGENTS.md`、`docs/README.md`、`docs/Git同步策略.md`、`docs/协作约定.md`、`docs/变更记录.md`
- 规则：`.gitignore`

**不同步：**

- `新手教程/`（Word 版，负责人本地分发）
- `docs/archive/2026-10-手写样板/交接-本地.md`（本地交接，归档但不进 Git）
- `.html-workbench/`、`__pycache__/`、`.dsh-office-*/`
- `node_modules/`、`*.psd`、`*.ai`、`.vscode/`
- 本机安装的软件、浏览器里的游戏进度、运行中的服务

## pull 做什么

- 拉取远程 `main` 的新提交，更新已跟踪文件。
- 不删除未跟踪文件。
- 不碰已忽略文件。
- 本地未提交改动与远程冲突时，会拒绝，先处理再 pull。

## push 做什么

- 只上传已经 commit 的内容。
- 没 commit 的改动不会上传。
- 远程有新提交时会被拒绝，先 pull。

> Commit 是拍照，Push 是上传照片。

## 四条铁律

1. 只用一个 `main`，不开长期分支。
2. 动手前 Pull，收工前 Commit + Push。
3. 一页同一时间只归一个人。
4. 冲突不硬合，找负责人。

## 第一次加入

1. 接受 GitHub 邀请（个人仓库只有所有者能邀请）。
2. 装 GitHub Desktop，克隆 `https://github.com/JasonJ578/find-your-name.git` 到本地无中文/空格的目录。
3. 游戏本体在 `missdream-studio/`；双击 `missdream-studio/打开网页工坊.cmd` 打开编辑器。
4. 推送前先 Pull；没有权限先找负责人。

## 提交信息

格式：`[网页工坊] 模块：做了什么`，例如 `[网页工坊] 详情页：加返回原帖`。

## 提交者身份

- 每个克隆运行 `tools/git/登记协作者.bat`：写 `协作者身份证/<用户名>.json`、设本地 `user.name` / `user.email`、安装 `pre-push`。
- 没有身份证，`pre-push` 拒绝上传；拒绝时把未推送提交备份到 `.git/push-blocked/`。
- 目标：每次提交的 author 是 GitHub 用户名；离线时由设置脚本记录本机身份。

## 上传者署名（2026-12-09 起）

- `上传修改.bat` 提交时自动在提交说明末尾加一行 `Uploaded-by: <GitHub 用户名>`，把「谁上传的」写进版本本身；没设 `user.name` 时脚本先停下，让你去 `tools/git/登记协作者.bat` 登记。
- 拉取、上传前后都会显示版本的上传者：`短号 / 上传者 / 时间 / 说明`。
- 没有 `Uploaded-by:` 行的旧提交，或网页 / 其他工具直接提交的，按提交作者显示，并标「作者」。
- 单独查：`powershell -NoProfile -ExecutionPolicy Bypass -File tools\git\版本署名.ps1 -Current`。
- 上传 / 下载本身仍由你手动双击完成；AI 不执行远端操作（见 `AGENTS.md` 第 8、9 条）。

## 大文件与二进制

- 图片先压缩，单张不超过 300KB。
- 单文件超过 10MB 不进 Git；超过 50MB 考虑 LFS 或外链。
- Word、PSD、视频是二进制，每次改动都是新版本；只在版本节点提交。
- `新手教程/` 不进 Git，避免仓库被 docx 撑大。

## 提交前检查

- [ ] `git status` 里没有意外文件
- [ ] 没有大图、临时文件、缓存
- [ ] 提交信息写清“哪条线、哪一页、做了什么”
- [ ] 先 Pull 再 Push

## 冲突处理

1. 停手，不要硬点合并。
2. 找负责人，一起看保留谁的版本。
3. 另一个人把改动重新加一遍。
4. 提交前再跑一次页面。

## 网络异常

- 如果 `github.com:443` 连不上，先换网络或等几分钟。
- 负责人本机已配置 `ssh.github.com:443` 备用通道；其他人遇到同样问题，找负责人配。
- 不要把 remote 随意改回 HTTPS。

## 备份

- GitHub 是代码的备份。
- `docs/archive/2026-10-手写样板/交接-本地.md` 和 `新手教程/` 不在 Git，建议每周复制到网盘或 U 盘。
