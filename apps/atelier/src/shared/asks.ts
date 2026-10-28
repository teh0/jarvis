import type { TicketRow } from './entities.js'

type Waits = Pick<TicketRow, 'status' | 'wait_kind' | 'wait_text'>

/**
 * Whether a ticket asks the user something right now — the one rule behind every red count and amber skin. Only a
 * real ask counts: a test or a question it waits on, a release while a shipment of its mission waits on the user's
 * yes (`gates`, its release_record shipments in waiting_person), or a sentence written for the user with no kind.
 * A ticket `ready` (done, held for a grouped release) never asks; neither does a release wait with no gate open
 * (2026-10-28: APP-51, held for the mission's end, lit the red badge while nothing asked anything).
 */
export function asksUser(x: Waits, gates: number | undefined): boolean {
  if (x.status !== 'waiting') return false
  if (x.wait_kind === 'test' || x.wait_kind === 'question') return true
  if (x.wait_kind === 'release') return (gates ?? 0) > 0
  return !!x.wait_text?.trim()
}

/** A mission's tickets that ask the user something now, in its order. */
export function ticketsAsking<T extends Waits>(m: { tickets: readonly T[]; gates?: number }): T[] {
  return m.tickets.filter((x) => asksUser(x, m.gates))
}
