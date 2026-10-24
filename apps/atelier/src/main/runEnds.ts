/**
 * WHEN AN AGENT OF A MISSION ENDS, AS THE SESSION'S PROCESS TELLS IT.
 *
 * A mission's run opens at its Agent call (main/trail.ts) and closes at its SubagentStop — which never fires for an
 * agent stopped in the background: the six planners of APP-30 to APP-35, stopped by their brain at 11:02 on
 * 2026-10-24, were still shown « au travail » nine hours later. The SDK says it though, twice: `task_updated` the
 * moment the task is killed or fails (keyed by its task id, named at `task_started`), and `task_notification` once it
 * lets the session know — a notification the session can absorb mid-turn. Either one closes the run.
 */

export type RunEnd = { call: string; outcome: 'done' | 'failed' | 'stopped' }

type TaskMessage = {
  type?: string
  subtype?: string
  task_id?: string
  tool_use_id?: string
  status?: string
  patch?: { status?: string }
}

/**
 * The run a message of the session's process ends, if any. `calls` maps a task id to the Agent call that started
 * it, filled here from `task_started`. A task that completes is left to its answer or its notification: they carry
 * its `Status:` line and its summary.
 */
export function runEndOf(m: unknown, calls: Map<string, string>): RunEnd | null {
  const s = m as TaskMessage
  if (s?.type !== 'system') return null
  if (s.subtype === 'task_started' && s.task_id && s.tool_use_id) {
    calls.set(s.task_id, s.tool_use_id)
    return null
  }
  if (s.subtype === 'task_updated' && s.task_id) {
    const status = s.patch?.status
    const call = calls.get(s.task_id)
    if (!call || (status !== 'killed' && status !== 'failed')) return null
    return { call, outcome: status === 'failed' ? 'failed' : 'stopped' }
  }
  if (s.subtype === 'task_notification' && s.tool_use_id)
    return { call: s.tool_use_id, outcome: s.status === 'failed' ? 'failed' : s.status === 'completed' ? 'done' : 'stopped' }
  return null
}
