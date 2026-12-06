# Git 身份与推送拦截

- `登记协作者.bat`：Windows 双击版，写 `协作者身份证/<用户名>.json`、设本地 `user.name` / `user.email`、安装 `pre-push`。
- `登记协作者.command`：Mac 双击版，等价于 bat。
- `pre-push`：没有身份证，或非 Jason 改了 `AGENTS.md` / `协作者身份证/` / 两份 MD 的 `<!-- JASON-ONLY -->` 段，拒绝 push；拒绝时把未推送提交备份到 `.git/push-blocked/`。
- 限制：`--no-verify` 可以绕过本地 hook；真正的硬拦截需要服务端 Action 或分支保护。
- `Ai开发日志.md` 和 `网页工坊使用手册.md` 的治理段是行为规则，不由文件级 hook 判断。
