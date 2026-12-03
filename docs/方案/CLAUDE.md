# docs/方案/

> L2 | 父级: /CLAUDE.md

成员清单
方案.tpl.html: 方案页模板，文案与演示逻辑都在这里；演示用 desk.py ready() 同一规则模拟推进
build.py: 组装器，从原 SOP 页面取泳道图 SVG 与样式、从两份 flow_steps.py 取 STEPS，注入模板
方案.html: build.py 的产物，给作者看的方案页；不要手改

法则: 改模板 → 运行 python3 build.py → 提交两者
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
