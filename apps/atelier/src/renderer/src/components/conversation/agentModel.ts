// A subagent's state, read from its item in the transcript: the conversation's line, its thread and the team view share it.
import type { ChatItem } from '../../../../shared/chat'

type AgentItem = Extract<ChatItem, { kind: 'agent' }>

/** A subagent still at work: its call open, or Claude Code saying it works in the background. */
export const agentWorking = (item: AgentItem): boolean => item.call.status === 'running' || item.working === true

/** An agent's state from its item: at work, how long, what it spent, how it ended. */
export function agentState(item: AgentItem, now: number): { running: boolean; failed: boolean; asks: boolean; elapsed: number } {
  const c = item.call
  const running = agentWorking(item)
  const outcome = /^\s*Status:\s*(done|failed|asks)\b/im.exec(c.result)?.[1]
  const sent = item.at ? Date.parse(item.at) : (item.startedAt ?? 0)
  const elapsed = running ? (sent ? now - sent : 0) : item.progress?.durationMs || (item.endedAt && sent ? item.endedAt - sent : 0)
  return { running, failed: c.status === 'error' || outcome === 'failed', asks: outcome === 'asks', elapsed: Math.max(0, elapsed) }
}
