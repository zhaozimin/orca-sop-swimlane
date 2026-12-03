/**
 * [INPUT]: 依赖全局 orca（Frame API：plugin.request / plugin.on）；依赖 ./style 的 CSS、./view 的画笔；
 *          依赖 ../core/sop 的 pickProject、canSend、isComplete、itemsFor、sentence、statusOf；依赖 ../protocol 的契约
 * [OUTPUT]: 无导出。manifest 的面板入口（src/panel/main.ts），Orca 为它生成页面
 * [POS]: src/panel 的指挥。持有面板状态（选中的项目与步骤、话里的占位、倒计时），把事件转成 worker 请求，
 *        数据一律以 worker 推来的 Snapshot 为准；倒计时只在面板里跑，面板关着不会自动发
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import '../protocol'
import type { Snapshot } from '../protocol'
import { type Chart, type Project, type SayChoice, canSend, isComplete, itemsFor, pickProject, sentence, statusOf } from '../core/sop'
import { CSS } from './style'
import { type View, cardHtml, esc, paint, progress, projectOptions, sendHtml } from './view'

// ============================================================
//  骨架
// ============================================================
const style = document.createElement('style')
style.textContent = CSS
document.head.append(style)
document.body.innerHTML = `
<div class="top">
  <div class="row"><select id="proj" aria-label="项目"></select>
    <span class="prog"><span id="cnt"></span><span class="meter"><i id="meter"></i></span></span></div>
  <div class="row"><span class="leg"><span><i style="background:var(--done)"></i>完成</span><span><i style="background:var(--act)"></i>进行中</span><span><i style="background:var(--line)"></i>未开始</span></span>
    <span class="sp"></span><span class="zoom" id="zoom"><button data-z="fit">适应</button><button data-z="0.6">60%</button><button data-z="1">100%</button></span></div>
</div>
<div class="err" id="err" hidden></div>
<div class="canvas" id="canvas"><p class="empty">读取中…</p></div>
<div class="card" id="card"></div>`

const $ = (id: string) => document.getElementById(id)!
const canvas = $('canvas'), card = $('card')

// ============================================================
//  状态
// ============================================================
let snap: Snapshot | null = null
let dir: string | null = null
let sel: string | null = null
let drawn = '' // 画布上当前是哪张图：flow + svg 长度
const choices: Record<string, SayChoice> = {}
const cancelled = new Set<string>()
const failures = new Map<string, string>()
let timer: { key: string; left: number; handle: ReturnType<typeof setInterval> } | null = null
let zoom = read('zoom') ?? '0.6'

function read(k: string): string | null { try { return localStorage.getItem('sop.' + k) } catch { return null } }
function write(k: string, v: string) { try { localStorage.setItem('sop.' + k, v) } catch { /* 无痕或受限时不记 */ } }

type Ctx = { chart: Chart; project: Project }
function ctx(): Ctx | null {
  if (!snap) return null
  const project = pickProject(snap.projects, dir)
  const chart = project && snap.charts[project.flow]
  return project && chart ? { chart, project } : null
}
const keyOf = (p: Project, id: string) => `${p.dir}#${id}`

function view(): View | null {
  const c = ctx()
  const step = c?.chart.steps.find((s) => s.id === sel)
  if (!c || !step || !snap) return null
  const key = keyOf(c.project, step.id)
  return { snap, ...c, step, choice: choices[key] ?? {}, left: timer?.key === key ? timer.left : null,
    cancelled: cancelled.has(key), failure: failures.get(key) ?? null }
}

// ============================================================
//  画
// ============================================================
function render() {
  const err = $('err')
  err.hidden = !snap?.errors.length
  err.textContent = snap?.errors.join('\n') ?? ''
  if (!snap) return
  const proj = $('proj') as HTMLSelectElement
  const c = ctx()
  if (!c) {
    proj.innerHTML = ''
    canvas.innerHTML = snap.projects.length
      ? '<p class="empty"><b>流程图还没读到</b>看上方的错误信息。</p>'
      : '<p class="empty"><b>没有进行中的项目</b>对制片说「系列定了」「这期做：&lt;标题&gt;」或发 brief 路径后，这里会出现项目。</p>'
    card.innerHTML = ''
    $('cnt').textContent = ''
    return
  }
  const { chart, project } = c
  const moved = dir !== project.dir
  dir = project.dir
  proj.innerHTML = projectOptions(snap, dir)
  const { done, total } = progress(chart, project)
  $('cnt').textContent = `${done} / ${total} 步`
  $('meter').style.transform = `scaleX(${total ? done / total : 0})`
  const sig = chart.flow + chart.svg.length
  if (sig !== drawn) { canvas.innerHTML = chart.svg; drawn = sig; applyZoom() }
  if (moved || !chart.steps.some((s) => s.id === sel)) sel = defaultStep(chart, project)
  paint(canvas, chart, project, sel)
  renderCard()
  if (moved) canvas.querySelector(`.n[data-id="${sel}"]`)?.scrollIntoView({ block: 'center', inline: 'center' })
}

function defaultStep(c: Chart, p: Project): string | null {
  return (c.steps.find((s) => canSend(c, p, s)) ?? c.steps.find((s) => statusOf(p, s) === 'act'))?.id ?? null
}

function renderCard() {
  const v = view()
  card.innerHTML = v ? cardHtml(v) : '<p class="dim">点泳道图里的任意步骤，看它的清单与状态。</p>'
  arm()
}

function refreshSend() {
  const v = view(), box = document.getElementById('send')
  if (v && box) box.innerHTML = sendHtml(v)
}

function applyZoom() {
  const flow = canvas.querySelector<HTMLElement>('.flow')
  const w = Number(/viewBox="0 0 (\d+)/.exec(canvas.innerHTML)?.[1] ?? 0)
  if (flow) { flow.style.maxWidth = 'none'; flow.style.width = zoom === 'fit' || !w ? '' : `${Math.round(w * Number(zoom))}px` }
  document.querySelectorAll<HTMLButtonElement>('#zoom button').forEach((b) => b.classList.toggle('on', b.dataset.z === zoom))
}

// ============================================================
//  倒计时与发送
// ============================================================
function arm() {
  const v = view()
  const key = v && keyOf(v.project, v.step.id)
  const ready = !!v && !!snap && snap.countdown > 0 && canSend(v.chart, v.project, v.step) && !snap.sent[key!] &&
    !cancelled.has(key!) && !failures.has(key!) && isComplete(v.chart, v.project, v.step, snap.ticks[key!] ?? {}, v.choice)
  if (!ready) { stopTimer(); return }
  if (timer?.key === key) return
  stopTimer()
  timer = { key: key!, left: snap!.countdown, handle: setInterval(() => {
    if (!timer) return
    timer.left -= 1
    if (timer.left > 0) { refreshSend(); return }
    stopTimer()
    void send(false)
  }, 1000) }
  refreshSend()
}

function stopTimer() {
  if (timer) clearInterval(timer.handle)
  timer = null
}

async function send(force: boolean) {
  const v = view()
  if (!v) return
  const { chart, project, step } = v
  const key = keyOf(project, step.id)
  const items = itemsFor(chart, project, step, snap!.ticks[key] ?? {})
  const detail = items.map((i) => `${i.ok ? '✓' : '✗'} ${i.text}`).join('\n')
  const text = sentence(project, step, v.choice)
  failures.delete(key)
  try {
    await orca.plugin.request('sop.send', { flow: chart.flow, dir: project.dir, id: step.id, text, detail, force })
  } catch (e) {
    const err = e as { code?: string; message?: string }
    if (err.code !== 'already_sent') failures.set(key, err.message ?? String(e))
  }
  renderCard()
}

// ============================================================
//  事件
// ============================================================
$('proj').addEventListener('change', (e) => {
  dir = (e.target as HTMLSelectElement).value
  sel = null
  stopTimer()
  void orca.plugin.request('sop.select', { dir })
  render()
})

canvas.addEventListener('click', (e) => {
  const t = e.target as Element
  const node = t.closest<SVGGElement>('.n')
  if (node) { sel = node.dataset.id ?? null; const c = ctx(); if (c) paint(canvas, c.chart, c.project, sel); renderCard(); return }
  const head = t.closest<HTMLButtonElement>('.heads button')
  if (!head) return
  const flow = head.closest('.flow')!, on = !head.classList.contains('on')
  flow.querySelectorAll('.heads button').forEach((b) => b.classList.remove('on'))
  flow.classList.toggle('only', on)
  flow.querySelectorAll<SVGGElement>('.n').forEach((n) => n.classList.toggle('hit', on && n.dataset.lane === head.dataset.lane))
  if (on) head.classList.add('on')
})

card.addEventListener('change', (e) => {
  const v = view(), t = e.target as HTMLInputElement
  if (!v || !snap) return
  const key = keyOf(v.project, v.step.id)
  cancelled.delete(key) // 主人又动了清单：撤销作废，满足条件就重新倒计时
  if (t.dataset.item) {
    const box = (snap.ticks[key] ??= {})
    if (t.checked) box[t.dataset.item] = true
    else delete box[t.dataset.item]
    void orca.plugin.request('sop.tick', { key, item: t.dataset.item, on: t.checked })
    renderCard()
  } else if (t.dataset.v) {
    (choices[key] ??= {}).v = Number(t.dataset.v)
    renderCard()
  }
})

card.addEventListener('input', (e) => {
  const v = view(), t = e.target as HTMLInputElement
  if (!v || !t.dataset.hole) return
  const key = keyOf(v.project, v.step.id)
  const c = (choices[key] ??= {});
  (c.vals ??= {})[t.dataset.hole] = t.value
  cancelled.delete(key)
  stopTimer()
  refreshSend()
  arm()
})

card.addEventListener('click', (e) => {
  const act = (e.target as HTMLElement).dataset.act
  const v = view()
  if (!act || !v) return
  const key = keyOf(v.project, v.step.id)
  if (act === 'undo') { cancelled.add(key); stopTimer(); refreshSend() }
  if (act === 'send') { stopTimer(); void send(false) }
  if (act === 'resend') void send(true)
})

$('zoom').addEventListener('click', (e) => {
  const z = (e.target as HTMLElement).dataset.z
  if (!z) return
  zoom = z
  write('zoom', z)
  applyZoom()
})

// ============================================================
//  启动
// ============================================================
orca.plugin.on('sop.changed', (s) => { snap = s; render() })
orca.plugin.request('sop.snapshot').then((s) => {
  snap = s
  dir = dir ?? s.selected
  render()
}).catch((e: { message?: string }) => {
  canvas.innerHTML = `<p class="empty"><b>读不到进度</b>${esc(e.message ?? String(e))}</p>`
})
