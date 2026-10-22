import type { MissionView } from './entities'
import type { TrailEvent } from './trail'

/**
 * « T'attend » read from the facts (Theo, 2026-10-22): a question one of the mission's agents asked the person and
 * that waits, recorded by the hooks with who asked it — the ticket that agent works on waits on the person until
 * it's answered, the question on its card. A question of the brain itself moves no ticket.
 */
export function withAsks(m: MissionView, events: TrailEvent[]): MissionView {
  const open = new Map<string, TrailEvent>()
  for (const e of events) {
    if (e.kind !== 'ask' || !e.id || (e.session && e.session !== m.session)) continue
    if (e.state === 'running') open.set(e.id, e)
    else open.delete(e.id)
  }
  const waiting = new Map<string, string>()
  for (const e of open.values()) {
    // The agent that asked, or the one above it: a builder's question is its implementer's ticket's.
    let run = m.runs.find((r) => r.id === e.call)
    while (run && !run.ticket && run.parent) run = m.runs.find((r) => r.id === run?.parent)
    if (run?.ticket && !run.ended_at) waiting.set(run.ticket, e.description ?? '')
  }
  if (waiting.size === 0) return m
  return {
    ...m,
    tickets: m.tickets.map((x) => (waiting.has(x.id) && x.status !== 'shipped' && x.status !== 'dropped' ? { ...x, status: 'waiting', wait_kind: 'question', wait_text: waiting.get(x.id) || x.wait_text } : x)),
  }
}
