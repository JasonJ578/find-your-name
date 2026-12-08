# Git 身份与推送拦截

- `登记协作者.bat`：Windows 双击版，写 `协作者身份证/<用户名>.json`、设本地 `user.name` / `user.email`、安装 `pre-push`。
- `登记协作者.command`：Mac 双击版，等价于 bat。
- `pre-push`：
  - 没有身份证，或非 Jason 改了 `Jason条款/` / 别人的身份证 → 拒绝 push。
  - 导出网页归属：非 `tonariyama` / `JasonJ578` 的人，只能改 `missdream-studio/html/` 下自己提交过的网页（最后提交者是自己），否则拒绝。
  - 拒绝时把未推送提交备份到 `.git/push-blocked/`。
- `检查网页归属.ps1`：手动排查用（`-Name` / `-Base` 可指定），规则与 pre-push 一致。
- 限制：`--no-verify` 可以绕过本地 hook；GitHub 不支持按文件授权，真正的硬拦截需要服务端 Action 或分支保护。
- `Ai开发日志.md` 和 `网页工坊使用手册.md` 的治理段是行为规则，不由文件级 hook 判断。
