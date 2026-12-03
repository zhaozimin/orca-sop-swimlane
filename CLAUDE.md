# SOP 进度 - Orca 右侧栏的 SOP 泳道图面板

Orca 插件（trusted-worker + 面板 + 状态栏）+ TypeScript（Orca 免构建加载）+ Python 3 桥接 课程调度 / 商单调度 / 内容调度

<directory>
bridge/ - Python 桥：调用调度脚本出泳道图与进度，只读 (flows.json 登记流程；仓库内为示例路径)
src/ - 插件代码 (2子目录: core/ 规则与 worker 大脑, panel/ 面板)
docs/ - 方案与设计文档 (2子目录: 方案/ 可交互方案页, 示例/ 文字版 SOP)
</directory>

<config>
README.md - 对外说明：创作过程、原始提示词、设计原则、改成自己版本的方法
LICENSE - MIT
orca-plugin.json - 插件清单：worker 入口、面板、状态栏、四项设置、两项能力
package.json - 只有开发依赖（typescript、@types/node）；插件运行不需要 npm
tsconfig.json - 继承 .orca/types（orca plugin types 生成，不入库）并加 node 类型
</config>

## 架构约定
- 流程真源：~/.agents/skills/{课程,商单,内容}调度/scripts/flow_steps.py。插件不复制步骤。加流程只在 bridge/flows.json 登记一项，代码与文案不写流程名。
- 泳道图：桥调用各流程原来的画图脚本（课程与内容共用 kit/flowchart.py 的 chart()，靠 FLOW_DIR 读各自的 flow_steps；商单 deliverables/flowchart.py 的 svg()），与《Bot 团队方案》逐字节一致。
- 状态：只读每个项目的 进度.json；唯一写者是 desk.py。
- 推送：清单全勾后，经 `orca orchestration send --to bot:制片` 发到制片的 Home 聊天。插件不直接派活给干活的 Bot。
- 勾选与已发记录存在插件 storage；步骤变成 done 即清掉，返工时不会自动再发。

## 命令
- 测试：`npm test`（Python 桥 6 项 + 插件 12 项）
- 类型：`npx tsc -p .`
- 开发加载：`orca plugin dev load . --json`（首次需批准）

法则: 极简·稳定·导航·版本精确
