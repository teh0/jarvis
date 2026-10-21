/**
 * A ticket's board state: what YOU have to do on it. See
 * docs/decisions/010-deux-etats-par-ticket.md.
 *
 * It is never stored. It is read from facts — does the ticket session exist,
 * what did it declare with ticket_state, is a question waiting for an answer.
 */
import type { Progress } from './progress.js'
import { t } from './i18n/index.js'
import type { DemoFacts } from './demo.js'
import type { TicketRow } from './entities.js'
import { prsState } from './pr.js'

export type BoardState = 'todo' | 'inProgress' | 'waitingOnYou' | 'toReview'

/** What the board shows of a ticket: its column, and how far its work has got. */
export type BoardStatus = {
  state: BoardState
  progress: Progress | null
  /** the subagents working for the ticket's live session */
  subagents: number
  /** « en cours », but its session doesn't run: cut off (Jarvis restarted, stopped) — it stays in its column */
  interrupted?: boolean
  /** what the ticket's demo says; null for a ticket without a demo (decision 015) */
  demo: DemoFacts | null
}

/** What the rail shows beside « Tickets »: how many wait on you, were cut off, work, wait to be checked, wait to ship. */
export type BoardSummary = { waitingOnYou: number; interrupted: number; inProgress: number; toReview: number; toShip: number }

/**
 * The board's four columns. They never change, whatever the ticket goes
 * through: a new step doesn't add a column.
 *
 * The tint is a state token (docs/design/langage.md): it follows the theme,
 * and amber keeps its single role across the whole atelier — what is waiting
 * for a decision from you.
 */
export const BOARD_COLUMNS: { id: BoardState; title: string; tint: string }[] = [
  { id: 'todo', title: t('design.state.todo'), tint: 'var(--etat-neutre)' },
  { id: 'inProgress', title: t('design.state.inProgress'), tint: 'var(--etat-actif)' },
  { id: 'waitingOnYou', title: t('design.state.waitingOnYou'), tint: 'var(--etat-attention)' },
  { id: 'toReview', title: t('design.state.toReview'), tint: 'var(--etat-succes)' },
]

/**
 * A ticket carried by the jarvis:ticket skill: the session says where it is with
 * ticket_state, and the board reads it. A question waits on you first.
 */
export function lifeBoardState(life: string, question: boolean): BoardState {
  if (question) return 'waitingOnYou'
  if (life === 'to_test' || life === 'ready') return 'toReview'
  if (life === 'waiting') return 'waitingOnYou'
  return 'inProgress'
}

/**
 * The tickets it waits on whose PR isn't merged yet (its `blocked_by`): it doesn't start before — a task
 * cut in tickets that ship in order, the API in prod before the SDK that calls it (Theo, 2026-10-19). A
 * ticket already started waits on nothing: its session goes on. The MCP server (mcp/server.mjs) says the same.
 */
export function waitingOn(t: TicketRow, all: TicketRow[]): TicketRow[] {
  if (t.driver === 'skill') return []
  const ids = (t.blocked_by ?? '').split(',').filter(Boolean)
  return all.filter((b) => ids.includes(b.id) && prsState(b.prs) !== 'MERGED')
}
