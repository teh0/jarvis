import type { PrCi } from './pr'
/**
 * The database rows, declared once.
 *
 * They live here rather than in `main/base.ts` because several of them cross
 * the bridge to the UI. Above all: as long as a type was written as
 * `as { … }` on every query, it was a promise, not a check — renaming a
 * column made TypeScript say nothing, and it broke at runtime.
 */
import type { TicketType } from './templates.js'

/** A project declared by the user. Identity only: the rest is read back from disk. */
export type ProjectRow = {
  path: string
  slug: string
  name: string
  added_at: string
}

/** A survey of the MCP servers, for the history. */
export type SurveyRow = {
  id: number
  made_at: string
  projects: number
  servers: number
  exposed: number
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
  /** the issue number, once it exists — not before the PR */
  issue: number | null
  /** the PR number, once the atelier has opened it; the ticket is then delivered */
  pr: number | null
  /** its GitHub link, and the last state read back (OPEN, MERGED, CLOSED); missing from an old database */
  pr_url?: string
  pr_state?: string
  /** the PR's CI, read back with it: green, red, running, or empty */
  pr_ci?: PrCi
  /** 'skill': the session carries the ticket with jarvis:ticket, not chain.yaml */
  driver?: '' | 'skill'
  /** what that session last declared with ticket_state: working, to_test, waiting, ready */
  life_state?: '' | LifeState
  life_note?: string
  /** the parts to launch to test it, comma-separated, from .jarvis/jarvis.yaml */
  life_parts?: string
  life_at?: string | null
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
   * Left over from a detour: the drafting box once kept the ticket off the
   * board until it was validated. It now only phrases the request, so every
   * ticket created is real from the start. The column stays — a shipped
   * migration is never edited — and is 1 everywhere.
   */
  valid: number
  /** the draft's checkboxes: checked out of total */
  criteria_done: number
  criteria_total: number
  /**
   * The Claude session id, set by the atelier before launch. It opens
   * `claude --resume <id>` and names the transcript under
   * ~/.claude/projects/<dir>/<id>.jsonl.
   */
  session: string
  /** the name of the workflow sheet launched on the ticket, null before launch */
  workflow: string | null
  /** its number within the project, set at creation: with the project prefix, "BAS-12" */
  number: number | null
  /**
   * The ticket's Figma screen (the feature's frame), optional. Missing from a
   * database that has not run the migration yet.
   */
  figma?: string
  created_at: string
  updated_at: string
}

/**
 * How far a ticket's PREPARATION has got. The flow has only two steps: the
 * cleanup (`raw`), then the sheet's workflow, which decides its own stages
 * (decision 011). `ready` says the cleanup is done and the workflow can start;
 * what the workflow does next is read from its progress, not here.
 *
 * The atelier's old phases (plan, implement, review, deploy) were brought back
 * to `ready` by a migration. An unknown value reads as `ready`: only `raw`
 * means anything special.
 */
export type TicketPhase = 'raw' | 'ready'

/** What you pass to save a ticket: the database fills in the rest. */
export type TicketInput = Pick<
  TicketRow,
  'id' | 'project' | 'slug' | 'type' | 'title' | 'phase'
> &
  Partial<Pick<TicketRow, 'criteria_done' | 'criteria_total'>> & {
    /** false for a ticket still being drafted in its box */
    valid?: boolean
  }

export type SettingRow = { key: string; value: string }

/**
 * A terminal's key is "ticket:session", never the ticket alone.
 *
 * A role is recorded at first launch (`systemPrompt.snapshot`): the cleanup
 * session stays a ticket writer forever. If it shared its key with the
 * workflow, opening the workflow would reattach to the cleanup terminal still
 * alive.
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
 * The session of a WORKFLOW plugged in by its sheet (decision 011): one per
 * ticket, running every stage of the workflow in turn. It sits next to the
 * cleanup, under the key "ticket:workflow", and shares all its machinery —
 * terminal, hooks, questions, resume.
 */
export const WORKFLOW = 'workflow' as const

/**
 * The DEMO session (decision 015): a fresh session on every attempt, one that
 * did not watch the code being written, under the key "ticket:demo". The demo
 * queue opens it, never the screen: two demos at once would fight over the
 * simulator.
 */
export const DEMO = 'demo' as const

/**
 * The TICKET session (decision 021): one Claude Code session for the whole
 * route, under the key "ticket:ticket". Jarvis hands it each step as a message;
 * the steps that need fresh eyes (review, foundation, demo) it gives to
 * subagents. The person talks to it at any time.
 */
export const TICKET = 'ticket' as const

/**
 * A ticket's sessions: its cleanup, its workflow, then its demo. The
 * `session.phase` column holds one of them; sessions from the old phases stay
 * in the database, as history.
 */
export type SessionPhase = typeof CLEANUP | typeof WORKFLOW | typeof DEMO | typeof TICKET | RouteStep

/**
 * The route's steps (chain.yaml, decision 017): one FRESH session each, under
 * the key "ticket:plan", "ticket:implement", "ticket:review". They replace the
 * long workflow session; old tickets keep theirs, as history.
 */
export const ROUTE_STEPS = ['plan', 'implement', 'review', 'foundation'] as const
export type RouteStep = (typeof ROUTE_STEPS)[number]
export const isRouteStep = (p: string): p is RouteStep => (ROUTE_STEPS as readonly string[]).includes(p)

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
  questions: {
    /** the question ALONE, one interrogative sentence */
    question: string
    /** what you need to know to decide, in Markdown. Optional. */
    context?: string
    /** the same, as asked by sessions started before the English rename */
    contexte?: string
    header: string
    multiSelect?: boolean
    options: { label: string; description?: string }[]
  }[]
}


/**
 * A conversation turn, taken from the transcript Claude Code writes.
 *
 * The terminal shows what is displayed; this shows what was SAID. The agent's
 * actions fit on one line — "read recipe-form.tsx" — where the terminal
 * unrolls the whole output.
 */
export type Turn =
  | { kind: 'humain'; text: string; at: string }
  | { kind: 'agent'; text: string; at: string }
  /** What the agent said to itself. Collapsed by default: it is context, not
   *  conversation, but hiding it entirely makes its choices opaque. */
  | { kind: 'pensee'; text: string; at: string }
  | {
      kind: 'outil'
      name: string
      /** The MCP server the tool comes from. Empty for built-in tools. */
      server: string
      summary: string
      /** What the tool RETURNED, for anyone who wants to check without opening the terminal. */
      detail: string
      failed: boolean
      at: string
    }
