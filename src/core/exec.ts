/**
 * [INPUT]: 依赖 node:child_process 的 execFile、node:fs 的 existsSync、node:path；依赖 bridge/sop_bridge.py
 * [OUTPUT]: 导出 Deps 类型（flows、bridge、orca 三个外部调用）与 realDeps(settings) 工厂
 * [POS]: src/core 的唯一出口：插件碰外部世界（Python 调度脚本、orca 命令）只经过这里。
 *        hub.ts 只依赖 Deps 类型，测试时换成假实现
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'

export type Deps = {
  /** bridge/flows.json 里登记的流程名，例：课程、商单、内容 */
  flows(): string[]
  /** 运行 sop_bridge.py <cmd> <flow>，返回解析后的 JSON */
  bridge(cmd: 'chart' | 'projects', flow: string): Promise<unknown>
  /** 运行 orca CLI，返回 stdout */
  orca(args: string[]): Promise<string>
}

export type ExecSettings = { python?: string; orcaCli?: string }

// ---- 路径 ----
const HERE = path.dirname(fileURLToPath(import.meta.url))
export const BRIDGE = path.resolve(HERE, '../../bridge/sop_bridge.py')
const PYTHONS = ['/opt/homebrew/bin/python3', '/usr/local/bin/python3', '/usr/bin/python3']
const ORCA = '/Applications/Orca.app/Contents/Resources/bin/orca'
const TIMEOUT_MS = 30_000

function pick(own: string | undefined, fallbacks: string[]): string {
  if (own?.trim()) return own.trim()
  return fallbacks.find((p) => existsSync(p)) ?? fallbacks[fallbacks.length - 1]!
}

function run(file: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(file, args, { timeout: TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } },
      (err, stdout, stderr) => {
        if (err) reject(new Error((stderr || stdout || err.message).trim().split('\n').slice(-3).join('\n')))
        else resolve(stdout)
      })
  })
}

export function realDeps(s: ExecSettings): Deps {
  const python = pick(s.python, PYTHONS)
  const orca = pick(s.orcaCli, [ORCA, 'orca'])
  return {
    flows: () => Object.keys(JSON.parse(readFileSync(path.join(path.dirname(BRIDGE), 'flows.json'), 'utf8'))),
    bridge: async (cmd, flow) => JSON.parse(await run(python, ['-B', BRIDGE, cmd, flow])),
    orca: (args) => run(orca, args),
  }
}
