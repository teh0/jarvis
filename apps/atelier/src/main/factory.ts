/**
 * The factory (Theo, 2026-10-18): a site manager session builds the app ticket after ticket, while
 * the person is away. Jarvis doesn't run the factory, the `factory` skill does; Jarvis only wakes
 * the site manager when one of its tickets moves, and stops it when it has spent its budget.
 *
 * What is decided here, apart from the main process so that it's tested: which tickets moved, the
 * budget, the answers to its kept questions, the wake message, and how a wake reaches the site manager.
 */

/** A ticket the site manager wrote, as the wake loop reads it. */
export type FactoryTicket = {
  id: string
  number: number | null
  title: string
  life_state: string
  life_note: string
  life_at: string | null
  /** the last `life_at` the site manager was told of */
  origin_seen: string
  /** its session is mid-turn (a chat open but idle is not) */
  alive: boolean
  /** when its session or one of its subagents last wrote (ms, 0 if unknown) */
  active_at: number
}

/** A move the site manager is told of: a ticket that needs it, or one that went quiet. */
export type FactoryMove = { id: string; number: number | null; title: string; state: string; note: string; silent: boolean; at: string }

/**
 * A ticket said to work, whose session stopped this long ago without a word: gone silent. Stopped
 * means not mid-turn: a turn that ended on an API error leaves its chat open, and idle. Without a
 * word means nothing written either: a session that sent its subagents in the background ends its
 * turn while they work (seen on the real run).
 */
export const SILENT_AFTER = 10 * 60_000

/**
 * The moves to report: a ticket at test or waiting since the last wake, and a working one whose
 * session stopped without saying where it stands. Each is reported once per `life_at`.
 */
export function movesOf(tickets: FactoryTicket[], now: number): FactoryMove[] {
  const out: FactoryMove[] = []
  for (const t of tickets) {
    if (!t.life_at || t.life_at === t.origin_seen) continue
    const silent = t.life_state === 'working' && !t.alive && now - Math.max(Date.parse(t.life_at), t.active_at) >= SILENT_AFTER
    if (t.life_state !== 'to_test' && t.life_state !== 'waiting' && !silent) continue
    out.push({ id: t.id, number: t.number, title: t.title, state: t.life_state, note: t.life_note.trim(), silent, at: t.life_at })
  }
  return out
}

/** The factory has spent what it may: it pauses rather than wake the site manager again. */
export const overBudget = (cost: number, budget: number): boolean => cost >= budget

/** What the factory cost so far: each session once, as the API would bill it. */
export function factoryCost(sessions: string[], costOf: (session: string) => number): number {
  return [...new Set(sessions.filter(Boolean))].reduce((sum, s) => sum + costOf(s), 0)
}

/** The person's answer to one question the site manager asked without waiting (`ask` with `wait: false`). */
export type FactoryAnswer = { question: string; answer: string }

/**
 * A kept question's answer, one per question: the screen answers a round as « header — question »
 * then « Réponse : … » for each, blank-line apart. A reply it can't split stays whole.
 */
export function answersOf(questions: string[], reply: string): FactoryAnswer[] {
  const marks = questions.map((q) => reply.indexOf(` — ${q}\nRéponse : `))
  const ordered = marks.every((m, k) => m >= 0 && (k === 0 || m > marks[k - 1]))
  if (questions.length === 0 || !ordered) return [{ question: questions.join(' '), answer: reply.trim() }]
  return questions.map((q, k) => {
    const start = marks[k] + ` — ${q}\nRéponse : `.length
    const end = k + 1 < marks.length ? reply.lastIndexOf('\n\n', marks[k + 1]) : reply.length
    return { question: q, answer: reply.slice(start, end).trim() }
  })
}

/**
 * The site manager's wake: one line per answer the person gave and per move, then its routine. In
 * English: the AI reads it.
 */
export function wakeMessage(moves: FactoryMove[], answers: FactoryAnswer[] = []): string {
  const answered = answers.map((a) => `The person answered your question « ${a.question} »: ${a.answer}`)
  const lines = moves.map((m) => {
    const ticket = `Ticket n°${m.number ?? '?'} « ${m.title} »`
    if (m.silent) return `${ticket} has gone silent: its session stopped without saying where it stands.`
    return m.note ? `${ticket} is now ${m.state}: ${m.note}` : `${ticket} is now ${m.state}.`
  })
  return [...answered, ...lines, '', 'Follow your wake routine.'].join('\n')
}

/**
 * Nothing moves: no ticket of the factory works, the site manager is between two wakes, and the last
 * thing that happened is this old. Seen on the first run: the site manager sent a ticket back that
 * nobody restarted, and both waited on each other for an hour.
 */
export const STALL_AFTER = 15 * 60_000

/** How many stall wakes in a row, with nothing moving between them, before the factory pauses. */
export const STALL_WAKES = 2

export function stalled(states: string[], managerBusy: boolean, lastEvent: number, now: number): boolean {
  return !managerBusy && !states.includes('working') && now - lastEvent >= STALL_AFTER
}

export const STALL_MESSAGE =
  'Nothing has moved for 15 minutes: no ticket of yours is working. If a ticket waits on you (sent back, to merge, to start), act now; if everything waits on the person, say so in the map and end.\n\nFollow your wake routine.'

/** When the factory resumes after a pause. */
export const RESUME_MESSAGE = 'The factory resumes. Follow your wake routine.'

/**
 * How a wake reaches the site manager: into its turn if it is working (it reads it next), else in a
 * fresh session — a fresh context for each wake is the design; the skill keeps its state on disk.
 */
export function wakeAction(alive: boolean, busy: boolean): 'send' | 'restart' | 'open' {
  if (!alive) return 'open'
  return busy ? 'send' : 'restart'
}
