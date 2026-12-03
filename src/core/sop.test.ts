/**
 * [INPUT]: 依赖 orca/testing 的 test、assert；依赖 ./sop 的规则；依赖 ./fixture 的夹具
 * [OUTPUT]: 规则层单元测试
 * [POS]: src/core/sop.ts 的回归测试：着色、小字、清单、拼句、完成判定、状态栏汇总
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { assert, test } from 'orca/testing'
import { chart, project } from './fixture'
import { canSend, checklist, isComplete, pickProject, sentence, statusOf, summary, tagOf } from './sop'

const c = chart()
const S = (id: string) => c.steps.find((s) => s.id === id)!

test('状态：done 绿、ready 与 running 红、其余淡', () => {
  const p = project({ steps: { A: { state: 'done' }, B: { state: 'running' } }, ready: ['G'] })
  assert.equal(statusOf(p, S('A')), 'done')
  assert.equal(statusOf(p, S('B')), 'act')
  assert.equal(statusOf(p, S('G')), 'act')
  assert.equal(statusOf(p, S('C')), 'todo')
  assert.equal(tagOf(c, p, S('A')), '✓')
  assert.equal(tagOf(c, p, S('B')), '剪辑师在做')
  assert.equal(tagOf(c, p, S('G')), '等你')
})

test('清单：手动条取 how，自动条取交付文件证据', () => {
  const p = project()
  const items = checklist(p, S('A'), { m0: true })
  assert.deepEqual(items.map((i) => [i.text, i.auto, i.ok]), [['第一件事', false, true], ['第二件事', false, false], ['x.cmproj', true, false]])
})

test('flow_steps.py 写了 check 就用它代替 how', () => {
  const s = { ...S('A'), check: ['开麦克风降噪'] }
  assert.deepEqual(checklist(project({ evidence: {} }), s).map((i) => i.text), ['开麦克风降噪'])
})

test('完成判定：手动条全勾 + 文件到位 + 占位填完', () => {
  const ticks = { m0: true, m1: true }
  assert.equal(isComplete(c, project(), S('A'), ticks), false) // 文件还没到
  const ok = project({ evidence: { A: [{ path: 'x', ok: true, why: '' }] } })
  assert.equal(isComplete(c, ok, S('A'), ticks), true)
  const g = project({ ready: ['G'] })
  assert.equal(isComplete(c, g, S('G'), ticks, { v: 1 }), false) // 选了第二种说法，要填 {几}
  assert.equal(isComplete(c, g, S('G'), ticks, { v: 1, vals: { 几: '3' } }), true)
})

test('拼句：以项目名开头，自动填序号', () => {
  const p = project({ ready: ['G'] })
  assert.equal(sentence(p, S('A')), '3-测试课：录完了')
  assert.equal(sentence(p, S('G')), '3-测试课：第 3 课大纲定了')
  assert.equal(sentence(p, S('G'), { v: 1, vals: { 几: '2' } }), '3-测试课：第 2 处要改')
})

test('甲方步骤没有清单，只要原话', () => {
  const p = project({ ready: ['C'] })
  assert.equal(canSend(c, p, S('C')), true)
  assert.equal(isComplete(c, p, S('C'), {}), false)
  assert.equal(isComplete(c, p, S('C'), {}, { vals: { 原话: '可以' } }), true)
  assert.equal(canSend(c, p, S('B')), false) // Bot 的步骤不能代发
})

test('状态栏：有等你的步骤就标红', () => {
  assert.equal(summary({ 课程: c }, []).text, 'SOP · 无进行中')
  const s = summary({ 课程: c }, [project()])
  assert.equal(s.tone, 'danger')
  assert.equal(s.text, 'SOP · 3-测试课 · 等你：步骤A')
  assert.equal(summary({ 课程: c }, [project({ ready: ['B'] })]).tone, 'success')
})

test('默认项目：记住的优先，否则最近更新的', () => {
  const a = project({ dir: '/a', updated: 1 }), b = project({ dir: '/b', updated: 9 })
  assert.equal(pickProject([a, b], null)?.dir, '/b')
  assert.equal(pickProject([a, b], '/a')?.dir, '/a')
  assert.equal(pickProject([a, b], '/gone')?.dir, '/b')
})
