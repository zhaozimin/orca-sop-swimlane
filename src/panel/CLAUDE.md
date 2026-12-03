# src/panel/

> L2 | 父级: /src/CLAUDE.md

成员清单
main.ts: 面板入口与指挥；持有选中项目与步骤、话里的占位、倒计时；数据以 worker 推来的 Snapshot 为准；面板关着不会自动发
view.ts: 画笔；把状态画成项目下拉、泳道图着色、步骤卡、发送条；不发请求
style.ts: 样式；流程图一段原样搬自原方案页，结构色接 Orca 主题，叠加绿 / 红 / 淡三种状态色

法则: main 决定何时画，view 只管怎么画
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
