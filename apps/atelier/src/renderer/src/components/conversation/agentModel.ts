// A subagent's state, read from its item in the transcript: the conversation's line, its thread and the team view share it.
import type { ChatItem } from '../../../../shared/chat'

/** An agent's state from its item: at work, how long, what it spent, how it ended. */
export function agentState(item: Extract<ChatItem, { kind: 'agent' }>, now: number): { running: boolean; failed: boolean; asks: boolean; elapsed: number } {
  const c = item.call
  const running = c.status === 'running' || item.working === true
  const outcome = /^\s*Status:\s*(done|failed|asks)\b/im.exec(c.result)?.[1]
  const sent = item.at ? Date.parse(item.at) : (item.startedAt ?? 0)
  const elapsed = running ? (sent ? now - sent : 0) : item.progress?.durationMs || (item.endedAt && sent ? item.endedAt - sent : 0)
  return { running, failed: c.status === 'error' || outcome === 'failed', asks: outcome === 'asks', elapsed: Math.max(0, elapsed) }
}
