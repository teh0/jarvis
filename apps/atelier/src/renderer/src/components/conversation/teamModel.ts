// The « team view » of a conversation (teamView.tsx), read from the same transcript as today's view: Jarvis asks, the
// agents answer, as a dev team's channel — a discussion's, or a mission's. Nothing is guessed from what is said: what an
// agent is asked comes from its call's description (skills/brain), what it says to you from the line its report ends
// with (skills/step, agents/). A mission adds its layer, read from its runs and tickets: which ticket a message is
// about, from the facts around it (agents sent, tickets moved), and each ticket's number in it.
import type { ChatItem, ChatState, ToolCall } from '../../../../shared/chat'
import type { MissionView, RunRow, TicketRow } from '../../../../shared/entities'
import { missionTicketTag } from '../../../../shared/missionNumber'
import { TICKET_KEY } from '../../../../shared/format'
import { keptCardOf } from '../../../../shared/keptAsk'
import { t, type MessageKey } from '../../../../shared/i18n'
import { roleOf, type Role } from '@/components/conversation/members'
import { agentState, agentWorking } from '@/components/conversation/agentModel'

export type AgentItem = Extract<ChatItem, { kind: 'agent' }>

/** What the team view reads of a mission, when the conversation is one's brain (null: a discussion). */
export type TeamMission = Pick<MissionView, 'runs' | 'tickets'>

/** A discussion has no runs nor tickets: every message is the conversation's own. */
const NO_MISSION: TeamMission = { runs: [], tickets: [] }

/**
 * A message of the team view, with the ticket it is about (null: the conversation's own — always, in a discussion). Jarvis's brief to an agent and the
 * agent's answer are two messages, the answer a reply to the brief (Discord's codes); my own reads and commands are
 * not said here — today's view keeps them.
 */
export type TeamMessage = { id: string; at: string; ticket: string | null } & (
  | { kind: 'you'; text: string }
  | { kind: 'jarvis'; text: string }
  /** a question to you: `open` while it waits */
  | { kind: 'question'; text: string; open: boolean }
  | { kind: 'brief'; role: Role; agent: AgentItem; run: RunRow | null }
  /** the agent's answer, a reply to its brief; while it works, its slot ('… is typing') */
  | { kind: 'answer'; role: Role; agent: AgentItem; run: RunRow | null }
  | { kind: 'error'; text: string }
)

/** A run of messages about one ticket (null: the conversation's own), in its order; a discussion is one. */
export type TeamSection = { id: string; ticket: TicketRow | null; messages: TeamMessage[] }

const iso = (ms: number | undefined): string => (ms && Number.isFinite(ms) ? new Date(ms).toISOString() : '')

/** Every ticket's global id a text names (« LAR-5 »), as `openRun` reads it too (main/db.ts). */
const TICKET_KEYS = new RegExp(TICKET_KEY, 'g')

/** The mission's ticket of a global number: « LAR-5 » is the project's fifth. */
const byNumber = (mission: Pick<TeamMission, 'tickets'>, n: string): TicketRow | undefined => mission.tickets.find((x) => x.number === Number(n))

/** The mission's ticket a text names by its global id, the first one it holds. */
function namedTicket(text: string, mission: TeamMission): string | null {
  for (const [, n] of text.matchAll(TICKET_KEYS)) {
    const hit = byNumber(mission, n)
    if (hit) return hit.id
  }
  return null
}

/** The ticket an agent works on: its run's (by its call's id), else the one its description names. */
function agentTicket(agent: AgentItem, run: RunRow | undefined, mission: TeamMission): string | null {
  return run?.ticket || namedTicket(String(agent.call.input.description ?? ''), mission)
}

/** A ticket the brain moved (`mission_ticket` with a step, or a state of work): the one at its position. */
function movedTicket(call: ToolCall, mission: TeamMission): string | null {
  if (!/(^|__)mission_ticket$/.test(call.name)) return null
  const { position, step, status } = call.input as { position?: unknown; step?: unknown; status?: unknown }
  if (!step && !(typeof status === 'string' && ['running', 'waiting', 'ready', 'shipped'].includes(status))) return null
  return mission.tickets.find((x) => x.position === Number(position))?.id ?? null
}

/**
 * One thing the conversation holds, in its order: a message, or a fact about a ticket — an agent sent or back, a ticket
 * moved. `sends`: the fact starts work on it (an agent sent, a ticket moved), what my words just before announce.
 */
type Entry = { message: TeamMessage } | { fact: string; sends: boolean }

/**
 * The conversation as the team's messages and the facts between them: each agent sent is my brief, then its answer —
 * right after it when it worked in the foreground, where it came back (Claude Code's notification) when it worked in
 * the background, its slot right after the brief while it works. A message without a time takes the one before it.
 * Only the agents I sent are said: those they sent in turn are theirs.
 */
function entriesOf(s: ChatState, mission: TeamMission): Entry[] {
  const byId = new Map(mission.runs.map((r) => [r.id, r]))
  const comesBack = new Set(s.items.flatMap((i) => (i.kind === 'agentDone' ? [i.callId] : [])))
  const out: Entry[] = []
  let last = ''
  const said = (m: TeamMessage): void => void out.push({ message: m })
  const agentSaid = (kind: 'brief' | 'answer', agent: AgentItem, at: string): void => {
    const run = byId.get(agent.id)
    const ticket = agentTicket(agent, run, mission)
    if (ticket) out.push({ fact: ticket, sends: kind === 'brief' })
    said({ kind, id: `${kind}-${agent.id}`, at, ticket, role: roleOf(agent.call.input.subagent_type), agent, run: run ?? null })
  }
  for (const i of s.items) {
    const at = ('at' in i && i.at) || last
    last = at
    if (i.kind === 'you') said({ kind: 'you', id: i.id, at, ticket: null, text: i.text })
    else if (i.kind === 'ai') said({ kind: 'jarvis', id: i.id, at, ticket: null, text: i.text })
    else if (i.kind === 'question') {
      const kept = keptCardOf(i.call.result) !== null
      said({ kind: 'question', id: i.id, at, ticket: null, text: i.questions.map((q) => q.question).join(' '), open: i.call.status === 'running' || (kept && i.call.answer === undefined) })
    } else if (i.kind === 'tools') {
      for (const c of i.calls) {
        const moved = movedTicket(c, mission)
        if (moved) out.push({ fact: moved, sends: true })
      }
    } else if (i.kind === 'agent') {
      agentSaid('brief', i, at)
      if (comesBack.has(i.id)) continue
      // In the foreground, what follows its answer comes after it.
      if (i.endedAt) last = iso(i.endedAt)
      agentSaid('answer', i, iso(i.endedAt) || at)
    } else if (i.kind === 'agentDone') {
      const agent = s.agents.get(i.callId)
      if (!agent || !s.items.includes(agent)) continue
      const back = iso(agent.endedAt) || at
      last = back
      agentSaid('answer', agent, back)
    } else if (i.kind === 'note' && i.tone === 'error') said({ kind: 'error', id: i.id, at, ticket: null, text: i.text })
  }
  return out
}

/**
 * The team's messages in the conversation's order. In a mission (`mission`), each with the ticket it is about, read
 * from the facts of the turn it is in (a turn begins with your words), never from what it says. An agent's: its own.
 * Mine: the ticket I start work on right after it, before anything else is said (I say what I'm about to do), else the
 * last one the turn moved, sent or heard back from; none, the mission's own. Yours: the mission's own.
 */
export function teamMessagesOf(s: ChatState, mission: TeamMission | null = null): TeamMessage[] {
  const entries = entriesOf(s, mission ?? NO_MISSION)
  const out: TeamMessage[] = []
  let turn: string | null = null
  entries.forEach((e, k) => {
    if ('fact' in e) {
      turn = e.fact
      return
    }
    const m = e.message
    if (m.kind === 'you') turn = null
    else if (m.kind !== 'brief' && m.kind !== 'answer') {
      const next = entries.slice(k + 1).find((x) => !('fact' in x) || x.sends)
      m.ticket = (next && 'fact' in next ? next.fact : null) ?? turn
    }
    out.push(m)
  })
  return out
}

/** The team's messages in sections, a new one each time the ticket changes: a discussion's all in one. */
export function teamSectionsOf(s: ChatState, mission: TeamMission | null = null): TeamSection[] {
  const out: TeamSection[] = []
  for (const m of teamMessagesOf(s, mission)) {
    const section = out.at(-1)
    if (section && (section.ticket?.id ?? null) === m.ticket) section.messages.push(m)
    else out.push({ id: `section-${m.id}`, ticket: (m.ticket && mission?.tickets.find((x) => x.id === m.ticket)) || null, messages: [m] })
  }
  return out
}

/** The agents I sent, at work or back (not those they sent in turn). */
export const sentAgents = (s: ChatState): AgentItem[] => s.items.filter((i): i is AgentItem => i.kind === 'agent')

/**
 * The agents I sent still at work, the oldest first — in the foreground or the background, wherever their row lies in the
 * thread: the team view's « En ce moment » and the strip above the box (agentsAtWork.tsx) read them.
 */
export const workingAgents = (s: ChatState): AgentItem[] => sentAgents(s).filter(agentWorking)

/** A step of a ticket as a section ran it: its step's key, and whether its agent failed. */
export type SectionStep = { step: string; failed: boolean }

/**
 * What a section did: its steps in order (a step sent again after a failure shows twice), and how long from its first
 * brief to its last message. `done`: no agent of it still at work.
 */
export function sectionDigest(section: TeamSection, now: number): { steps: SectionStep[]; durationMs: number; done: boolean } {
  const briefs = section.messages.filter((m): m is Extract<TeamMessage, { kind: 'brief' }> => m.kind === 'brief')
  const steps = briefs.map((b) => ({ step: b.run?.step || '', failed: agentState(b.agent, now).failed })).filter((x) => x.step)
  const times = section.messages.map((m) => Date.parse(m.at)).filter(Number.isFinite)
  const first = briefs[0] ? Date.parse(briefs[0].at) : NaN
  const durationMs = Number.isFinite(first) && times.length ? Math.max(...times) - first : 0
  return { steps, durationMs: Math.max(0, durationMs), done: briefs.every((b) => !agentState(b.agent, now).running) }
}

/** A finished ticket's section folds to one line: shipped or ready, steps run in it, nothing of it at work. */
export function folds(section: TeamSection, now: number): boolean {
  if (!section.ticket || (section.ticket.status !== 'shipped' && section.ticket.status !== 'ready')) return false
  const { steps, done } = sectionDigest(section, now)
  return done && steps.length > 0
}

/** The line every step's report ends with (skills/step, agents/): its words to the person, in their language. */
const PERSON = /^For the person:\s*(.+)$/gm

/**
 * What an agent says to you, back: the line it declares (`For the person: …`). Without it (an older session), what it
 * was asked, in your words (« Planifier #1 »), unless its task is already said beside it (`taskShown`, the
 * conversation's line), else what its role did (« A relu ») — never its report's own words, in English and for the
 * brain: the report is read in full from its attachment.
 */
export function personLine(agent: AgentItem, mission: Pick<TeamMission, 'tickets'> | null = null, { taskShown = false } = {}): string {
  const declared = [...agent.call.result.matchAll(PERSON)].at(-1)?.[1]?.trim()
  if (declared) return declared
  const asked = taskShown ? '' : askOf(String(agent.call.input.description ?? ''), mission)
  if (asked) return asked.charAt(0).toUpperCase() + asked.slice(1)
  return t(`conversation.team.did.${roleOf(agent.call.input.subagent_type)}` as MessageKey)
}

/** The report as it reads in full: without its line for the person, said already. */
export const reportBody = (report: string): string => report.replace(PERSON, '').trimEnd()

/** How many words a text holds. */
export const wordCount = (text: string): number => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length

/**
 * A task as I ask it, from its call's description (skills/brain: a short infinitive in the person's language; in a
 * mission, the ticket's id in parentheses). In a mission, the id in parentheses or after a dash goes — the ticket's bar
 * says it —; one inside the words becomes its number in the mission (« Planifier LAR-5 » → « planifier #1 »). The
 * first letter lowered, unless it opens on a name in capitals ('API', 'PR').
 */
export function askOf(task: string, mission: Pick<TeamMission, 'tickets'> | null = null): string {
  const tag = (n: string): string => {
    const hit = mission && byNumber(mission, n)
    return hit ? missionTicketTag(mission, hit.id) : ''
  }
  const said = task
    .replace(/\s*[([]\s*[A-Z]{2,8}-(\d+)\s*[)\]]/g, (whole: string, n: string) => (tag(n) ? '' : whole))
    .replace(/\s+[—–:·-]\s*[A-Z]{2,8}-(\d+)\s*$/, (whole: string, n: string) => (tag(n) ? '' : whole))
    .replace(TICKET_KEYS, (key: string, n: string) => tag(n) || key)
    .trim()
  return /^[A-Z]{2}/.test(said) ? said : said.charAt(0).toLowerCase() + said.slice(1)
}
