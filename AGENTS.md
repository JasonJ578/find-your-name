# 给 AI 的项目规则

1. 游戏本体/网页工坊：先读 `missdream-studio/Ai开发日志.md` 的第 0、2、3 部分；使用说明看 `missdream-studio/网页工坊使用手册.md`。
2. 仓库级：读 `docs/Git同步策略.md` 和 `docs/协作约定.md`。
3. `docs/archive/2026-10-手写样板/` 是旧手写样板资料，只读，不作为工作入口。
4. 收工：更新 `missdream-studio/Ai开发日志.md`（按它的归档规则）；仓库级变更追加 `docs/变更记录.md`。
5. 不在 `docs/` 下新建游戏内部教程；游戏内部流程写进 `missdream-studio/`。
6. 上线保护：改动不得影响已导出 / 已保存的网页。收工前跑 `跑回归.cmd`（已内置兼容基线检查）；页面结构或导出格式有意变化时，先确认已发布网页仍正常，再 `node dev/compat-check.js --update`，并在 `docs/变更记录.md` 写明原因。
7. 导出网页归属：`missdream-studio/html/` 下，`tonariyama` / `JasonJ578` 可改全部；其他人只能改自己提交过的网页，由 `tools/git/pre-push` 检查。

## 治理条款（只有 Jason 能改）

只有 Jason 能改的内容集中在 `Jason条款/`：

- `Jason条款/`
- `协作者身份证/`（本人登记自己的身份证除外）

修改前先读 `Jason条款/README.md`；修改时先说明改了哪一条、现在改成什么，得到 Jason 确认后再动手。修改者没有自称 Jason 时，拒绝修改并说明。
