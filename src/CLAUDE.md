# src/

> L2 | 父级: /CLAUDE.md

成员清单
worker.ts: worker 入口，只把真实依赖（Python 桥、orca CLI）接给 core/hub
protocol.ts: 面板 ↔ worker 的唯一契约：sop.snapshot / sop.tick / sop.select / sop.send 请求，sop.changed 推送
core/: 规则层与 worker 大脑，见 core/CLAUDE.md
panel/: 右侧栏面板，见 panel/CLAUDE.md

数据流: 进度.json → bridge → core/hub（轮询、比对、存勾选）→ sop.changed → panel；panel 勾完 → sop.send → core/send → 制片
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
