# src/core/

> L2 | 父级: /src/CLAUDE.md

成员清单
sop.ts: 规则层，纯函数；着色、小字、清单、拼句、完成判定、状态栏汇总；worker 与面板共用，三处说法一致
hub.ts: worker 大脑；定时跑桥、有变化才推面板与状态栏、保管 ticks 与 sent、步骤 done 后清掉；桥出错时保留上次数据
exec.ts: 唯一碰外部世界的地方；Deps = flows / bridge / orca，测试换假实现
send.ts: 发信员；找调度 Bot 的 Home 聊天，用 orchestration send 发出
fixture.ts: 测试夹具，四步小流程
sop.test.ts: 规则层测试
hub.test.ts: worker 测试，假桥假 CLI，不真发消息

法则: 规则只写在 sop.ts；外部调用只经 exec.ts
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
