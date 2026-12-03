/**
 * [INPUT]: 无运行时依赖；数据形状来自 bridge/sop_bridge.py 的 chart / projects 输出
 * [OUTPUT]: 导出 Step、Chart、Project、Item、Status 类型；statusOf、tagOf、checklist、itemsFor、canSend、sayParts、sentence、isComplete、
 *           stepKey、label、waitingForMe、summary、pickProject 纯函数
 * [POS]: src/core 的规则层。worker 与面板共用同一套判定，保证状态栏、面板、发送三处说法一致。
 *        这里不读文件、不发消息；「能不能往下走」仍由 desk.py 判定，这里只负责展示与拼句
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

// ============================================================
//  数据形状（与 sop_bridge.py 对齐）
// ============================================================
export type FileSpec = { path: string; rule: string | number | null }

export type Step = {
  id: string
  lane: number
  no: string
  title: string
  kind: 'me' | 'bot' | 'gate' | 'client'
  how: string[]
  needs: string[]
  say: string
  alt: boolean
  manual: boolean
  deliver: string
  quote: boolean
  check: string[] | null // flow_steps.py 里可选的手动清单；没写就用 how
  files: FileSpec[]
}

export type Chart = {
  flow: string
  lanes: string[]
  me: string
  boss: string
  client: string | null
  steps: Step[]
  svg: string
  sig: number[]
}

export type Evidence = { path: string; ok: boolean; why: string }

export type StepState = { state: 'done' | 'running' | string; at?: string; quote?: string }

export type Project = {
  flow: string
  name: string
  dir: string
  group: string
  script: string
  steps: Record<string, StepState>
  ready: string[]
  evidence: Record<string, Evidence[]>
  updated: number
}

/** 清单的一条。auto 条由文件决定，不能手勾 */
export type Item = { key: string; text: string; auto: boolean; ok: boolean; why?: string }

/** done 绿；act 红；todo 淡 */
export type Status = 'done' | 'act' | 'todo'

// ============================================================
//  状态
// ============================================================
export const stepKey = (p: Pick<Project, 'dir'>, id: string): string => `${p.dir}#${id}`
export const label = (s: Pick<Step, 'no' | 'title'>): string => `${s.no} ${s.title}`.trim()
const laneOf = (c: Chart, s: Step): string => c.lanes[s.lane] ?? ''

export function statusOf(p: Project, s: Step): Status {
  const st = p.steps[s.id]?.state
  if (st === 'done') return 'done'
  if (st === 'running' || p.ready.includes(s.id)) return 'act'
  return 'todo'
}

/** 轮到主人亲手做的步骤：清单与发送只出现在这类步骤上 */
export function waitingForMe(c: Chart, p: Project, s: Step): boolean {
  return s.kind !== 'bot' && laneOf(c, s) === c.me && p.ready.includes(s.id)
}

/** 节点右上角的小字 */
export function tagOf(c: Chart, p: Project, s: Step): string {
  const k = statusOf(p, s)
  if (k === 'done') return '✓'
  if (k === 'todo') return ''
  const who = laneOf(c, s)
  if (p.steps[s.id]?.state === 'running') return `${who}在做`
  if (s.kind === 'bot') return s.manual ? '等你去聊' : `等${c.boss}派`
  if (who === c.me) return '等你'
  return `等${who}`
}

// ============================================================
//  清单：手动条 = check ?? how；自动条 = 交付文件证据
// ============================================================
export function checklist(p: Project, s: Step, ticks: Record<string, boolean> = {}): Item[] {
  const manual = (s.check ?? s.how).map((text, i) => ({ key: `m${i}`, text, auto: false, ok: !!ticks[`m${i}`] }))
  const auto = (p.evidence[s.id] ?? []).map((e, i) => ({
    key: `f${i}`,
    text: shortPath(p, e.path),
    auto: true,
    ok: e.ok,
    why: e.why || undefined,
  }))
  return [...manual, ...auto]
}

/** 去掉项目目录前缀，只留「资料文件/…」这样的相对路径 */
export function shortPath(p: Pick<Project, 'dir'>, path: string): string {
  return path.startsWith(p.dir + '/') ? path.slice(p.dir.length + 1) : path
}

// ============================================================
//  你要说的话：变体（｜）与占位（{…}）
// ============================================================
export type SayChoice = { v?: number; vals?: Record<string, string> }

/** 插件能自己填的占位：课名里的序号、系列名、项目名 */
export function autoFill(p: Project): Record<string, string> {
  const seq = /^(\d+)/.exec(p.name)?.[1]
  const series = (p.group.split('/').pop() ?? '').replace(/^\d+\.\s*/, '')
  const out: Record<string, string> = { 名: p.name, 项目名称: p.name }
  if (seq) out['序号'] = seq
  if (series) out['系列名'] = series
  return out
}

export function sayParts(p: Project, s: Step, choice: SayChoice = {}) {
  const variants = s.say ? s.say.split('｜') : []
  const pick = Math.min(choice.v ?? 0, Math.max(variants.length - 1, 0))
  const tpl = variants[pick] ?? ''
  const fill = autoFill(p)
  const holes = [...tpl.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]!).filter((h) => !(h in fill))
  return { variants, pick, tpl, holes: [...new Set(holes)] }
}

/** 发给制片的那句话。总以项目名开头：route.py 先按项目名分流，几节课同时等同一句话也不会串 */
export function sentence(p: Project, s: Step, choice: SayChoice = {}): string {
  const { tpl } = sayParts(p, s, choice)
  const fill = autoFill(p)
  const vals = choice.vals ?? {}
  const body = tpl.replace(/\{([^}]+)\}/g, (_, h: string) => fill[h] ?? (vals[h]?.trim() || `{${h}}`))
  return body.includes(p.name) ? body : `${p.name}：${body}`
}

/** 卡片上实际列出的清单：甲方的步骤没有清单，只要填甲方原话 */
export function itemsFor(c: Chart, p: Project, s: Step, ticks: Record<string, boolean> = {}): Item[] {
  return laneOf(c, s) === c.client ? [] : checklist(p, s, ticks)
}

export function isComplete(c: Chart, p: Project, s: Step, ticks: Record<string, boolean>, choice: SayChoice = {}): boolean {
  if (!s.say) return false
  const vals = choice.vals ?? {}
  return itemsFor(c, p, s, ticks).every((i) => i.ok) && sayParts(p, s, choice).holes.every((h) => !!vals[h]?.trim())
}

/** 主人要动手（或要转达甲方原话）的步骤：卡片上出清单与发送条 */
export function canSend(c: Chart, p: Project, s: Step): boolean {
  const who = laneOf(c, s)
  return !!s.say && s.kind !== 'bot' && p.ready.includes(s.id) && (who === c.me || who === c.client)
}

// ============================================================
//  汇总：状态栏与默认项目
// ============================================================
export type Summary = { text: string; tone: 'neutral' | 'danger' | 'success'; tooltip: string }

export function summary(charts: Record<string, Chart>, projects: Project[]): Summary {
  const waits: string[] = []
  for (const p of projects) {
    const c = charts[p.flow]
    if (!c) continue
    const mine = c.steps.filter((s) => waitingForMe(c, p, s))
    if (mine.length) waits.push(`${p.name} · 等你：${mine.map((s) => s.title).join('、')}`)
  }
  if (!projects.length) return { text: 'SOP · 无进行中', tone: 'neutral', tooltip: '没有进行中的项目' }
  if (!waits.length) return { text: `SOP · ${projects.length} 个在跑`, tone: 'success', tooltip: '都在等 Bot，没有要你做的事' }
  const more = waits.length > 1 ? ` 等 ${waits.length} 项` : ''
  return { text: `SOP · ${waits[0]}${more}`, tone: 'danger', tooltip: waits.join('\n') }
}

/** 记住的项目还在就用它；否则选最近有变化的 */
export function pickProject(projects: Project[], remembered: string | null): Project | null {
  return projects.find((p) => p.dir === remembered) ?? [...projects].sort((a, b) => b.updated - a.updated)[0] ?? null
}
