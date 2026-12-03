/**
 * [INPUT]: 依赖 ./sop 的 Chart、Project、Step 类型
 * [OUTPUT]: 导出 chart()、project() 两个测试夹具
 * [POS]: src/core 的测试夹具，只给 *.test.ts 用。一张四步的小流程：主人录制 → Bot 粗剪 → 主人关卡 → 甲方审
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type { Chart, Project, Step } from './sop'

function step(id: string, lane: number, kind: Step['kind'], say: string, needs: string[] = [], extra: Partial<Step> = {}): Step {
  return { id, lane, no: id, title: `步骤${id}`, kind, how: ['第一件事', '第二件事'], needs, say, alt: false,
    manual: false, deliver: '{名}.cmproj', quote: false, check: null, files: [], ...extra }
}

export function chart(): Chart {
  return {
    flow: '课程',
    lanes: ['制片', '我', '剪辑师', '甲方'],
    me: '我', boss: '制片', client: '甲方',
    steps: [
      step('A', 1, 'me', '录完了', [], { files: [{ path: '{项目}/x.cmproj', rule: null }] }),
      step('B', 2, 'bot', '', ['A']),
      step('G', 1, 'gate', '第 {序号} 课大纲定了｜第 {几} 处要改', ['B']),
      step('C', 3, 'gate', '甲方过了，原话是：{原话}', ['G']),
    ],
    svg: '<div class="flow"><svg viewBox="0 0 100 100"></svg></div>',
    sig: [1, 2],
  }
}

export function project(over: Partial<Project> = {}): Project {
  return {
    flow: '课程', name: '3-测试课', dir: '/v/课/4. 示例系列/3-测试课', group: '个人知识管理/4. 示例系列', script: '',
    steps: {}, ready: ['A'], evidence: { A: [{ path: '/v/课/4. 示例系列/3-测试课/x.cmproj', ok: false, why: '缺文件' }] },
    updated: 1, ...over,
  }
}
