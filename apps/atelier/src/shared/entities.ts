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
import type { AnswerForm } from './questionForms.mjs'

/** Where a mission is: talked through, carried after the person's go, or done. "Waits on you" is derived, never stored. */
/** paused: the person asked the brain to stop; nothing is sent until they say go again */
export type MissionStatus = 'discussion' | 'running' | 'paused' | 'done'

/**
 * A mission (2026-10-22): a discussion the person turned into a piece of work, cut into tickets. Its
 * session is the discussion's, now its brain; the map is what that brain declares with mission_write.
 */
export type MissionRow = {
  id: string
  project: string
  /** its number within the project: with the project prefix, `M-3` */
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
  /** Markdown: what the brain comes back to later — a dated check, a step for after the launch */
  followups?: string
  /** Markdown: what waits on the person — a question put to them, not yet answered */
  pending?: string
  created_at: string
  updated_at: string
  go_at: string | null
  done_at: string | null
  /** JSON of NoteEntry[]: each line of the decisions, what was learned, what to follow up and what waits, with when it first appeared */
  notes?: string
  /** its working folder, made at the go: a worktree where every step works; '' before */
  folder?: string
  /** that folder's branch, the mission's base: each ticket branches from it */
  branch?: string
}

/** One line of a mission's note, dated by Jarvis the first time its brain wrote it. */
export type NoteEntry = { kind: 'decision' | 'learned' | 'followup' | 'pending'; text: string; at: string }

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
  /** Cleaned up or not: a ticket from before missions (decision 023). */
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
  /** the tickets it waits on, by id, comma-separated: it starts once their PR is merged */
  blocked_by?: string
  /** what the release must know, left by its session (ticket_state): read by the release, shown on the ticket */
  release_note?: string
  branch: string
  /** the isolated worktree, empty until it exists */
  worktree: string
  /** the ticket itself, written by the agent through Jarvis's MCP server */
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
  /** at work and writing nothing for this long (ms): set by Jarvis past a quarter of an hour, from its transcript */
  silent_for?: number
}

/** A mission as the screen shows it: its row, its tickets in order, and every agent it ran. */
export type MissionView = MissionRow & {
  tickets: TicketRow[]
  runs: RunRow[]
  /** its shipments waiting on the user's yes (release_record, waiting_person): what makes a release wait an ask */
  gates?: number
  /** its brain's session at work right now (main/index.ts, `discussionState`): what « Tout arrêter » can stop */
  working?: boolean
}

/** A mission's ticket, as its brain declares it (mission_ticket). */
export type TicketDetail = 'rough' | 'precise'
/** ready: built, reviewed, played, held for a release grouped with others or put off by the user — waits on no one. */
export type TicketStatus = 'upcoming' | 'running' | 'waiting' | 'ready' | 'shipped' | 'dropped'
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

/** The folder of a terminal key, "folder:session". */
export const termTicket = (key: string): string => key.split(':')[0]

/** The phase of a ticket's own session, from before missions: its history stays in the database. */
export const TICKET = 'ticket' as const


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
    /** why it's asked, in one sentence: shown first, the context behind the "read the detail" fold */
    lead?: string
    /** what you need to know to decide, in Markdown. Optional. */
    context?: string
    /** an emoji the AI chose for the subject: its silhouette, in living cells, behind the question */
    figure?: string
    header: string
    /** what the person gives back (`questionForms.mjs`, read with `answerOf`) */
    answer?: AnswerForm
    /** what goes in the field, in a few words */
    placeholder?: string
    /** older forms of `answer`, still read: Claude Code's own tool sends `multiSelect` */
    multiSelect?: boolean
    input?: { kind: 'link' | 'text'; placeholder?: string }
    /** `why`, `cost`, `recommended` from Jarvis's ask tool; Claude Code's own tool gives `description` only; `stacks`
     *  and `preview` make its look (`lookOf`); `visuals`, files of the project drawn as its picture (questionVisuals.ts) */
    options: { label: string; description?: string; why?: string; cost?: string; recommended?: boolean; stacks?: string[]; preview?: string; guide?: string; group?: string; visuals?: string[] }[]
    /** what it asks about, files of the project drawn above its options (questionVisuals.ts) */
    shows?: string[]
    /** where on the Design page what it asks about lives: the card links there (questionVisuals.ts) */
    canvas?: { deliverable: string; section?: string }
  }[]
}

