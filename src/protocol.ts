/**
 * [INPUT]: 依赖 ./core/sop 的 Chart、Project 类型
 * [OUTPUT]: 导出 Snapshot、Sent 类型；向 'orca' 模块声明面板 ↔ worker 的请求与推送
 * [POS]: 面板与 worker 之间的唯一契约。src/worker.ts（经 core/hub.ts）实现，src/panel/main.ts 调用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type { Chart, Project } from './core/sop'

/** 已代发的一句话。键 = stepKey(项目, 步骤)；步骤变成 done 后由 worker 清掉 */
export type Sent = { at: number; text: string }

export type Snapshot = {
  charts: Record<string, Chart>
  projects: Project[]
  /** 键 = stepKey；值 = 手动条的勾选（m0、m1…） */
  ticks: Record<string, Record<string, boolean>>
  sent: Record<string, Sent>
  /** 面板上次选的项目目录 */
  selected: string | null
  countdown: number
  /** 桥或发送出错的原文，面板顶部显示 */
  errors: string[]
}

declare module 'orca' {
  interface PluginRequests {
    /** 当前快照；worker 还没轮询过就先跑一次 */
    'sop.snapshot': { output: Snapshot }
    /** 勾或取消一条手动条 */
    'sop.tick': { input: { key: string; item: string; on: boolean }; output: { ok: true } }
    /** 记住面板选的项目 */
    'sop.select': { input: { dir: string }; output: { ok: true } }
    /** 把一句话发给调度 Bot（制片）。同一步已发过就拒绝，除非 force */
    'sop.send': {
      input: { flow: string; dir: string; id: string; text: string; detail: string; force?: boolean }
      output: { ok: true; sent: Sent }
    }
  }
  interface PluginPanelEvents {
    /** 快照有变化（进度.json、勾选、发送）时推给所有打开的面板 */
    'sop.changed': Snapshot
  }
}
