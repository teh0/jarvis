import type { MissionView, TicketRow } from '../../../../shared/entities'
import { asksUser } from '../../../../shared/asks'

/**
 * What a mission's tickets did, as moments of its story (the channel of a mission): read from the facts the
 * board already holds — a ticket's creation, the first agent sent to each of its steps, where it stands now (asking
 * you, ready, shipped, dropped, at its last change) —, never kept apart. The mission's own green light and its end too.
 */
export type MissionMark =
  | { kind: 'go' | 'done'; id: string; at: string }
  | { kind: 'created' | 'waiting' | 'ready' | 'shipped' | 'dropped'; id: string; at: string; ticket: TicketRow }
  | { kind: 'step'; id: string; at: string; ticket: TicketRow; step: string }

export function missionMarks(m: MissionView): MissionMark[] {
  const out: MissionMark[] = []
  if (m.go_at) out.push({ kind: 'go', id: `go-${m.id}`, at: m.go_at })
  for (const x of m.tickets) {
    out.push({ kind: 'created', id: `created-${x.id}`, at: x.created_at, ticket: x })
    // Each step once, when its first agent left: a builder per task is still the one step 'code'.
    let last = ''
    const runs = m.runs.filter((r) => r.ticket === x.id && !r.parent && r.step).sort((a, b) => a.started_at.localeCompare(b.started_at))
    for (const r of runs) {
      if (r.step === last) continue
      last = r.step
      out.push({ kind: 'step', id: `step-${r.id}`, at: r.started_at, ticket: x, step: r.step })
    }
    // A wait is a moment only when it asks you something (shared/asks.ts).
    if (asksUser(x, m.gates ?? 0) || x.status === 'ready' || x.status === 'shipped' || x.status === 'dropped') {
      const kind = x.status as 'waiting' | 'ready' | 'shipped' | 'dropped'
      out.push({ kind, id: `${kind}-${x.id}`, at: x.updated_at, ticket: x })
    }
  }
  if (m.done_at) out.push({ kind: 'done', id: `done-${m.id}`, at: m.done_at })
  return out.sort((a, b) => a.at.localeCompare(b.at))
}

export type StepMark = Extract<MissionMark, { kind: 'step' }>
/** Within half an hour, the steps of one ticket that follow each other are one moment (Theo: four near-identical lines). */
const FOLD_MS = 30 * 60 * 1000

/** The marks in runs: a ticket's steps one after the other in one run, every other mark alone. */
export function foldSteps(marks: MissionMark[]): MissionMark[][] {
  const out: MissionMark[][] = []
  for (const mark of marks) {
    const last = out.at(-1)
    const prev = last?.at(-1)
    if (last && prev && mark.kind === 'step' && prev.kind === 'step' && prev.ticket.id === mark.ticket.id && Date.parse(mark.at) - Date.parse(prev.at) <= FOLD_MS) last.push(mark)
    else out.push([mark])
  }
  return out
}
