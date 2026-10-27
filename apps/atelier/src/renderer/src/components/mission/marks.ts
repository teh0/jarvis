import type { MissionView, TicketRow } from '../../../../shared/entities'

/**
 * What a mission's tickets did, as moments of its story (the salon of a mission, version B): read from the facts the
 * board already holds — a ticket's creation, the first agent sent to each of its steps, where it stands now (waiting on
 * you, shipped, dropped, at its last change) —, never kept apart. The mission's own green light and its end too.
 */
export type MissionMark =
  | { kind: 'go' | 'done'; id: string; at: string }
  | { kind: 'created' | 'waiting' | 'shipped' | 'dropped'; id: string; at: string; ticket: TicketRow }
  | { kind: 'step'; id: string; at: string; ticket: TicketRow; step: string }

export function missionMarks(m: MissionView): MissionMark[] {
  const out: MissionMark[] = []
  if (m.go_at) out.push({ kind: 'go', id: `go-${m.id}`, at: m.go_at })
  for (const x of m.tickets) {
    out.push({ kind: 'created', id: `created-${x.id}`, at: x.created_at, ticket: x })
    // Each step once, when its first agent left: a builder per task is still the one step « code ».
    let last = ''
    const runs = m.runs.filter((r) => r.ticket === x.id && !r.parent && r.step).sort((a, b) => a.started_at.localeCompare(b.started_at))
    for (const r of runs) {
      if (r.step === last) continue
      last = r.step
      out.push({ kind: 'step', id: `step-${r.id}`, at: r.started_at, ticket: x, step: r.step })
    }
    if (x.status === 'waiting' || x.status === 'shipped' || x.status === 'dropped') out.push({ kind: x.status, id: `${x.status}-${x.id}`, at: x.updated_at, ticket: x })
  }
  if (m.done_at) out.push({ kind: 'done', id: `done-${m.id}`, at: m.done_at })
  return out.sort((a, b) => a.at.localeCompare(b.at))
}
