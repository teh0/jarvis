import type { ReleaseStage, ShipmentWithTickets } from '../../../../shared/releases'

/** One release: the shipments that carried the same tickets of one part, stage after stage. */
export type Release = { key: string; part: string; tickets: string[]; shipments: ShipmentWithTickets[]; updated: string }

/** The shipments as releases, the latest first: those that carried the same tickets of the same part go together. */
export function releasesOf(shipments: ShipmentWithTickets[]): Release[] {
  const by = new Map<string, Release>()
  for (const s of shipments) {
    const tickets = [...s.tickets].sort()
    const key = `${s.part}\u0000${tickets.join(',')}`
    const r = by.get(key) ?? { key, part: s.part, tickets, shipments: [], updated: '' }
    r.shipments.push(s)
    if (s.updated_at > r.updated) r.updated = s.updated_at
    by.set(key, r)
  }
  return [...by.values()].sort((a, b) => b.updated.localeCompare(a.updated))
}

/** A release's latest shipment at a stage. */
export const latestAt = (x: Release, key: string): ShipmentWithTickets | undefined =>
  x.shipments.filter((s) => s.stage === key).sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0]

/** A stage on a release's pipeline: declared in release.md, or only reached (no gate known, its key for a name). */
export type TrackStage = { key: string; label: string; gate: ReleaseStage['gate'] | null; retired: boolean; declared: boolean }

/**
 * The stages a release's pipeline draws, in order: its part's stages declared in release.md (a retired one only if it
 * reached it), then any stage it reached that is declared nowhere — named by its key, in the order it got there —, so
 * a shipment is never left out, and a part with no stage declared still draws where it went.
 */
export function trackOf(x: Release, stages: ReleaseStage[]): TrackStage[] {
  const declared = stages
    .filter((s) => s.part === x.part && (!s.retired || latestAt(x, s.key)))
    .sort((a, b) => a.position - b.position)
    .map((s): TrackStage => ({ key: s.key, label: s.label, gate: s.gate, retired: !!s.retired, declared: true }))
  const known = new Set(declared.map((s) => s.key))
  const others = [...x.shipments]
    .sort((a, b) => a.started_at.localeCompare(b.started_at))
    .map((s) => s.stage)
    .filter((key, k, all) => !known.has(key) && all.indexOf(key) === k)
    .map((key): TrackStage => ({ key, label: key, gate: null, retired: false, declared: false }))
  return [...declared, ...others]
}

/** Where a release stands, as its title says it: its latest shipment at each stage read together, the most pressing first. */
export type ReleaseStanding = 'failed' | 'waiting' | 'running' | 'external' | 'done'

/**
 * A release's standing (Theo, 2026-10-30: five « Livraison en cours », one failed two days before): failed when a stage's
 * latest shipment failed or was rolled back, then waiting on your yes, at work, waiting on the outside, else done. A stage
 * redone since its failure counts by its new shipment.
 */
export function standingOf(x: Release): ReleaseStanding {
  const latest = [...new Set(x.shipments.map((s) => s.stage))].map((key) => latestAt(x, key)!.state)
  if (latest.some((s) => s === 'failed' || s === 'rolled_back')) return 'failed'
  if (latest.includes('waiting_person')) return 'waiting'
  if (latest.includes('running')) return 'running'
  if (latest.includes('waiting_external')) return 'external'
  return 'done'
}

/** The shipments waiting on your yes: each stage's latest one, across the releases given. */
export const awaitingYes = (releases: Release[]): ShipmentWithTickets[] =>
  releases.flatMap((x) => [...new Set(x.shipments.map((s) => s.stage))].map((key) => latestAt(x, key)!)).filter((s) => s.state === 'waiting_person')

/** Shipments by the day they last changed, the latest day first, each day's in the order given: `day` a local `YYYY-MM-DD`. */
export function byDay(shipments: ShipmentWithTickets[]): { day: string; shipments: ShipmentWithTickets[] }[] {
  const days = new Map<string, ShipmentWithTickets[]>()
  for (const s of shipments) {
    const d = new Date(s.updated_at)
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    days.set(day, [...(days.get(day) ?? []), s])
  }
  return [...days].sort(([a], [b]) => b.localeCompare(a)).map(([day, list]) => ({ day, shipments: list }))
}
