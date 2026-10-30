/**
 * Where a ticket is on its way to the people who use it (2026-10-22). The release agent of a mission declares
 * the project's tracks from `.jarvis/release.md` (release_stages) and records each shipment (release_record):
 * nothing here is guessed from git or from text, it is read from what was declared.
 *
 * mcp/server.mjs reads the same thing for mission_read (releaseCells there): it can't import this file.
 */
import type { ShipmentLink } from './shipmentLinks.mjs'

/** Who lets a stage go: nobody (it follows), the person (a yes through the brain), the outside (a store review). */
export type ReleaseGate = 'auto' | 'person' | 'external'

export type ShipmentState = 'running' | 'done' | 'failed' | 'waiting_person' | 'waiting_external' | 'rolled_back'

/** One stage of a part's track (release_stage): "Staging", "Prod", "TestFlight"… */
export type ReleaseStage = {
  project: string
  /** the part it belongs to: "API", "App iOS" */
  part: string
  position: number
  /** its stable id, used by the shipments */
  key: string
  /** in the person's language */
  label: string
  gate: ReleaseGate
  irreversible: number
  /** no longer in release.md: kept for the shipments that reached it */
  retired: number
  updated_at: string
}

/** One action moving changes of a part to a stage (release_shipment), append-only. */
export type ReleaseShipment = {
  id: string
  project: string
  part: string
  /** the stage's key */
  stage: string
  state: ShipmentState
  /** the commit, tag or build shipped */
  ref: string
  /** the share of users it reached, in percent; null when it doesn't apply */
  rollout: number | null
  /** one line: what shows it got there */
  proof: string
  /** what a person would open about it, as declared — an old shipment's untyped link as kind `other` */
  links: ShipmentLink[]
  /** the shipment it redoes, after a failure */
  retries: string | null
  /** the mission brain's session */
  session: string
  run: string | null
  started_at: string
  updated_at: string
  ended_at: string | null
}

/** A shipment with the tickets it carries (release_shipment_ticket), one or many, from one or many missions. */
export type ShipmentWithTickets = ReleaseShipment & { tickets: string[] }

export type ReleaseCellState = ShipmentState | 'todo'

/** A ticket at one stage of a part: the latest shipment carrying it there, or nothing yet. */
export type ReleaseCell = {
  stage: string
  state: ReleaseCellState
  shipment: string | null
  rollout: number | null
  ref: string
}

/** A ticket on one part's track. */
export type TicketRelease = {
  ticket: string
  part: string
  /** in the track's order; a retired stage only when the ticket reached it */
  cells: ReleaseCell[]
  /** the furthest stage it is done at, null when none */
  reached: string | null
  /** done at the track's last stage, rolled out to everyone */
  atLast: boolean
}

export type ReleaseSummary = {
  /** shipments waiting for the person's yes */
  waitingPerson: number
  /** shipments waiting on the outside (a store review…) */
  waitingExternal: number
  running: number
  failed: number
  /** the tickets at the last stage of every part they touch */
  shipped: string[]
}

/** What the screen draws of a mission's releases (mission:releases). */
export type MissionReleases = {
  /** the project's stages, retired ones included */
  stages: ReleaseStage[]
  /** the shipments carrying at least one ticket of the mission */
  shipments: ShipmentWithTickets[]
  cells: TicketRelease[]
  summary: ReleaseSummary
}

const byPosition = (a: ReleaseStage, b: ReleaseStage): number => a.position - b.position || a.retired - b.retired || a.key.localeCompare(b.key)

/** Latest first: by its last change, then by its start. */
const latestFirst = (a: ReleaseShipment, b: ReleaseShipment): number =>
  b.updated_at.localeCompare(a.updated_at) || b.started_at.localeCompare(a.started_at)

/**
 * Each ticket on each part it touches, stage by stage: a cell is the latest shipment of that stage carrying the
 * ticket — so a retry that succeeded makes it done, a rollback carrying it makes it rolled back. `only` keeps the
 * tickets asked for (a mission's), the shipments still read whole.
 */
export function releaseCells(
  stages: ReleaseStage[],
  shipments: ShipmentWithTickets[],
  only?: string[],
): { cells: TicketRelease[]; summary: ReleaseSummary } {
  const keep = only ? new Set(only) : null
  const sorted = [...shipments].sort(latestFirst)
  const tickets = [...new Set(sorted.flatMap((s) => s.tickets))].filter((t) => !keep || keep.has(t))
  const order = only ? [...only].filter((t) => tickets.includes(t)) : tickets
  const cells: TicketRelease[] = []
  for (const ticket of order) {
    const parts = [...new Set(sorted.filter((s) => s.tickets.includes(ticket)).map((s) => s.part))].sort()
    for (const part of parts) {
      const track = stages.filter((s) => s.part === part).sort(byPosition)
      const row: ReleaseCell[] = []
      for (const st of track) {
        const s = sorted.find((x) => x.part === part && x.stage === st.key && x.tickets.includes(ticket))
        if (!s && st.retired) continue
        row.push({ stage: st.key, state: s?.state ?? 'todo', shipment: s?.id ?? null, rollout: s?.rollout ?? null, ref: s?.ref ?? '' })
      }
      const reached = [...row].reverse().find((c) => c.state === 'done')?.stage ?? null
      const last = track.filter((s) => !s.retired).at(-1)
      const end = last ? row.find((c) => c.stage === last.key) : undefined
      const atLast = end?.state === 'done' && (end.rollout === null || end.rollout >= 100)
      cells.push({ ticket, part, cells: row, reached, atLast })
    }
  }
  const count = (state: ShipmentState): number =>
    new Set(cells.flatMap((c) => c.cells.filter((x) => x.state === state).map((x) => x.shipment))).size
  const shipped = order.filter((t) => {
    const rows = cells.filter((c) => c.ticket === t)
    return rows.length > 0 && rows.every((c) => c.atLast)
  })
  return {
    cells,
    summary: { waitingPerson: count('waiting_person'), waitingExternal: count('waiting_external'), running: count('running'), failed: count('failed'), shipped },
  }
}

/**
 * The shipments that still wait on the person's yes. The log is append-only: a yes given shows as a new shipment, and the
 * one that waited keeps its state — five such stayed counted on a finished mission (Theo, 2026-10-30). One waits no more
 * once a later shipment went to the same stage of its part with one of its tickets, or once every ticket it carries is
 * shipped or dropped (`settled`).
 */
export function awaitingShipments<S extends ShipmentWithTickets>(shipments: S[], settled: (ticket: string) => boolean): S[] {
  return shipments.filter(
    (s) =>
      s.state === 'waiting_person' &&
      !s.tickets.every(settled) &&
      !shipments.some((y) => y !== s && y.part === s.part && y.stage === s.stage && latestFirst(y, s) < 0 && y.tickets.some((x) => s.tickets.includes(x))),
  )
}
