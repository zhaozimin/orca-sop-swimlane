/**
 * [INPUT]: 依赖 orca/worker 的 OrcaWorkerApi（panels、storage、settings、host、log）；依赖 ./exec 的 Deps；
 *          依赖 ./send 的 sendToBoss；依赖 ./sop 的 stepKey、label、summary、statusOf；依赖 ../protocol 的 Snapshot
 * [OUTPUT]: 导出 start(orca, makeDeps, opts) → { poll, stop }
 * [POS]: worker 的大脑。定时跑桥读 进度.json，与上次比对，有变化才推给面板、更新状态栏；
 *        保管勾选（ticks）与已发记录（sent），步骤变成 done 就清掉，防止返工时旧勾选让它自动再发一次。
 *        src/worker.ts 只把真实 Deps 接进来；测试换假 Deps
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type { OrcaWorkerApi } from 'orca/worker'
import type { Sent, Snapshot } from '../protocol'
import type { Deps, ExecSettings } from './exec'
import { sendToBoss } from './send'
import { type Chart, type Project, label, statusOf, summary } from './sop'

// ---- 常量 ----
const CHART_EVERY = 6 // 每 6 次轮询重画一次泳道图：flow_steps.py 改了能跟上，又不每次都画
const STATUS_ID = 'sop-status'

type Opts = { autoPoll?: boolean }

class Coded extends Error {
  constructor(public code: string, message: string) { super(message) }
}

export function start(orca: OrcaWorkerApi, makeDeps: (s: ExecSettings) => Deps, opts: Opts = {}) {
  const charts: Record<string, Chart> = {}
  let projects: Project[] = []
  let ticks: Snapshot['ticks'] = {}
  let sent: Snapshot['sent'] = {}
  let selected: string | null = null
  let errors: string[] = []
  let countdown = 3
  let last = ''
  let round = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  let stopped = false
  const loaded = (async () => {
    ticks = ((await orca.storage.get('ticks')) as Snapshot['ticks']) ?? {}
    sent = ((await orca.storage.get('sent')) as Snapshot['sent']) ?? {}
    selected = ((await orca.storage.get('selected')) as string | null) ?? null
  })()

  // ============================================================
  //  读
  // ============================================================
  async function settings() {
    const all = (await orca.settings.get()) as Record<string, unknown>
    countdown = typeof all.countdown === 'number' ? all.countdown : 3
    return {
      exec: { python: String(all.python ?? ''), orcaCli: String(all.orcaCli ?? '') },
      interval: Math.max(2, typeof all.interval === 'number' ? all.interval : 5),
    }
  }

  async function poll(): Promise<void> {
    await loaded
    const { exec } = await settings()
    const deps = makeDeps(exec)
    const errs: string[] = []
    const fresh: Project[] = []
    let flows: string[] = []
    try { flows = deps.flows() } catch (e) { errs.push(`读 flows.json 失败：${(e as Error).message}`) }
    for (const flow of flows) {
      if (!charts[flow] || round % CHART_EVERY === 0) {
        try { charts[flow] = (await deps.bridge('chart', flow)) as Chart } catch (e) { errs.push(`${flow}流程图：${(e as Error).message}`) }
      }
      try {
        fresh.push(...((await deps.bridge('projects', flow)) as Project[]))
      } catch (e) {
        errs.push(`${flow}进度：${(e as Error).message}`)
        fresh.push(...projects.filter((p) => p.flow === flow)) // 读不到就留着上次的，面板不至于一下子空掉
      }
    }
    round += 1
    projects = fresh
    errors = errs
    if (!errs.length) await prune()
    await publish()
  }

  /** 步骤已完成或项目已结束：勾选与已发记录作废 */
  async function prune() {
    const live = new Map(projects.map((p) => [p.dir, p]))
    const dead = (key: string) => {
      const [dir, id] = splitKey(key)
      const p = live.get(dir)
      const s = p && charts[p.flow]?.steps.find((x) => x.id === id)
      return !p || !s || statusOf(p, s) === 'done'
    }
    let changed = false
    for (const box of [ticks, sent] as Record<string, unknown>[]) {
      for (const key of Object.keys(box)) if (dead(key)) { delete box[key]; changed = true }
    }
    if (changed) await save()
  }

  async function save() {
    await orca.storage.set('ticks', ticks)
    await orca.storage.set('sent', sent as unknown as Record<string, never>)
  }

  // ============================================================
  //  推
  // ============================================================
  function snapshot(): Snapshot {
    return { charts, projects, ticks, sent, selected, countdown, errors }
  }

  async function publish() {
    const snap = snapshot()
    const json = JSON.stringify(snap)
    if (json === last) return
    last = json
    orca.panels.post('sop.changed', snap)
    const sum = errors.length
      ? { text: 'SOP · 读取出错', tone: 'warning' as const, tooltip: errors.join('\n') }
      : summary(charts, projects)
    try { await orca.host.call('statusBar.update', { id: STATUS_ID, ...sum }) } catch (e) { orca.log(`状态栏：${(e as Error).message}`) }
  }

  // ============================================================
  //  面板请求
  // ============================================================
  orca.panels.handle('sop.snapshot', async () => {
    if (!round) await poll()
    return snapshot()
  })

  orca.panels.handle('sop.tick', async ({ key, item, on }) => {
    await loaded
    const box = (ticks[key] ??= {})
    if (on) box[item] = true
    else delete box[item]
    await save()
    await publish()
    return { ok: true as const }
  })

  orca.panels.handle('sop.select', async ({ dir }) => {
    selected = dir
    await orca.storage.set('selected', dir)
    return { ok: true as const }
  })

  orca.panels.handle('sop.send', async ({ flow, dir, id, text, detail, force }) => {
    await loaded
    const key = `${dir}#${id}`
    if (sent[key] && !force) throw new Coded('already_sent', `这一步已经发过：「${sent[key]!.text}」`)
    const chart = charts[flow]
    const p = projects.find((x) => x.dir === dir)
    const s = chart?.steps.find((x) => x.id === id)
    if (!chart || !p || !s) throw new Coded('not_found', '找不到这个项目或步骤，可能刚被推进了')
    const { exec } = await settings()
    const body = `${text}\n\n——SOP 面板代发：${chart.me}勾完了「${label(s)}」的清单。\n${detail}`
    try {
      await sendToBoss(makeDeps(exec), chart.boss, p.name, body)
    } catch (e) {
      throw new Coded('send_failed', `发给${chart.boss}失败：${(e as Error).message}`)
    }
    const rec: Sent = { at: Date.now(), text }
    sent[key] = rec
    delete ticks[key]
    await save()
    orca.log(`已发给${chart.boss}：${text}`)
    await publish()
    return { ok: true as const, sent: rec }
  })

  // ============================================================
  //  轮询
  // ============================================================
  async function loop() {
    if (stopped) return
    try { await poll() } catch (e) { orca.log(`轮询失败：${(e as Error).message}`) }
    const { interval } = await settings()
    if (!stopped) timer = setTimeout(loop, interval * 1000)
  }
  if (opts.autoPoll !== false) void loop()

  return {
    poll,
    stop() { stopped = true; if (timer) clearTimeout(timer) },
  }
}

function splitKey(key: string): [string, string] {
  const i = key.lastIndexOf('#')
  return [key.slice(0, i), key.slice(i + 1)]
}
