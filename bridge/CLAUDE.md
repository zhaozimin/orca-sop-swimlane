# bridge/

> L2 | 父级: /CLAUDE.md

成员清单
flows.json: 登记流程名 → 调度脚本目录与画图脚本路径；现有课程、商单、内容；旧引擎（商单）在这里补 me、boss、client；课程与内容共用 kit/flowchart.py
sop_bridge.py: 插件与调度系统之间唯一的桥，`chart <流程>` 出流程定义与原样泳道图，`projects <流程>` 出进行中项目的状态、ready 与交付证据；一个进程只载一个流程，避免同名模块串；载入时把 FLOW_DIR 设为该流程 scripts，共用画图脚本据此读对 flow_steps
test_bridge.py: 回归测试，用 DESK_ROOT / DESK_VAULT / DESK_VIDEO_ROOT 把项目根与笔记库指到临时目录；内容流程经它自己的 desk.py intake 真立项；内容步数从 flow_steps.py 的 STEPS 现取，不写死

法则: 只读，不写 进度.json，不派活；判定逻辑一律调用 desk.py，不在这里重写
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
