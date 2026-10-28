// PROTOTYPE (dev only, behind the mission head's toggle): the « team view » of a mission's conversation, read from the
// same transcript as today's view — no new tracking. What production would need declared is said where it's guessed.
import type { ChatItem, ChatState } from '../../../../shared/chat'
import type { MissionView, RunRow, TicketRow } from '../../../../shared/entities'
import { keptCardOf } from '../../../../shared/keptAsk'
import { roleOf, type Role } from '@/components/conversation/members'
import { agentState, reportExcerpt } from '@/components/conversation/agents'

export type AgentItem = Extract<ChatItem, { kind: 'agent' }>

/**
 * A message of the team view. Jarvis's brief to an agent and the agent's answer are two messages, the answer a reply to
 * the brief (Discord's codes); my own reads and commands are not said here — today's view keeps them.
 */
export type TeamMessage =
  | { kind: 'you'; id: string; at: string; text: string }
  | { kind: 'jarvis'; id: string; at: string; text: string }
  /** a question to you: `open` while it waits */
  | { kind: 'question'; id: string; at: string; text: string; open: boolean }
  | { kind: 'brief'; id: string; at: string; role: Role; agent: AgentItem; run: RunRow | null }
  /** the agent's answer, a reply to its brief; while it works, its slot ('… is typing') */
  | { kind: 'answer'; id: string; at: string; role: Role; agent: AgentItem; run: RunRow | null }
  | { kind: 'error'; id: string; at: string; text: string }

/** A run of messages about one ticket (null: the mission's own), in the conversation's order. */
export type TeamSection = { id: string; ticket: TicketRow | null; messages: TeamMessage[] }

const isAgent = (m: TeamMessage): m is Extract<TeamMessage, { kind: 'brief' | 'answer' }> => m.kind === 'brief' || m.kind === 'answer'
const iso = (ms: number | undefined): string => (ms && Number.isFinite(ms) ? new Date(ms).toISOString() : '')

/**
 * The conversation as the team's messages: each agent sent is my brief, then its answer — right after it when it
 * worked in the foreground, where it came back (Claude Code's notification) when it worked in the background, its
 * slot right after the brief while it works. A message without a time takes the one before it.
 */
export function teamMessagesOf(s: ChatState, runs: readonly RunRow[]): TeamMessage[] {
  const byId = new Map(runs.map((r) => [r.id, r]))
  const comesBack = new Set(s.items.filter((i) => i.kind === 'agentDone').map((i) => (i as Extract<ChatItem, { kind: 'agentDone' }>).callId))
  const out: TeamMessage[] = []
  let last = ''
  const answer = (agent: AgentItem, at: string): TeamMessage => ({ kind: 'answer', id: `answer-${agent.id}`, at, role: roleOf(agent.call.input.subagent_type), agent, run: byId.get(agent.id) ?? null })
  for (const i of s.items) {
    const at = ('at' in i && i.at) || last
    last = at
    if (i.kind === 'you') out.push({ kind: 'you', id: i.id, at, text: i.text })
    else if (i.kind === 'ai') out.push({ kind: 'jarvis', id: i.id, at, text: i.text })
    else if (i.kind === 'question') {
      const kept = keptCardOf(i.call.result) !== null
      out.push({ kind: 'question', id: i.id, at, text: i.questions.map((q) => q.question).join(' '), open: i.call.status === 'running' || (kept && i.call.answer === undefined) })
    } else if (i.kind === 'agent') {
      out.push({ kind: 'brief', id: `brief-${i.id}`, at, role: roleOf(i.call.input.subagent_type), agent: i, run: byId.get(i.id) ?? null })
      if (comesBack.has(i.id)) continue
      // In the foreground, what follows its answer comes after it.
      if (i.endedAt) last = iso(i.endedAt)
      out.push(answer(i, iso(i.endedAt) || at))
    } else if (i.kind === 'agentDone') {
      const agent = s.agents.get(i.callId)
      if (!agent) continue
      const back = iso(agent.endedAt) || at
      last = back
      out.push(answer(agent, back))
    } else if (i.kind === 'note' && i.tone === 'error') out.push({ kind: 'error', id: i.id, at, text: i.text })
  }
  return out
}

/**
 * Which ticket each message is about. An agent's: its run's (mission.runs, by its call's id). Anyone else's, from what
 * surrounds it — between two messages of one ticket, that ticket; my words just before a brief, the brief's ticket (I
 * say what I'm about to do); else the ticket of the agents just before, unless you spoke since; else the mission's own.
 * PROTOTYPE: production would have the brain declare the ticket a message is about.
 */
export function ticketsOf(messages: readonly TeamMessage[]): (string | null)[] {
  const own = messages.map((m) => (isAgent(m) ? m.run?.ticket || null : undefined))
  return messages.map((m, k) => {
    if (own[k] !== undefined) return own[k]
    let p = k - 1
    let youSince = false
    for (; p >= 0 && own[p] === undefined; p--) if (messages[p].kind === 'you') youSince = true
    let q = k + 1
    while (q < messages.length && own[q] === undefined) q++
    const prev = p >= 0 ? own[p] : null
    const next = q < messages.length ? own[q] : null
    if (prev && prev === next) return prev
    if (m.kind !== 'you' && messages[k + 1]?.kind === 'brief') return next ?? null
    if (prev && m.kind !== 'you' && !youSince) return prev
    return null
  })
}

/** The team's messages in sections, a new one each time the ticket changes. */
export function teamSectionsOf(s: ChatState, mission: Pick<MissionView, 'runs' | 'tickets'>): TeamSection[] {
  const messages = teamMessagesOf(s, mission.runs)
  const tickets = ticketsOf(messages)
  const out: TeamSection[] = []
  messages.forEach((m, k) => {
    const id = tickets[k]
    const section = out.at(-1)
    if (section && (section.ticket?.id ?? null) === id) section.messages.push(m)
    else out.push({ id: `section-${m.id}`, ticket: (id && mission.tickets.find((x) => x.id === id)) || null, messages: [m] })
  })
  return out
}

/** A step of a ticket as a section ran it: its step's key, and whether its agent failed. */
export type SectionStep = { step: string; failed: boolean }

/**
 * What a finished section did, for its folded line: its steps in order (a step sent again after a failure shows twice),
 * and how long from its first brief to its last answer. `done`: no agent of it still at work.
 */
export function sectionDigest(section: TeamSection, now: number): { steps: SectionStep[]; durationMs: number; done: boolean } {
  const briefs = section.messages.filter((m): m is Extract<TeamMessage, { kind: 'brief' }> => m.kind === 'brief')
  const steps = briefs.map((b) => ({ step: b.run?.step || '', failed: agentState(b.agent, now).failed })).filter((x) => x.step)
  const times = section.messages.map((m) => Date.parse(m.at)).filter(Number.isFinite)
  const first = briefs[0] ? Date.parse(briefs[0].at) : NaN
  const durationMs = Number.isFinite(first) && times.length ? Math.max(...times) - first : 0
  return { steps, durationMs: Math.max(0, durationMs), done: briefs.every((b) => !agentState(b.agent, now).running) }
}

/** A finished ticket's sections fold to one line: shipped or ready, nothing of it at work. */
export const folds = (section: TeamSection, now: number): boolean =>
  !!section.ticket && (section.ticket.status === 'shipped' || section.ticket.status === 'ready') && sectionDigest(section, now).done

const PERSON = /^For the person:\s*(.+)$/gm

/**
 * The line an agent says to you about its report. PROTOTYPE: the sample's agents end their report with
 * `For the person: …` (one sentence in your language); production would have every agent declare it. Without it, the
 * report's first line, as today's view says it.
 */
export function personLine(report: string): string {
  const said = [...report.matchAll(PERSON)].at(-1)?.[1]?.trim()
  return said || reportExcerpt(report)
}

/** The report as it reads in full: without its line for the person, said already. */
export const reportBody = (report: string): string => report.replace(PERSON, '').trimEnd()

/** How many words a text holds. */
export const wordCount = (text: string): number => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length

/** A task as I ask it: its first letter lowered, unless it opens on a name in capitals ('API', 'PR'). */
export const askOf = (task: string): string => (/^[A-Z]{2}/.test(task) ? task : task.charAt(0).toLowerCase() + task.slice(1))
