import type { RunRow } from '../shared/entities.js'

/**
 * THE SENTINEL: FACTS ABOUT A MISSION, TOLD TO ITS BRAIN.
 *
 * Code, no model: it reads what Jarvis already holds — the runs, the agents' transcripts, the brain's own — and
 * tells the brain, as a message, what it could not see from inside its turn. It never acts on the repo, the agents
 * or the skills: the brain decides; what the skills got wrong is `retro`'s, offline, with the person.
 *
 * What it watches came out of mission 1 of appwin (2026-10-24):
 *   - an agent that ended while an agent it had sent still ran — the implementer of APP-30 ended its turn waiting
 *     on a builder it sent in the background: the builder's hand-back went to the brain, which read nothing of it
 *     for four hours (Theo: « je suis parti pendant 4 heures et rien n'a bougé »);
 *   - an agent that writes nothing for a long while — a release agent waited an hour on a backup due at 03:30;
 *     Theo wrote ten times « il se passe quoi ? »;
 *   - a brain whose context grows past the point where a fresh session could still take over from the map alone.
 *
 * Simple, hard limits, as every workflow that holds up has (Symphony's stall timeout, OpenHands' stuck detector).
 */

/** An agent silent this long is told: a command of its own ends within ten minutes. */
export const SILENT_MS = 15 * 60_000
/** Told again, once, after this long. */
export const SILENT_AGAIN_MS = 45 * 60_000
/** The brain's context, as a share of its window: told at the first, again at the second. */
export const CONTEXT_SHARES = [0.7, 0.85] as const

export type SentinelDeps = {
  /** the missions running, each with its brain's session */
  missions: () => { id: string; session: string }[]
  runs: (mission: string) => RunRow[]
  /** when an agent last wrote to its transcript (ms), null when unknown */
  lastSeen: (session: string, call: string) => number | null
  /** the brain's context: what it holds and the window's size, null when unknown */
  context: (session: string) => { used: number; window: number } | null
  /** a message to the brain, as Jarvis says it; false when nobody took it */
  tell: (session: string, text: string) => boolean
  now?: () => number
}

/** What was already told, so it is told once: `<kind>:<id>` → the level reached. */
export type SentinelMemory = Map<string, number>

export type Notice = { mission: string; kind: 'orphan' | 'silent' | 'context'; id: string; text: string }

const minutes = (ms: number): number => Math.round(ms / 60_000)

/** One pass over every running mission: the notices sent this time. */
export function sentinelTick(deps: SentinelDeps, memory: SentinelMemory): Notice[] {
  const now = deps.now?.() ?? Date.now()
  const out: Notice[] = []
  const say = (mission: string, session: string, kind: Notice['kind'], id: string, level: number, text: string): void => {
    const key = `${kind}:${id}`
    if ((memory.get(key) ?? 0) >= level) return
    if (!deps.tell(session, text)) return
    memory.set(key, level)
    out.push({ mission, kind, id, text })
  }
  for (const m of deps.missions()) {
    const runs = deps.runs(m.id)
    const label = (r: RunRow): string => `« ${r.description || r.agent} » (${r.agent})`
    for (const r of runs) {
      // Its agents closed as stopped the instant it ended by itself: they were still at work, in the background.
      if (r.ended_at && (r.outcome === 'done' || r.outcome === 'asks') && !r.parent) {
        const kids = runs.filter((k) => k.parent === r.id && k.ended_at === r.ended_at && k.outcome === 'stopped')
        if (kids.length)
          say(m.id, m.session, 'orphan', r.id, 1,
            `The agent ${label(r)} ended while ${kids.map(label).join(', ')} it had sent ${kids.length > 1 ? 'were' : 'was'} still at work, in the background. Their hand-backs come to you, not to it, and its step isn't done: read them, then send the step again (the same agent with what it lacked, or a fresh one).`)
      }
      // Still marked at work, writing nothing: stuck, or waiting on something that won't come.
      if (!r.ended_at) {
        const seen = deps.lastSeen(m.session, r.id) ?? Date.parse(r.started_at)
        const quiet = now - seen
        if (quiet >= SILENT_AGAIN_MS)
          say(m.id, m.session, 'silent', r.id, 2, `The agent ${label(r)} has still written nothing for ${minutes(quiet)} minutes. Decide now: write to it (SendMessage), or stop it (TaskStop) and send the step again with what it lacked.`)
        else if (quiet >= SILENT_MS)
          say(m.id, m.session, 'silent', r.id, 1, `The agent ${label(r)} has written nothing for ${minutes(quiet)} minutes. A command of its own ends within ten: it may wait on something that won't come (a task it sent in the background, a sleep, a prompt). Write to it (SendMessage) to ask where it is, or stop it (TaskStop) and send the step again.`)
      }
    }
    // The brain's own context: past these shares, the map must carry everything a fresh session needs.
    const c = deps.context(m.session)
    if (c && c.window > 0) {
      const share = c.used / c.window
      const level = CONTEXT_SHARES.filter((s) => share >= s).length
      if (level > 0)
        say(m.id, m.session, 'context', m.session, level,
          `Your context holds ${Math.round(share * 100)} % of its window. Write the map whole now (mission_write: brief, decisions, learned, followups, pending) so a fresh session can take your place from it alone; keep hand-backs short, and send the investigator for what you'd otherwise read yourself.`)
    }
  }
  return out
}
