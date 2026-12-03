# orca-sop-swimlane

Orca 右侧栏的 SOP 泳道图面板。它把一条多 Bot 协作的 SOP 画成泳道图：已完成的步骤打勾、变绿，进行中的步骤变红。轮到你的步骤会给出任务清单。清单全部勾完后，插件替你把那句话发给负责调度的 Bot。

> **这个仓库不能直接拿来用。**
> 插件读的是作者自己的调度脚本（`flow_steps.py`、`desk.py`、`flowchart.py`），这些脚本不在仓库里。
> 仓库是一份参考实现，用来公开创作思路。请把这份 README 和代码交给你的 AI，让它按你自己的 SOP 改出一份。

**可交互的方案演示**：[docs/方案/方案.html](https://htmlpreview.github.io/?https://github.com/zhaozimin/orca-sop-swimlane/blob/main/docs/%E6%96%B9%E6%A1%88/%E6%96%B9%E6%A1%88.html)（在页面里点红色步骤、勾完清单，可以看到整个推进过程）

---

## 目录

1. [它做什么](#它做什么)
2. [创作过程：从文字 SOP 到插件](#创作过程从文字-sop-到插件)
3. [设计原则](#设计原则)
4. [架构与数据流](#架构与数据流)
5. [做一个你自己的版本](#做一个你自己的版本)
6. [目录结构](#目录结构)

---

## 它做什么

| 面板上看到的 | 含义 |
|---|---|
| 绿底 + ✓ | 这一步已完成 |
| 红：「等你」 | 这一步的前置步骤全部完成，轮到你动手 |
| 红：「剪辑师在做」 | 这一步已经派给某个 Bot，Bot 正在做 |
| 淡色 | 还没轮到 |
| 下方卡片 | 轮到你的步骤的清单。「自动条」看交付文件到没到位，由插件自动打勾；「手动条」由你勾 |
| 状态栏 | `SOP · 项目名 · 等你：某一步`，不打开面板也能看到 |

清单全部勾完后，插件倒计时 3 秒，然后把这一步的话（例如「第 6 课：录完了」）发给调度 Bot。倒计时内可以撤销。

---

## 创作过程：从文字 SOP 到插件

整个插件分三个阶段做出来。**前两个阶段和插件无关，却决定了插件好不好做。**

```mermaid
flowchart LR
  A["阶段一<br/>用文字写清楚 SOP"] --> B["阶段二<br/>AI 整理成 HTML 团队方案<br/>（流程数据 + 泳道图）"]
  B --> C{"逐步检查<br/>SOP 与流程无误？"}
  C -- 有问题 --> B
  C -- 无误 --> D["阶段三<br/>AI 把流程写进插件"]
```

### 阶段一：用文字写清楚 SOP

先不碰任何工具。用自己的话，按顺序写下一个项目从接单到发布的每一步。

示例：[`docs/示例/商单创作_SOP.md`](docs/示例/商单创作_SOP.md)（作者的商单 SOP 原文，路径已脱敏）。节选：

> **1. Brief 判断**
> 我将甲方的 brief 发到群组后，需要有一个 Bot，根据我账号的当前主题以及里面的需求，为我判断这个商单值不值得接。如果接的话，应该从哪个方面切入来介绍它。
> 他给出的成果文件是以 HTML 的格式，放在 `项目文件夹/文档` 文件夹中，并用 `项目名称-视频方向` 为后缀。
> 我会根据他提供的几种切入方向来判断究竟选择哪一种。

每一步都写清楚下面 4 件事，AI 才能把它变成流程：

| 要写清的事 | 示例 |
|---|---|
| 谁做：我自己，还是一个 Bot | 「需要有一个 Bot 为我判断……」「我会自己梳理口播文案」 |
| 做什么，按什么标准 | 「大纲必须符合峰终定律」「开头 3 秒、5 秒、30 秒要有钩子」 |
| 产出放哪里、叫什么名字 | 「放在 `项目文件夹/文档`，用 `项目名称-视频大纲` 为后缀」 |
| 我在哪里审查、选择 | 「我会从几种切入方向里选一种」「我会从头到尾审查一遍」 |

产出文件的位置和名字最重要。后面的调度脚本靠它们判断一步有没有真正完成。

### 阶段二：让 AI 把文字 SOP 整理成 HTML 团队方案

把文字 SOP 交给 AI，让它整理成一份 HTML 格式的《Bot 团队方案》。AI 做了两件事：

1. **把文字拆成数据**，写进 `flow_steps.py`：
   - 角色（泳道）：编导、审核、我、甲方、制片（调度 Bot）、剪辑师、动画师、发行
   - 步骤：每一步属于哪条泳道、依赖哪几步（`needs`）、交付哪些文件（`files`）、完成时对制片说哪句话（`say`）
   - 关卡：要我或甲方拍板的步骤，画成红色
   - 并行区：哪些步骤可以同时做（比如录制稿定了以后，脚本、克隆音频、标题可以同时开工）
2. **用 `flowchart.py` 把数据画成泳道图**，和逐步清单、各 Bot 配置稿、「你对制片说什么」对照表一起放进 HTML。

下面是商单流程的结构，由 `flow_steps.py` 自动生成。在 GitHub 上可以拖动、放大和缩小（图右上角有按钮）。橙色是我做的步骤，青色是 Bot 做的步骤，红色是关卡，虚线是退回修改。

```mermaid
flowchart TB
  subgraph P0["立项与方向"]
    direction TB
    N0["0 发 brief 路径<br/><small>我</small>"]:::me
    N0b["0 自动立项<br/><small>制片</small>"]:::bot
    N1["1 判断值不值得接<br/><small>审核</small>"]:::bot
    G1["拍板 接不接，选向<br/><small>我</small>"]:::gate
    END0["不接，结束<br/><small>甲方</small>"]:::client
  end
  subgraph P2["大纲与文案"]
    direction TB
    N2["2 视频大纲<br/><small>编导</small>"]:::bot
    N3["3 写逐字稿<br/><small>我</small>"]:::me
    N3b["3 审查逐字稿<br/><small>审核</small>"]:::bot
    N3c["3 定录制稿<br/><small>我</small>"]:::me
    G2["一审 审文案<br/><small>甲方</small>"]:::gate
    FX1[" 记甲方意见<br/><small>制片</small>"]:::bot
    N13a["13 起标题<br/><small>我</small>"]:::me
  end
  subgraph P5["并行区一"]
    direction TB
    N5["5 视频脚本<br/><small>编导</small>"]:::bot
    N6["6 克隆音频<br/><small>剪辑师</small>"]:::bot
    N13["13 标题与简介<br/><small>发行</small>"]:::bot
    N4["4 截 B-roll 素材<br/><small>我</small>"]:::me
    N6b["6 听克隆音频<br/><small>我</small>"]:::me
    N13b["13 标题三选一<br/><small>我</small>"]:::gate
    N14["14 五种封面小样<br/><small>发行</small>"]:::bot
    N14c["14 选封面风格<br/><small>我</small>"]:::gate
    N14b["14 三比例封面<br/><small>发行</small>"]:::bot
  end
  subgraph P10["初稿送审"]
    direction TB
    N7["7 视频初稿<br/><small>动画师</small>"]:::bot
    N7r["7 审片<br/><small>我</small>"]:::me
    G3["二审 审 AI 初稿<br/><small>甲方</small>"]:::gate
    FX2[" 分清改什么<br/><small>制片</small>"]:::bot
  end
  subgraph P12["录制粗剪"]
    direction TB
    N8["8 录口播<br/><small>我</small>"]:::me
    N8b["8 识别与降噪<br/><small>我</small>"]:::me
    N10a["10 录真实画面<br/><small>我</small>"]:::me
    N9["9 口播粗剪<br/><small>剪辑师</small>"]:::bot
  end
  subgraph P15["精剪叠加"]
    direction TB
    N9b["9 听粗剪<br/><small>我</small>"]:::me
    N10b["10 精剪<br/><small>我</small>"]:::me
    N11b["11 透明图层<br/><small>动画师</small>"]:::bot
    N11c["11 审图层，置顶<br/><small>我</small>"]:::me
  end
  subgraph P18["收尾发布"]
    direction TB
    N12["12 视频收尾<br/><small>剪辑师</small>"]:::bot
    N15[" 发布前检查<br/><small>审核</small>"]:::bot
    G4["终审 看片，导出<br/><small>我</small>"]:::gate
    CL["三审 审成品<br/><small>甲方</small>"]:::gate
    FX3[" 分清改多大<br/><small>制片</small>"]:::bot
    N16[" 发布<br/><small>我</small>"]:::me
    N17[" 复盘<br/><small>制片</small>"]:::bot
  end
  N0 --> N0b
  N0b --> N1
  N1 --> G1
  G1 --> N2
  N2 --> N3
  N3 --> N3b
  N3b --> N3c
  N3c --> G2
  N3c --> N13a
  G2 --> N5
  G2 --> N6
  G2 --> N13
  N13a --> N13
  N5 --> N4
  N6 --> N6b
  N13 --> N13b
  N13b --> N14
  N14 --> N14c
  N14c --> N14b
  N5 --> N7
  N4 --> N7
  N6b --> N7
  N7 --> N7r
  N7r --> G3
  G3 --> N8
  N8 --> N8b
  N8b --> N10a
  N8b --> N9
  N9 --> N9b
  N9b --> N10b
  N10a --> N10b
  N10b --> N11b
  N11b --> N11c
  N11c --> N12
  N12 --> N15
  N14b --> N15
  N15 --> G4
  G4 --> CL
  CL --> N16
  N16 --> N17
  G1 -.不接.-> END0
  G2 -.有意见.-> FX1
  FX1 -.退回修改.-> N3c
  G3 -.有意见.-> FX2
  FX2 -.改画面.-> N7
  CL -.有意见.-> FX3
  classDef me fill:#3a2a10,stroke:#d4a020,color:#f5e6c8
  classDef bot fill:#10282c,stroke:#5fb8c4,color:#d8eef0
  classDef gate fill:#3a1418,stroke:#e0606a,color:#f8d8da
  classDef client fill:#1a1a1a,stroke:#888,color:#ddd,stroke-dasharray:4 3
  style P0 fill:transparent,stroke:#888,stroke-dasharray:3 3
  style P10 fill:transparent,stroke:#888,stroke-dasharray:3 3
  style P12 fill:transparent,stroke:#888,stroke-dasharray:3 3
  style P15 fill:transparent,stroke:#888,stroke-dasharray:3 3
  style P18 fill:transparent,stroke:#888,stroke-dasharray:3 3
  style P2 fill:transparent,stroke:#888,stroke-dasharray:3 3
  style P5 fill:transparent,stroke:#888,stroke-dasharray:3 3
```

> Mermaid 会自动排版，所以这张图和原图的布局不同。原样 1:1 的泳道图请看[可交互的方案演示](https://htmlpreview.github.io/?https://github.com/zhaozimin/orca-sop-swimlane/blob/main/docs/%E6%96%B9%E6%A1%88/%E6%96%B9%E6%A1%88.html)。

**然后逐步检查这份 HTML。** 拿着文字 SOP 一步一步对照：

- 每一步是不是原来的意思，谁做有没有分错
- 依赖关系对不对，并行的步骤是否真的可以同时做
- 该由我拍板的地方，有没有画成关卡
- 产出文件的位置和名字，是否和文字 SOP 一致

有问题就让 AI 改 `flow_steps.py`，再重新生成 HTML。**SOP 和流程都确认无误后，才进入阶段三。** 这样插件只需要「显示」一个已经正确的流程，不用一边做插件一边改流程。

参考提示词（作者当时的原话没有留存，这是按同样思路写的版本）：

```text
这是我的 SOP 文字版：<文件路径>。
请把它整理成一份 HTML 格式的 Bot 团队方案：
1. 把每一步拆成数据：谁做（我 / 哪个 Bot）、依赖哪几步、交付什么文件放在哪里、做完我对调度 Bot 说哪句话。
2. 画成泳道图：每个角色一条泳道；要我拍板的步骤标成关卡；能同时做的步骤放进并行区。
3. 页面里附上逐步清单和每个 Bot 的配置稿。
流程数据只写在一个文件里，图和清单都从它生成。
```

### 阶段三：让 AI 把流程写进插件

#### 3.1 原始提示词

阶段二的 HTML 检查无误后，作者把两份 HTML 的路径和下面这段话发给 AI（Claude Code）。路径已脱敏，其余是原话：

```text
这是一个新的项目文件夹。我要做一个项目，它是 Orca 这款工具的插件，主要功能是将我的 SOP 可视化。
这款插件可以直接通过左右分屏的形式打开：左侧可以看到整个 SOP 流程到了哪一步，右侧是我与 bot 交流的信息
目前需要对两个 SOP 进行设置，分别是：
~/.orca/bots/<bot>/deliverables/课程/课程Bot团队方案.html
~/.orca/bots/<bot>/deliverables/商单Bot团队方案.html

整个流程需要 1:1 地还原这个 SOP 的路径。另外需要有一个标识：
• 已完成的部分：打上对勾，并且背景颜色变成绿色
• 正在进行中的：变成红色
还需要有一个任务列表的选项，比如在某一个过程中，我需要完成几个任务、手动配置几个文件，都打勾后就代表准备好了。此时就可以自动推送给我的 bot，让它进行下一步操作了

你先理解一下我的意思，给出 HTML 格式的方案，我先看一下你给的方案是不是我想的那个样子。然后记得对这个项目进行 Git
```

这段提示词有三个关键点：

1. **给素材，不给描述。** 直接把 SOP HTML 交给 AI，不用口头描述流程。
2. **说清视觉规则。** 绿色表示完成，红色表示进行中，清单勾完表示准备好了。
3. **先出方案，再写代码。** 要求 AI 先交一份可以点的 HTML 方案，确认是自己想要的，再开工。

#### 3.2 AI 先读 SOP，再出可交互方案

AI 读 SOP HTML 时发现：泳道图不是手画的，而是 `flowchart.py` 从 `flow_steps.py` 画出来的；每个项目已经有一份 `进度.json`。

这一点改变了整个方案：**插件不需要另建一套流程，只要读现有的数据，再替你说那句话。**

方案页就是 [`docs/方案/方案.html`](docs/方案/方案.html)。它由 `docs/方案/build.py` 组装：泳道图 SVG 原样取自 SOP HTML，步骤数据取自 `flow_steps.py`。页面里模拟了一个 Orca 窗口，可以点步骤、勾清单、看到自动发送。

方案里列了 5 件要作者拍板的事：

| 问题 | 结论 |
|---|---|
| 左右方向 | Orca 插件面板只能放在右侧栏，所以改成左边聊天、右边 SOP |
| 全勾后怎么发 | 倒计时 3 秒后自动发，可以撤销。关卡步骤要先填原话 |
| 手动清单从哪来 | 默认用每一步的 `how`。要自定义，就在 `flow_steps.py` 那一步加 `check` |
| 两种「进行中」是否分色 | 都用红色，节点右上角用小字区分「等你」和「某 Bot 在做」 |
| 多个项目 | 面板顶部下拉切换，默认显示最近有变化的项目 |

另外：原图的关卡节点本来是红色，所以「没轮到」统一变淡，红色只留给「进行中」，两种红色不会混淆。

#### 3.3 作者确认，AI 开工

作者回复：「我接受你的这个方案，可以开始执行了。」

AI 先做只读面板，再做清单，最后做代发。每一步都写测试。

#### 3.4 追问「进行中由谁断定」

插件做好后，作者问了一个关键问题：

```text
这款插件里的"进行中"是由谁断定的？
比如说我新增了一个商单项目，那么该如何切换？如果我再增加一个视频项目或者课程项目，这个时候又该如何切换？
由谁来写？是由我的制片来写，还是由课程策划来写？是由谁激活这个流程图的？
```

答案就是这个插件的核心设计：**插件自己什么都不判定，也什么都不写。**

| 面板显示 | 来源 | 谁写的 |
|---|---|---|
| 红：「某 Bot 在做」 | `进度.json` 里这一步是 `running` | 调度 Bot 运行 `desk.py dispatch`，派活消息发送成功后才记 |
| 红：「等你」 | 这一步没完成，且 `needs` 里的步骤全部完成 | `desk.py` 的 `ready()` 算出来 |
| 绿：✓ | `进度.json` 里这一步是 `done` | 调度 Bot 运行 `desk.py done`。脚本先核对交付文件，关卡步骤还要你的原话 |

完整链路：你对调度 Bot 说一句话 → 调度 Bot 运行 `desk.py` → `desk.py` 写 `进度.json` → 插件读到后变色。

新项目也由调度 Bot 运行 `desk.py intake` 创建。插件每次轮询都会扫描，新项目最多 5 秒后出现在下拉框里。项目的最后一步完成后，它自动从下拉框消失。

#### 3.5 加第三条流程，只加一行配置

后来作者新增了「内容」流程。插件代码一行没改，只在 `bridge/flows.json` 里登记了一项：

```json
"内容": {
  "scripts": "~/.agents/skills/内容调度/scripts",
  "chart": "~/.agents/skills/bot-team-build/kit/flowchart.py"
}
```

这验证了「流程只定义一次」的设计。

---

## 设计原则

1. **流程只有一个真源。** 步骤只写在 `flow_steps.py` 里。插件不复制步骤，代码和文案里不写流程名。流程改了，图和清单跟着变。
2. **图要 1:1。** 插件直接调用原来的画图脚本出 SVG，和 SOP HTML 里的图逐字节一致，没有重画。
3. **插件只读。** 只读 `进度.json`，不写它，也不判断能不能往下走。这些仍由 `desk.py` 负责，避免两个写者抢同一个文件。
4. **只对调度 Bot 说话。** 插件只把话发到调度 Bot 的 Home 聊天（`orca orchestration send --to bot:<调度Bot>`），不直接给干活的 Bot 派活。这样守住「人只和调度 Bot 说话」的规矩。
5. **不重复发。** 一步发过后不会再自动发，要手动点「重发」。这一步变成 `done` 后，勾选和已发记录会被清掉，以后返工时不会被旧勾选触发再发一次。
6. **出错不清空。** 读不到数据时，面板保留上次的内容，并在顶部显示错误原文。

---

## 架构与数据流

```text
  flow_steps.py ──┐                        ┌── flowchart.py（原画图脚本）
                  ▼                        ▼
           bridge/sop_bridge.py   （Python，只读；一个进程只载一个流程）
             chart <流程>     → 步骤定义 + 泳道图 SVG
             projects <流程>  → 每个项目的 进度.json 状态、ready、交付文件证据
                  │  JSON（stdout）
                  ▼
           src/core/hub.ts        （worker：定时轮询、比对、保存勾选与已发记录）
                  │  sop.changed 推送
                  ▼
           src/panel/             （右侧栏面板：给泳道图着色、步骤卡、发送条）
                  │  清单全勾 → sop.send
                  ▼
           src/core/send.ts  →  orca orchestration send --to bot:<调度Bot>
                  ▼
           调度 Bot 收到后运行 desk.py → 写 进度.json → 下一轮轮询变色
```

- **桥为什么用 Python**：调度脚本是 Python。桥直接 import 它们，复用 `desk.py` 的 `ready()` 和交付文件核对，不在 TypeScript 里重写判定逻辑。
- **为什么一个进程只载一个流程**：每条流程的模块都叫 `flow_steps`、`desk`，同一进程载两条流程会串。
- **外部调用只有一个出口**：`src/core/exec.ts`。测试时把它换成假实现，不跑 Python，也不真的发消息。
- **规则只在一处**：`src/core/sop.ts` 是纯函数，worker、面板、状态栏共用，三处的说法一致。

插件不需要 npm 运行依赖。Orca 直接加载 TypeScript；`package.json` 里只有开发用的 `typescript` 和 `@types/node`。

---

## 做一个你自己的版本

### 前提

1. 你在用 Orca，并且有一个负责调度的 Bot。
2. 你的 SOP 已经写成数据：有步骤、角色、依赖关系，最好已经有一份 SOP 文档或 HTML。
3. 每个项目有一份状态文件（类似 `进度.json`），由一个固定的写者更新。

如果你还没有第 2、3 点，先按「创作过程」的阶段一、阶段二，把 SOP 写成文字，再让 AI 整理成 `flow_steps.py` 这样的数据并画成 HTML，检查无误后再做插件。**插件是 SOP 的「显示器」，不是 SOP 本身。**

### 交给 AI 的提示词

把这个仓库和你自己的 SOP 文件一起交给 AI，参考下面这段话：

```text
这是一个 Orca 插件的参考实现（orca-sop-swimlane），请先读 README.md 和每个目录的 CLAUDE.md。
我想按同样的思路，为我自己的 SOP 做一个泳道图面板。我的 SOP 在：<你的 SOP 文件或文件夹路径>

要求：
1. 流程只能有一个真源。如果我的 SOP 还不是数据，先帮我整理成类似 flow_steps.py 的结构（角色、步骤、依赖、交付文件、完成时说的话）。
2. 已完成：打勾、变绿；进行中：变红；没轮到：变淡。
3. 轮到我的步骤给出清单；全勾后，把这一步的话发给我的调度 Bot：<Bot 名>。
4. 插件只读状态文件，不写它。

你先理解我的 SOP，给出一份可以交互的 HTML 方案，我确认后再开始写代码。
```

### 需要按你的情况改的地方

| 位置 | 改什么 |
|---|---|
| `bridge/flows.json` | 登记你的流程：`scripts` 指向你的流程定义目录，`chart` 指向画图脚本；没有 `FLOW` 字段的流程，在这里补 `me`（你）、`boss`（调度 Bot）、`client`（甲方） |
| `bridge/sop_bridge.py` | 如果你的状态文件或调度脚本的接口不同，只改这里，让它输出同样形状的 JSON（见 `src/core/sop.ts` 的 `Chart`、`Project` 类型） |
| `orca-plugin.json` | 插件 id、名称、设置项 |
| `src/core/send.ts` | 发给谁、用什么命令发 |

面板、规则层和 worker 只依赖桥输出的 JSON 形状，通常不用改。

### 命令

```bash
npm test                          # Python 桥测试 + 插件测试（桥测试需要真实的调度脚本）
npx tsc -p .                      # 类型检查（先运行 orca plugin types 生成 .orca/types）
orca plugin dev load . --json     # 开发加载（首次需要在 Orca 里批准）
```

---

## 目录结构

```text
bridge/          Python 桥：读流程定义与 进度.json，输出 JSON；只读
  flows.json     登记流程名 → 调度脚本目录与画图脚本路径（示例路径，需改成你的）
  sop_bridge.py  chart / projects 两条命令
  test_bridge.py 桥的回归测试
src/
  worker.ts      worker 入口，只做接线
  protocol.ts    面板 ↔ worker 的请求与推送契约
  core/          规则层（sop.ts）、worker 大脑（hub.ts）、外部调用（exec.ts）、发信（send.ts）及测试
  panel/         右侧栏面板：main.ts 决定何时画，view.ts 决定怎么画，style.ts 是样式
docs/方案/        创作时的可交互方案页（方案.html）、模板和组装脚本
docs/示例/        阶段一的文字版 SOP 示例（商单创作_SOP.md）
orca-plugin.json 插件清单：worker 入口、面板、状态栏、四项设置、两项能力
CLAUDE.md        给 AI 读的项目地图；每个子目录也有一份
```

每个目录的 `CLAUDE.md` 和每个文件开头的 `[INPUT] / [OUTPUT] / [POS]` 注释说明了它依赖什么、提供什么、在系统里的位置。AI 读这些就能快速理解项目。

## License

MIT
