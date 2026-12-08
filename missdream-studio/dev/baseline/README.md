# dev/baseline · 上线保护基线

`baseline.json`（schema 2）是「当前已发布导出」的**语义指纹**：页面名 / 分区、每页有序节点类型、每页交互区域 key、去随机 id 后的内容 hash、运行时常量函数、样例 sha256。

> 导出里的详情页 id（`d_n_xxxxx`）和节点 id 都是随机的，所以指纹**不记录 id**，只比语义结构；否则每次重新导出都会误报「页面清单不一致」。

`dev/compat-check.js` 用它和当前的 `示例导出-微界.html` 对比，**不需要 Chrome**：

```powershell
node dev/compat-check.js            # 检查
node dev/compat-check.js --update   # 有意改动后重建（并在 docs/变更记录.md 写明原因）
```

- 跑完 `跑回归.cmd` 会自动追加一次兼容检查（样例是刚重新生成的）。
- 基线只记录结构，不保存整份样例，避免仓库翻倍。
- 任何「页面 / 节点 / 区域 key」变化都应被视为发布物变化；先确认已导出的网页仍正常，再更新基线。
- 规则正文见 `docs/协作约定.md`「上线保护」与 `missdream-studio/Ai开发日志.md` 0.9。
