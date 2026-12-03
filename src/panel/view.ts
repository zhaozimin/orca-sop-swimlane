/**
 * [INPUT]: 依赖 ../core/sop 的状态与清单规则；依赖 ../protocol 的 Snapshot、Sent
 * [OUTPUT]: 导出 esc、projectOptions、progress、paint、cardHtml、sendHtml、View 类型
 * [POS]: src/panel 的画笔。只把状态画成 HTML / SVG，不发请求、不存状态；main.ts 决定何时画、画哪一步
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type { Sent, Snapshot } from '../protocol'
import {
  type Chart, type Project, type SayChoice, type Step,
  canSend, isComplete, itemsFor, label, sayParts, sentence, statusOf, tagOf,
} from '../core/sop'

export const esc = (t: unknown): string =>
  String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

// ============================================================
//  顶栏
// ============================================================
export function projectOptions(snap: Snapshot, dir: string | null): string {
  const flows = [...new Set(snap.projects.map((p) => p.flow))]
  return flows.map((f) => `<optgroup label="${esc(f)}">` + snap.projects.filter((p) => p.flow === f)
    .map((p) => `<option value="${esc(p.dir)}" ${p.dir === dir ? 'selected' : ''}>${esc(p.name)}${p.group ? `（${esc(p.group.split('/').pop())}）` : ''}</option>`)
    .join('') + '</optgroup>').join('')
}

export function progress(c: Chart, p: Project): { done: number; total: number } {
  const main = c.steps.filter((s) => !s.alt)
  return { done: main.filter((s) => p.steps[s.id]?.state === 'done').length, total: main.length }
}

// ============================================================
//  泳道图着色：类名 + 右上角小字
// ============================================================
const NS = 'http://www.w3.org/2000/svg'

export function paint(root: Element, c: Chart, p: Project, sel: string | null): void {
  root.querySelectorAll<SVGGElement>('.n').forEach((g) => {
    const s = c.steps.find((x) => x.id === g.dataset.id)
    if (!s) return
    const k = statusOf(p, s)
    g.classList.remove('st-done', 'st-act', 'st-todo', 'sel')
    g.classList.add('st-' + k)
    g.classList.toggle('sel', s.id === sel)
    g.querySelectorAll('.tg').forEach((x) => x.remove())
    const text = tagOf(c, p, s)
    if (!text) return
    const box = g.querySelector('.box')!
    const right = +box.getAttribute('x')! + +box.getAttribute('width')!
    const y = +box.getAttribute('y')!
    const w = text === '✓' ? 22 : 12 * [...text].length + 10
    const grp = document.createElementNS(NS, 'g')
    grp.setAttribute('class', 'tg')
    const rect = document.createElementNS(NS, 'rect')
    for (const [a, v] of Object.entries({ class: `tagbg ${k}`, x: right - w + 6, y: y - 9, width: w, height: 20, rx: 10 })) rect.setAttribute(a, String(v))
    const t = document.createElementNS(NS, 'text')
    for (const [a, v] of Object.entries({ class: 'tag', x: right - w / 2 + 6, y: y + 5, 'text-anchor': 'middle' })) t.setAttribute(a, String(v))
    t.textContent = text
    grp.append(rect, t)
    g.append(grp)
  })
}

// ============================================================
//  步骤卡
// ============================================================
export type View = {
  snap: Snapshot
  chart: Chart
  project: Project
  step: Step
  choice: SayChoice
  /** 倒计时剩余秒数；null = 没在倒计时 */
  left: number | null
  cancelled: boolean
  failure: string | null
}

export function cardHtml(v: View): string {
  const { chart: c, project: p, step: s } = v
  const k = statusOf(p, s)
  const tag = tagOf(c, p, s)
  const pill = k === 'done' ? '<span class="pill done">已完成</span>' : k === 'act' ? `<span class="pill act">${esc(tag)}</span>` : '<span class="pill">未开始</span>'
  let h = `<h4>${esc(label(s))}${pill}</h4><p class="who">${esc(c.lanes[s.lane])} · 交付：${esc(s.deliver.replace(/\{名\}|项目名称/g, p.name))}</p>`
  const st = p.steps[s.id]
  if (k === 'done') {
    h += `<p>完成于 ${esc((st?.at ?? '').replace('T', ' '))}。</p>` + (st?.quote ? `<p class="dim">原话：${esc(st.quote)}</p>` : '')
  } else if (k === 'todo') {
    const wait = s.needs.filter((n) => p.steps[n]?.state !== 'done').map((n) => label(c.steps.find((x) => x.id === n)!))
    h += wait.length ? `<p>还没轮到。先要完成：${esc(wait.join('、'))}</p>` : '<p class="dim">分支步骤：只在退回、甲方有意见或不接时出现。</p>'
  } else if (st?.state === 'running') {
    h += `<p>派活信已发给 <b>${esc(c.lanes[s.lane])}</b>。它回信后，${esc(c.boss)}自动核对交付文件，再派下一步。这一步你不用勾。</p>`
  } else if (s.kind === 'bot') {
    h += s.manual
      ? `<p>这一步要你自己开窗口和 <b>${esc(c.lanes[s.lane])}</b> 聊。聊定、文件生成后，下一步会变红。</p>`
      : `<p>等${esc(c.boss)}派活。上一步你说完成后，它会自动派出。</p>`
  } else if (canSend(c, p, s)) {
    const ticks = v.snap.ticks[`${p.dir}#${s.id}`] ?? {}
    const items = itemsFor(c, p, s, ticks)
    if (items.length) {
      h += '<ul class="chk">' + items.map((it) => `<li class="${it.ok ? 'ok' : ''}"><input type="checkbox" data-item="${it.key}" ${it.ok ? 'checked' : ''} ${it.auto ? 'disabled' : ''}>` +
        `<span><span class="t">${esc(it.text)}</span>${it.auto ? '<span class="auto">自动检测文件</span>' : ''}${it.auto && !it.ok && it.why ? `<span class="why">${esc(it.why)}</span>` : ''}</span></li>`).join('') + '</ul>'
    } else {
      h += `<p>等${esc(c.lanes[s.lane])}回复。拿到原话后填在下面，发给${esc(c.boss)}。</p>`
    }
    h += sayInputs(p, s, v.choice) + `<div id="send">${sendHtml(v)}</div>`
  } else {
    h += '<p class="dim">这一步没有要你说的话。</p>'
  }
  return h
}

function sayInputs(p: Project, s: Step, choice: SayChoice): string {
  const { variants, pick, holes } = sayParts(p, s, choice)
  const vals = choice.vals ?? {}
  let h = '<div class="say">'
  if (variants.length > 1) h += variants.map((t, i) => `<label><input type="radio" name="v" data-v="${i}" ${i === pick ? 'checked' : ''}>${esc(t)}</label>`).join('')
  h += holes.map((x) => `<label>${esc(x)}<input type="text" data-hole="${esc(x)}" value="${esc(vals[x] ?? '')}" placeholder="填${esc(x)}"></label>`).join('')
  return h + '</div>'
}

/** 发送条：已发 / 倒计时 / 可发 / 未勾完 / 失败 */
export function sendHtml(v: View): string {
  const { chart: c, project: p, step: s } = v
  const text = esc(sentence(p, s, v.choice))
  const done: Sent | undefined = v.snap.sent[`${p.dir}#${s.id}`]
  if (v.failure) return `<div class="send fail">${esc(v.failure)}<button data-act="send">重试</button></div>`
  if (done) {
    const t = new Date(done.at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
    return `<div class="send armed">${t} 已发给${esc(c.boss)}：<q>${esc(done.text)}</q><span class="dim">等它确认</span><button data-act="resend">重发</button></div>`
  }
  const ticks = v.snap.ticks[`${p.dir}#${s.id}`] ?? {}
  if (!isComplete(c, p, s, ticks, v.choice)) return `<div class="send">全部勾完后，${v.snap.countdown ? '自动' : ''}发给${esc(c.boss)}：<q>${text}</q></div>`
  if (v.left !== null) return `<div class="send armed"><b>${v.left}</b> 秒后发给${esc(c.boss)}：<q>${text}</q><button data-act="undo">撤销</button><button class="go" data-act="send">立即发</button></div>`
  return `<div class="send armed">准备好了：<q>${text}</q><button class="go" data-act="send">发给${esc(c.boss)}</button></div>`
}
