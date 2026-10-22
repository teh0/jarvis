import type { TicketPr } from './pr'
/**
 * The database rows, declared once.
 *
 * They live here rather than in `main/base.ts` because several of them cross
 * the bridge to the UI. Above all: as long as a type was written as
 * `as { … }` on every query, it was a promise, not a check — renaming a
 * column made TypeScript say nothing, and it broke at runtime.
 */
import type { TicketType } from './templates.js'

/** Where a mission is: talked through, carried after the person's go, or done. « Waits on you » is derived, never stored. */
export type MissionStatus = 'discussion' | 'running' | 'done'

/**
 * A mission (2026-10-22): a discussion the person turned into a piece of work, cut into tickets. Its
 * session is the discussion's, now its brain; the map is what that brain declares with mission_write.
 */
export type MissionRow = {
  id: string
  project: string
  /** its number within the project: with the project prefix, « M-3 » */
  number: number
  session: string
  title: string
  status: MissionStatus
  /** the outcome, one sentence: a mission from before the brief */
  goal: string
  /** Markdown, rewritten whole: what it does and why, what's in, what's out, when it's done */
  brief?: string
  /** Markdown: each choice and who settled it */
  decisions: string
  /** Markdown: what each ticket taught */
  learned: string
  created_at: string
  updated_at: string
  go_at: string | null
  done_at: string | null
  /** JSON of NoteEntry[]: each line of the decisions and of what was learned, with when it first appeared */
  notes?: string
  /** its working folder, made at the go: a worktree where every step works; '' before */
  folder?: string
  /** that folder's branch, the mission's base: each ticket branches from it */
  branch?: string
}

/** One line of a mission's note, dated by Jarvis the first time its brain wrote it. */
export type NoteEntry = { kind: 'decision' | 'learned'; text: string; at: string }

/** A project declared by the user. Identity only: the rest is read back from disk. */
export type ProjectRow = {
  path: string
  slug: string
  name: string
  added_at: string
}

/**
 * A ticket, from the day it is captured to its pull request. It is born in the
 * atelier and only reaches GitHub at the end, as a record.
 */
/** Where a ticket carried by jarvis:ticket says it is. */
export type LifeState = 'working' | 'to_test' | 'waiting' | 'ready'

export type TicketRow = {
  id: string
  /** the project's path on disk */
  project: string
  slug: string
  type: TicketType
  title: string
  /**
   * Cleaned up or not. This is not the board column: that one is read from
   * facts (`shared/board.ts`).
   */
  phase: TicketPhase
  /** its PRs, one per repo it touches (the `pull_request` table), in the order they were opened */
  prs: TicketPr[]
  /** a mission's ticket: its last demo, how many of its steps passed out of all */
  demo?: { state: string; ok: number; total: number }
  /** 'skill': the session carries the ticket with jarvis:ticket (every ticket started since decision 023) */
  driver?: '' | 'skill'
  /** what that session last declared with ticket_state: working, to_test, waiting, ready */
  life_state?: '' | LifeState
  life_note?: string
  /** the parts to launch to test it, comma-separated, from .jarvis/jarvis.yaml */
  life_parts?: string
  life_at?: string | null
  /** 'factory': written by the project's site manager, which Jarvis wakes each time it moves */
  origin?: '' | 'factory'
  /** the last `life_at` the site manager was told of */
  origin_seen?: string
  /** the tickets it waits on, by id, comma-separated: it starts once their PR is merged */
  blocked_by?: string
  /** what the release must know, left by its session (ticket_state): read by the release, shown on the ticket */
  release_note?: string
  branch: string
  /** the isolated worktree, empty until it exists */
  worktree: string
  /** the ticket itself, written by the agent through the atelier's MCP server */
  body: string
  /** the plan the route's plan step wrote, apart from the request */
  plan?: string
  /** the original request, waiting for a session to pick it up */
  request: string
  /**
   * The Claude session id, set by the atelier before launch. It opens
   * `claude --resume <id>` and names the transcript under
   * ~/.claude/projects/<dir>/<id>.jsonl.
   */
  session: string
  /** its number within the project, set at creation: with the project prefix, "BAS-12" */
  number: number | null
  /**
   * The ticket's Figma screen (the feature's frame), optional. Missing from a
   * database that has not run the migration yet.
   */
  figma?: string
  created_at: string
  updated_at: string
  /** the mission it belongs to, '' for a ticket from before missions */
  mission?: string
  /** its place in the mission, from 1 */
  position?: number
  /** written in full, or still a rough line the first tickets will change */
  detail?: '' | TicketDetail
  status?: '' | TicketStatus
  step?: '' | TicketStep
  /** while it waits on you: for what, and the words its brain wrote */
  wait_kind?: '' | 'test' | 'question' | 'release'
  wait_text?: string
  drop_reason?: string
}

/** One agent started for a mission, from Claude Code's hooks: its start and its end are facts. */
export type RunRow = {
  /** the Agent call's tool_use_id */
  id: string
  session: string
  mission: string
  ticket: string
  /** the run that started it, '' when the brain did */
  parent: string
  step: string
  agent: string
  description: string
  started_at: string
  ended_at: string | null
  /** stopped: its brain's session ended under it (a restart), it never handed back */
  outcome: '' | 'done' | 'failed' | 'asks' | 'stopped'
  /** its hand-back, as it ended */
  summary: string
}

/** A mission as the screen shows it: its row, its tickets in order, and every agent it ran. */
export type MissionView = MissionRow & { tickets: TicketRow[]; runs: RunRow[] }

/** A mission's ticket, as its brain declares it (mission_ticket). */
export type TicketDetail = 'rough' | 'precise'
export type TicketStatus = 'upcoming' | 'running' | 'waiting' | 'shipped' | 'dropped'
/** Its steps, in order: what the strip draws. */
export const TICKET_STEPS = ['plan', 'code', 'review', 'demo', 'test', 'release'] as const
export type TicketStep = (typeof TICKET_STEPS)[number]

/**
 * How far a ticket's PREPARATION has got. The flow has only two steps: the
 * cleanup (`raw`), then the ticket session (decision 023). `ready` says the
 * cleanup is done and the ticket session can start; where it stands next is
 * what it declares with ticket_state, not here.
 *
 * The atelier's old phases (plan, implement, review, deploy) were brought back
 * to `ready` by a migration. An unknown value reads as `ready`: only `raw`
 * means anything special.
 */
export type TicketPhase = 'raw' | 'ready'

/** What you pass to save a ticket: the database fills in the rest. */
export type TicketInput = Pick<TicketRow, 'id' | 'project' | 'slug' | 'type' | 'title' | 'phase'>

/**
 * A terminal's key is "ticket:session", never the ticket alone.
 *
 * A role is recorded at first launch (`systemPrompt.snapshot`): the cleanup
 * session stays a ticket writer forever. If it shared its key with the
 * ticket session, opening the ticket session would reattach to the cleanup
 * terminal still alive.
 */
export const termKey = (ticket: string, phase: SessionPhase): string => `${ticket}:${phase}`

/** The ticket of a terminal key. */
export const termTicket = (key: string): string => key.split(':')[0]

/** The session of a terminal key. */
export const termPhase = (key: string): SessionPhase =>
  (key.split(':')[1] as SessionPhase) || CLEANUP

/** The session that cleans up the request when the ticket is created. */
export const CLEANUP = 'cleanup' as const

/**
 * The TICKET session (decision 023): one Claude Code session carries the whole
 * ticket with the jarvis:ticket skill, under the key "ticket:ticket"; the steps
 * that need fresh eyes (review, foundation, scenario, demo) it gives to
 * subagents. The person talks to it at any time.
 */
export const TICKET = 'ticket' as const

/**
 * A ticket's sessions: its cleanup, then its ticket session. The
 * `session.phase` column holds one of them; sessions from the old phases and
 * workflows stay in the database, as history.
 */
export type SessionPhase = typeof CLEANUP | typeof TICKET

/**
 * A FREE terminal: a plain shell in the ticket's worktree.
 *
 * As soon as a ticket has its own directory, you want to run things there by
 * hand — an install, a test, a look at git. Without it you have to open a
 * terminal elsewhere and find the path yourself.
 *
 * They share the session machinery — same pseudo-terminal, same mirror, same
 * reattach — but no Claude session: no role, no database row, nothing to
 * resume.
 */
export const shellKey = (ticket: string, n: number): string => `${ticket}:shell${n}`
export const isShell = (key: string): boolean => key.split(':')[1]?.startsWith('shell') === true


/**
 * A question asked by the agent, intercepted before the terminal.
 *
 * It is the exact shape of `AskUserQuestion`'s `tool_input`, as the hook
 * receives it. We don't re-map it: what the agent asked is what the screen
 * shows.
 */
export type Ask = {
  qid: string
  /** the session that asked the question */
  session: string
  /** kept (`ask` with `wait: false`): it outlives its session, and its answer comes back as a message */
  later?: boolean
  questions: {
    /** the question ALONE, one interrogative sentence */
    question: string
    /** why it's asked, in one sentence: shown first, the context behind « Lire le détail » */
    lead?: string
    /** what you need to know to decide, in Markdown. Optional. */
    context?: string
    /** an emoji the AI chose for the subject: its silhouette, in living cells, behind the question */
    figure?: string
    header: string
    multiSelect?: boolean
    /** a field for the answer, when it is a piece of information (a link) */
    input?: { kind: 'link' | 'text'; placeholder?: string }
    /** `why`, `cost`, `recommended` from Jarvis's ask tool; Claude Code's own tool gives `description` only */
    options: { label: string; description?: string; why?: string; cost?: string; recommended?: boolean; stacks?: string[]; group?: string }[]
  }[]
}

