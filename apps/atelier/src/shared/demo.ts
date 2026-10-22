/**
 * A ticket's demo, and the guardrails every session reads. See
 * docs/decisions/015-la-fin-dun-ticket.md.
 *
 * Everything decided here is decided on database rows, without launching
 * anything: a demo's outcome, what the ticket says about it. The main process gathers the facts and acts; these
 * functions decide, and they can be tested on their own.
 */

/**
 * The atelier's rule, the same for every project: a project's guardrails add
 * to it, they don't replace it.
 */
export const ATELIER_RULE =
  "Never break the product for the people already using it: an app still on an old version, data already in the database, an API a client still calls. Nothing that could cause trouble in production."

/**
 * The studio's guardrails, the same for every project (`guardrails.md` at the
 * plugin's root), set once by the main process. Until then, the short rule.
 */
let studioGuardrails = ''
let studioArchitecture = ''
export function setStudioGuardrails(text: string, architecture = ''): void {
  studioGuardrails = text.trim()
  studioArchitecture = architecture.trim()
}

/**
 * The guardrails a session receives: the studio's, then the project's — its
 * foundation's (`.jarvis/guardrails.md`, read from the repo).
 */
export function guardrailsRole(hasFoundation = false): string[] {
  return [
    '═══ GUARDRAILS ═══',
    '',
    studioGuardrails ? `For every project:\n\n${studioGuardrails}` : `For every project: ${ATELIER_RULE}`,
    '',
    ...(studioArchitecture ? ['', `The studio's architecture (a heading, not a cage):\n\n${studioArchitecture}`] : []),
    '',
    hasFoundation
      ? "For this project: .jarvis/guardrails.md, read before anything else. It adds to the guardrails above. What you find that could touch production or its users, say in your hand-back: the foundation update adds it."
      : "This project hasn't written its guardrails yet: in doubt, ask before touching anything that reaches production.",
  ]
}

// ── The demo ────────────────────────────────────────────────────────────────

/**
 * A demo's lifecycle:
 * - `toTest`: its test plan waits for the person, who tests by hand or sends
 *   the AI;
 * - `running`: the AI demo plays it;
 * - `passed`: all its steps are verified;
 * - `failed`: at least one step shows something other than expected;
 * - `blocked`: a step could not be verified (app that won't launch, device
 *   unavailable), or the session stopped before the end;
 * - `cancelled`: the ticket is gone, or the demo was replaced.
 */
export type DemoState = 'toTest' | 'running' | 'passed' | 'failed' | 'blocked' | 'cancelled'

export type DemoStepStatus = 'todo' | 'ok' | 'failed' | 'blocked'

/** Where a demo attempt comes from. */
export type DemoOrigin = 'code' | 'fix' | 'hand' | 'reply' | 'session'

export type DemoRow = {
  id: number
  ticket: string
  /** 1, 2…: a new attempt for each test plan to test, after a fix */
  attempt: number
  state: DemoState
  /** unused since the demo queue went; the column stays */
  priority: number
  /** when the attempt was opened */
  queued_at: string
  started_at: string | null
  ended_at: string | null
  /** the ticket session whose subagent ran the AI demo */
  session: string
  /** why it is blocked, when no step says so */
  reason: string
  /** the session's summary of the attempt, in a sentence: why it stopped, or what it proved */
  summary: string
  /** what the person has to do for the next attempt to get through, as a JSON list of lines */
  todo: string
  /** unused since the demo queue went (the person's answer that reopened a demo); the column stays */
  reply: string
  /** why this attempt: after the code, after a fix, relaunched by hand, after your answer, asked in the session; empty before it was kept */
  origin: DemoOrigin | ''
  /** unused since the demo queue went (the send-back to code); the column stays */
  feedback: '' | 'sent' | 'resumed'
  /** when the verification plan was written */
  planned_at: string | null
}

export type DemoStepRow = {
  id: number
  demo: number
  /** 1 to 6 */
  n: number
  action: string
  expected: string
  /** where it's played (« iOS », « Back-office »), declared with the scenario; '' for the ones written before */
  surface: string
  /** its name in a few plain words, declared with the scenario; '' for the ones written before */
  title: string
  status: DemoStepStatus
  note: string
  /** when the step was reported */
  ended_at: string | null
  /** the path the screenshot was read from, to pass it back to the ticket session */
  screenshot_path: string
  /** is a screenshot stored in the database? */
  screenshot: boolean
}

/**
 * What a ticket's board and screen need to know about its latest demo:
 * - `none`: no demo yet, or the last one was cancelled;
 * - `toTest`: its test plan waits for the person;
 * - `running`: the AI demo plays it;
 * - `passed`, `failed`, `blocked`: how the last attempt ended.
 */
export type TicketDemoState = 'none' | 'toTest' | 'running' | 'passed' | 'failed' | 'blocked'

/**
 * Each step's duration: from the end of the previous one (or the plan) to its
 * own end. Null until it's reported.
 */
export function stepDurations(plannedAt: string | null, steps: Pick<DemoStepRow, 'ended_at'>[]): (number | null)[] {
  let since = plannedAt ? Date.parse(plannedAt) : NaN
  return steps.map((e) => {
    if (!e.ended_at) return null
    const end = Date.parse(e.ended_at)
    const d = Number.isFinite(since) ? Math.max(0, end - since) : null
    since = end
    return d
  })
}

/** What the person has to do, read from the demo's `todo` column; a broken value reads as nothing. */
export function todoOf(raw: string | undefined): string[] {
  try {
    const l = JSON.parse(raw || '[]') as unknown
    return Array.isArray(l) ? l.map(String).filter((x) => x.trim() !== '') : []
  } catch {
    return []
  }
}

/**
 * What the person's hand test sends the ticket session (the jarvis:ticket skill):
 * every step, working or not, with what they saw. The session sorts it.
 */
