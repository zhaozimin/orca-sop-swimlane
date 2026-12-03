/**
 * [INPUT]: 依赖 ./exec 的 Deps.orca（orca CLI）
 * [OUTPUT]: 导出 sendToBoss(deps, boss, subject, body)、homeChat(deps, boss)
 * [POS]: src/core 的发信员。只发到调度 Bot 的 Home 聊天：那是主人平时和制片说话的地方，制片在那里收到就照常跑 route.py → desk.py。
 *        与 desk.py 派活用同一条通道（orca orchestration send --to bot:<名>）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type { Deps } from './exec'

type ChatRow = { id: string; home?: boolean; closed?: boolean }

/** 调度 Bot 的 Home 聊天 id；找不到就让 orca 新开 */
export async function homeChat(deps: Deps, boss: string): Promise<string> {
  const out = JSON.parse(await deps.orca(['bot', 'chats', '--bot', boss, '--json']))
  const chats: ChatRow[] = out?.result?.chats ?? []
  return chats.find((c) => c.home && !c.closed)?.id ?? 'new'
}

export async function sendToBoss(deps: Deps, boss: string, subject: string, body: string): Promise<void> {
  const chat = await homeChat(deps, boss)
  await deps.orca([
    'orchestration', 'send',
    '--to', `bot:${boss}`,
    '--chat', chat,
    '--type', 'question',
    '--subject', subject,
    '--body', body,
    '--json',
  ])
}
