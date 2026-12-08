# dev/baseline · 上线保护基线

`baseline.json` 是「当前已发布导出」的结构指纹：页面清单、每页节点（id / 类型）、每页交互区域 key、运行时常量函数、样例 sha256。

`dev/compat-check.js` 用它和当前的 `示例导出-微界.html` 对比，**不需要 Chrome**：

```powershell
node dev/compat-check.js            # 检查
node dev/compat-check.js --update   # 有意改动后重建（并在 docs/变更记录.md 写明原因）
```

- 跑完 `跑回归.cmd` 会自动追加一次兼容检查（样例是刚重新生成的）。
- 基线只记录结构，不保存整份样例，避免仓库翻倍。
- 任何「页面 / 节点 / 区域 key」变化都应被视为发布物变化；先确认已导出的网页仍正常，再更新基线。
- 规则正文见 `docs/协作约定.md`「上线保护」与 `missdream-studio/Ai开发日志.md` 0.9。
