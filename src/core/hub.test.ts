/**
 * [INPUT]: 依赖 orca/testing 的 mountWorker、mockHost；依赖 ./hub 的 start；依赖 ./fixture 的夹具
 * [OUTPUT]: worker 单元测试
 * [POS]: src/core/hub.ts 的回归测试。用假的桥与假的 orca 命令：不跑 Python，不真的给制片发消息
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { assert, mockHost, mountWorker, test } from 'orca/testing'
import type { OrcaWorkerApi } from 'orca/worker'
import '../protocol'
import type { Deps } from './exec'
import { chart, project } from './fixture'
import { start } from './hub'
import type { Project } from './sop'

function fake(state: { projects: Project[] }) {
  const calls: string[][] = []
  const deps: Deps = {
    flows: () => ['课程'],
    bridge: async (cmd) => (cmd === 'chart' ? chart() : state.projects),
    orca: async (args) => {
      calls.push(args)
      if (args[0] === 'bot') return JSON.stringify({ result: { chats: [{ id: 'home-1', home: true }, { id: 'x', home: false }] } })
      return '{"ok":true}'
    },
  }
  return { deps, calls }
}

async function mount(state: { projects: Project[] }) {
  const f = fake(state)
  let hub: ReturnType<typeof start> | null = null
  const worker = await mountWorker({ default: (orca: OrcaWorkerApi) => { hub = start(orca, () => f.deps, { autoPoll: false }) } },
    { host: mockHost({ settings: { countdown: 3, interval: 5 } }) })
  return { worker, f, hub: () => hub! }
}

test('快照：读到流程图与项目，状态栏写出等你的步骤', async () => {
  const { worker } = await mount({ projects: [project()] })
  const snap = await worker.request('sop.snapshot')
  assert.equal(snap.projects.length, 1)
  assert.equal(snap.charts['课程']?.boss, '制片')
  assert.equal(snap.countdown, 3)
  assert.deepEqual(snap.errors, [])
  await worker.deactivate()
})

test('发送：发到制片的 Home 聊天，记下已发，清掉勾选；重复发被拒', async () => {
  const state = { projects: [project()] }
  const { worker, f } = await mount(state)
  await worker.request('sop.snapshot')
  const key = `${state.projects[0]!.dir}#A`
  await worker.request('sop.tick', { key, item: 'm0', on: true })
  const r = await worker.request('sop.send', { flow: '课程', dir: state.projects[0]!.dir, id: 'A', text: '3-测试课：录完了', detail: '✓ 第一件事' })
  assert.equal(r.sent.text, '3-测试课：录完了')
  const send = f.calls.find((a) => a[0] === 'orchestration')!
  assert.deepEqual(send.slice(0, 8), ['orchestration', 'send', '--to', 'bot:制片', '--chat', 'home-1', '--type', 'question'])
  assert.equal(send[send.indexOf('--subject') + 1], '3-测试课')
  assert.match(send[send.indexOf('--body') + 1]!, /^3-测试课：录完了\n\n——SOP 面板代发/)
  const snap = await worker.request('sop.snapshot')
  assert.equal(snap.ticks[key], undefined)
  assert.ok(snap.sent[key])
  await assert.rejects(worker.request('sop.send', { flow: '课程', dir: state.projects[0]!.dir, id: 'A', text: 'x', detail: '' }))
  await worker.deactivate()
})

test('步骤完成后：已发记录与勾选作废，返工时不会自动再发', async () => {
  const state = { projects: [project()] }
  const { worker, hub } = await mount(state)
  await worker.request('sop.snapshot')
  const dir = state.projects[0]!.dir
  await worker.request('sop.send', { flow: '课程', dir, id: 'A', text: 't', detail: '' })
  await worker.request('sop.tick', { key: `${dir}#A`, item: 'm1', on: true })
  state.projects = [project({ steps: { A: { state: 'done' } }, ready: ['B'] })]
  await hub().poll()
  const snap = await worker.request('sop.snapshot')
  assert.deepEqual(snap.sent, {})
  assert.deepEqual(snap.ticks, {})
  await worker.deactivate()
})

test('桥出错：错误进快照，勾选不被误删', async () => {
  const state = { projects: [project()] }
  const { worker, f, hub } = await mount(state)
  await worker.request('sop.snapshot')
  const dir = state.projects[0]!.dir
  await worker.request('sop.tick', { key: `${dir}#A`, item: 'm0', on: true })
  f.deps.bridge = async () => { throw new Error('python3 不见了') }
  await hub().poll()
  const snap = await worker.request('sop.snapshot')
  assert.ok(snap.errors.some((e) => e.includes('python3 不见了')))
  assert.deepEqual(snap.ticks[`${dir}#A`], { m0: true })
  await worker.deactivate()
})
