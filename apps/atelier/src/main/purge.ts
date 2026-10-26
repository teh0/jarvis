import { execFile } from 'node:child_process'
import { prsState, type TicketPr } from '../shared/pr.js'

/**
 * The working folders that can go (Theo, 2026-10-14): a ticket's worktree is a whole copy of the
 * repo with its installs — one to four gigabytes — and it outlives its ticket. Once the ticket is
 * in main, nothing in it is needed: its code is in main, its conversation in Claude Code's history,
 * its plan and demo in Jarvis; opening it again rebuilds the folder from its branch.
 */

export type { Purgeable, PurgeItem, PurgeProgress, PurgeResult } from '../shared/types.js'
import type { Purgeable } from '../shared/types.js'

type TicketLike = { id: string; project: string; worktree: string; prs: readonly TicketPr[] }

/**
 * Which ticket folders can go: in main (shipped by its mission, or its PR merged), with no
 * session open on it, and still on disk.
 */
export function purgeableTickets(
  tickets: readonly TicketLike[],
  ctx: { shipped: ReadonlySet<string>; busy: ReadonlySet<string>; exists: (path: string) => boolean },
): Purgeable[] {
  return tickets
    .filter((t) => t.worktree && !ctx.busy.has(t.id) && ctx.exists(t.worktree))
    .flatMap((t): Purgeable[] =>
      ctx.shipped.has(t.id)
        ? [{ id: t.id, project: t.project, path: t.worktree, reason: 'shipped' }]
        : prsState(t.prs) === 'MERGED'
          ? [{ id: t.id, project: t.project, path: t.worktree, reason: 'merged' }]
          : [],
    )
}

/** A folder's size on disk, in bytes (`du`, which counts what really takes room); 0 if unknown. */
export function sizeOf(path: string): Promise<number> {
  return new Promise((resolve) =>
    execFile('du', ['-sk', path], { encoding: 'utf8' }, (e, out) => resolve(e ? 0 : Number(out.split('\t')[0]) * 1024 || 0)),
  )
}

type MissionLike = { id: string; project: string; folder?: string; status: string; session: string }

/**
 * Which mission folders can go: the mission is done — its tickets in main —, its brain not at work, the folder
 * still on disk. One folder per mission since 2026-10-22, where every step of every ticket worked.
 */
export function purgeableMissions(
  missions: readonly MissionLike[],
  ctx: { busy: ReadonlySet<string>; exists: (path: string) => boolean },
): Purgeable[] {
  return missions
    .filter((m) => m.status === 'done' && m.folder && !ctx.busy.has(m.session) && ctx.exists(m.folder))
    .map((m) => ({ id: m.id, project: m.project, path: m.folder!, reason: 'missionDone' }))
}
