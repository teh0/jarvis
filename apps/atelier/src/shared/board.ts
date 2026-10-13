/**
 * A ticket's board state: what YOU have to do on it. See
 * docs/decisions/010-deux-etats-par-ticket.md.
 *
 * It is never stored. It is read from facts — does the workflow session exist,
 * is it alive, is it answering, is it waiting for an answer — because a column
 * that depends on someone remembering to change a label always ends up lying.
 */
import type { Progress } from './progress.js'
import { t } from './i18n/index.js'
import type { DemoFacts } from './demo.js'

export type BoardState = 'todo' | 'inProgress' | 'waitingOnYou' | 'toReview'

/** What the board shows of a ticket: its column, and how far its workflow has got. */
export type BoardStatus = {
  state: BoardState
  progress: Progress | null
  /** the subagents working for the workflow's live session */
  subagents: number
  /** what the ticket's demo says; null for a ticket without a demo (decision 015) */
  demo: DemoFacts | null
}

/**
 * The board's four columns. They never change, whatever the workflow: adding a
 * stage to a workflow doesn't add a column.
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

/** The facts the state is derived from, gathered by the main process. */
export type SessionFacts = {
  /** does the ticket have a workflow session, open or closed? */
  hasSession: boolean
  /** is its session closed (`ended_at`)? */
  ended: boolean
  /** is its pseudo-terminal running? */
  alive: boolean
  /** is it answering right now (UserPromptSubmit / Stop hooks)? */
  busy: boolean
  /**
   * how many subagents are still working for it? Read from its transcript: a
   * subagent launched in the background leaves the session idle while it
   * works, and without this fact the ticket said "waiting on you".
   */
  subagents: number
  /** has it answered at least once? Otherwise it is starting */
  started: boolean
  /** is a question waiting for an answer? */
  question: boolean
  /** are all the plan's tasks done, according to the journal? */
  workDone: boolean
  /**
   * The ticket's demo (decision 015). Without it, the state reads as before
   * demos: finished code is enough for "to review". It is also what tells
   * whether the workflow has finished, to queue the demo.
   */
  demo?: Pick<DemoFacts, 'state'> | null
}

export function boardStateOf(f: SessionFacts): BoardState {
  if (!f.hasSession) return 'todo'
  return withDemo(boardStateWithoutDemo(f), f.question, f.demo ?? null)
}

/**
 * The state once the demo has its say, from the state the work alone gives.
 * Shared by the old workflow session and the route (decision 017).
 */
export function withDemo(baseState: BoardState, question: boolean, d: Pick<DemoFacts, 'state'> | null): BoardState {
  // Before anything else: a session asking a question is still "mid-turn" for
  // Claude Code, but it is waiting on you. The demo asks questions too (the
  // project sheet, the first time it needs it).
  if (question) return 'waitingOnYou'
  const demo = d?.state ?? 'aucune'
  // A demo that is queued or running: the AI is still working, even if the
  // workflow itself has handed back. Blocked or failed twice: it's on you.
  if (demo === 'queued' || demo === 'running') return 'inProgress'
  if (demo === 'waitingOnYou' || demo === 'idle') return 'waitingOnYou'
  if (baseState === 'inProgress') return 'inProgress'
  // "To review" only once the demo has passed: finished code is no longer
  // proof, it is what triggers the demo.
  if (demo === 'passed') return 'toReview'
  if (demo === 'upcoming' || demo === 'backToCode') return 'inProgress'
  return baseState
}

/** The state as it read before demos: the workflow session alone. */
export function boardStateWithoutDemo(f: SessionFacts): BoardState {
  if (!f.hasSession) return 'todo'
  if (f.question) return 'waitingOnYou'
  if (f.ended) return 'toReview'
  // An interactive session never exits on its own: when the workflow has
  // finished all its tasks and hands back, it is the demo that waits on you,
  // not a question.
  const working = f.busy || f.subagents > 0
  if (f.workDone && !working) return 'toReview'
  // Alive and idle, but a subagent is working for it: it is waiting for its
  // report, not for you.
  if (f.alive) return working || !f.started ? 'inProgress' : 'waitingOnYou'
  // Open in the database, terminal dead: a paused session, one click resumes it.
  return 'waitingOnYou'
}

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
