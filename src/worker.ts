/**
 * [INPUT]: 依赖 orca/worker 的 OrcaWorkerApi 类型；依赖 ./core/hub 的 start；依赖 ./core/exec 的 realDeps
 * [OUTPUT]: 默认导出 activate(orca)，可选导出 deactivate()
 * [POS]: 插件 worker 入口（manifest 的 main）。只做接线：把真实的 Python 桥与 orca CLI 交给 hub
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type { OrcaWorkerApi } from 'orca/worker'
import './protocol'
import { realDeps } from './core/exec'
import { start } from './core/hub'

let hub: ReturnType<typeof start> | null = null

export default function activate(orca: OrcaWorkerApi): void {
  hub = start(orca, realDeps)
}

export function deactivate(): void {
  hub?.stop()
  hub = null
}
