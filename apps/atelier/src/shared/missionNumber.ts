/**
 * A ticket's number within its mission: '#3' is the third ticket the mission
 * created. Derived from the facts (its creation time, then its global number),
 * never stored: a dropped ticket keeps its number, and a state change never
 * shifts one. The global ref ('APP-55') stays for search, the AI and outside a
 * mission.
 */
type Numbered = { id: string; created_at: string; number: number | null }

const cache = new WeakMap<readonly Numbered[], Map<string, number>>()

/** Each ticket's id → its 1-based place in the mission, in creation order. */
export function missionTicketNumber(mission: { tickets: readonly Numbered[] }): Map<string, number> {
  const hit = cache.get(mission.tickets)
  if (hit) return hit
  const sorted = [...mission.tickets].sort((a, b) =>
    a.created_at.localeCompare(b.created_at) || (a.number ?? Infinity) - (b.number ?? Infinity) || a.id.localeCompare(b.id))
  const out = new Map(sorted.map((x, i) => [x.id, i + 1]))
  cache.set(mission.tickets, out)
  return out
}

/** A ticket's tag in its mission: '#3'; nothing for a ticket it does not hold. */
export function missionTicketTag(mission: { tickets: readonly Numbered[] }, id: string): string {
  const n = missionTicketNumber(mission).get(id)
  return n ? `#${n}` : ''
}
