import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { chatOf, type ChatRecord } from '../../../../shared/chat'
import type { RunRow, TicketRow } from '../../../../shared/entities'
import { t } from '../../../../shared/i18n'
import { sampleMission } from '../mission/missionSample'
import { sampleConversation } from '../mission/conversationSample'
import { askOf, folds, personLine, reportBody, sectionDigest, sentAgents, teamMessagesOf, teamSectionsOf, wordCount, type AgentItem, type TeamMessage } from './teamModel'

const { mission } = sampleMission()
const { s } = sampleConversation(mission)
const now = Date.now()
/** A transcript as Claude Code writes it, from this folder's fixtures. */
const transcript = (name: string): ChatRecord[] =>
  readFileSync(join(import.meta.dirname, '__fixtures__', name), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as ChatRecord)
const said = (m: TeamMessage): string => (m.kind === 'brief' || m.kind === 'answer' ? `${m.kind}:${m.agent.id}` : m.kind)

/**
 * A real mission (the test Jarvis's « Le nombre d'articles », 2026-10-23): its brain's transcript, trimmed of its
 * thoughts and long tool outputs, and its runs and tickets as the database held them. Written before agents declared
 * their line for the person: what an older session shows.
 */
const real = {
  s: chatOf(transcript('mission-larder.jsonl')),
  ...(JSON.parse(readFileSync(join(import.meta.dirname, '__fixtures__', 'mission-larder.json'), 'utf8')) as { runs: RunRow[]; tickets: TicketRow[] }),
}
const LAR5 = real.tickets[0].id

/**
 * A real discussion, no mission behind it (the test Jarvis's, 2026-10-24): questions answered by me, and one task I
 * sent an investigator in the foreground (« Compter les fichiers .js »), whose report has no line for the person.
 */
const discussion = chatOf(transcript('discussion-larder.jsonl'))

describe('the team view, on the sample mission', () => {
  it('says each agent as my brief then its answer: next to it in the foreground, where it came back in the background', () => {
    const order = teamMessagesOf(s, mission).map(said)
    expect(order.slice(0, 6)).toEqual(['you', 'jarvis', 'brief:r8', 'answer:r8', 'brief:r5', 'answer:r5'])
    // r14 came back before r1 left; r7 came back after r1 left, while r1 still works (its slot right after its brief).
    const tail = order.slice(order.indexOf('brief:r7'))
    expect(tail).toEqual(['brief:r7', 'brief:r14', 'answer:r14', 'brief:r1', 'answer:r1', 'answer:r7', 'brief:r6', 'answer:r6'])
  })

  it('times an answer when it came back, and keeps the question to you open', () => {
    const messages = teamMessagesOf(s, mission)
    const r7 = messages.find((m) => m.kind === 'answer' && m.agent.id === 'r7')
    expect(r7?.at).toBe(mission.runs.find((r) => r.id === 'r7')?.ended_at)
    const question = messages.find((m) => m.kind === 'question')
    // Asked after #3's demo came back: its time, not the demo's start.
    expect(question).toMatchObject({ open: true, text: t('system.missionSample.talk.question'), at: mission.runs.find((r) => r.id === 'r2')?.ended_at })
  })

  it('sets my words in the ticket I start work on next, else the one the turn last heard of, and yours in the mission', () => {
    const sections = teamSectionsOf(s, mission)
    expect(sections.map((x) => x.ticket?.id ?? null)).toEqual([null, 't1', 't3', 't5', 't2', 't5'])
    const one = sections[1].messages
    // 'go' and 'retry' announce #1's next agents; 'shipped' follows #1's demo; 'next' announces #3's plan.
    expect(one.filter((m) => m.kind === 'jarvis').map((m) => (m.kind === 'jarvis' ? m.text : ''))).toEqual([t('system.missionSample.talk.go'), t('system.missionSample.talk.retry'), t('system.missionSample.talk.shipped')])
    expect(sections[2].messages[0]).toMatchObject({ kind: 'jarvis', text: t('system.missionSample.talk.next') })
    expect(sections[2].messages.at(-1)).toMatchObject({ kind: 'question' })
    expect(sections[3].messages[0]).toMatchObject({ kind: 'jarvis', text: t('system.missionSample.talk.parallel') })
  })

  it('reads a shipped ticket\'s section as its steps, the failed review and the code sent again in it', () => {
    const sections = teamSectionsOf(s, mission)
    const one = sections[1]
    expect(folds(one, now)).toBe(true)
    expect(folds(sections[2], now)).toBe(false)
    const digest = sectionDigest(one, now)
    expect(digest.steps).toEqual([
      { step: 'plan', failed: false },
      { step: 'code', failed: false },
      { step: 'review', failed: true },
      { step: 'code', failed: false },
      { step: 'review', failed: false },
      { step: 'demo', failed: false },
    ])
    // From #1's plan sent (9:53) to my word that it shipped (11:12).
    expect(Math.round(digest.durationMs / 60_000)).toBe(79)
  })

  it('never folds a finished ticket\'s section no agent worked in: nothing to sum it up with', () => {
    const one = teamSectionsOf(s, mission)[1]
    const talk = { ...one, messages: one.messages.filter((m) => m.kind === 'jarvis') }
    expect(talk.messages.length).toBeGreaterThan(0)
    expect(folds(talk, now)).toBe(false)
  })
})

describe('the team view, on a real mission', () => {
  const messages = teamMessagesOf(real.s, real)

  it('says each agent the brain sent, back where its notification came, never those they sent', () => {
    expect(messages.filter((m) => m.kind === 'brief' || m.kind === 'answer').map((m) => (m.kind === 'brief' || m.kind === 'answer' ? `${m.kind}:${m.role}` : ''))).toEqual([
      'brief:planner', 'answer:planner', 'brief:implementer', 'answer:implementer', 'brief:reviewer', 'answer:reviewer', 'brief:demo', 'answer:demo',
    ])
    // The builder the implementer sent has a run, but it's the implementer's: not one of the brain's.
    expect(sentAgents(real.s).map((a) => a.id)).not.toContain(real.runs.find((r) => r.agent === 'builder')?.id)
  })

  it('reads which ticket each message is about from the turn\'s facts: the cut and your words are the mission\'s', () => {
    const sections = teamSectionsOf(real.s, real)
    expect(sections.map((x) => x.ticket?.id ?? null)).toEqual([null, LAR5, null, LAR5])
    // The cut, its question and your go: the mission's own, though the ticket was written in that turn.
    expect(sections[0].messages.map((m) => m.kind)).toEqual(['you', 'jarvis', 'question', 'jarvis', 'you'])
    // Sent the plan, then said so: the ticket's.
    expect(sections[1].messages.slice(0, 2).map((m) => m.kind)).toEqual(['brief', 'jarvis'])
    // The question the plan raised: asked after the ticket was moved to wait on it.
    expect(sections[1].messages.find((m) => m.kind === 'question')?.ticket).toBe(LAR5)
  })

  it('says an older session\'s answer, with no line for you, by what it was asked — never by its raw report', () => {
    const lines = messages.flatMap((m) => (m.kind === 'answer' ? [personLine(m.agent, real)] : []))
    expect(lines).toEqual(['Planifier #1', 'Coder #1', 'Relire #1', 'Démo de #1'])
    // What its report says in English stays in the report, read in full from the attachment.
    const review = messages.find((m) => m.kind === 'answer' && m.role === 'reviewer')
    expect(review?.kind === 'answer' && reportBody(review.agent.call.result)).toContain('I ran `npm test` in the mission folder')
  })

  it('asks the task an older description says, its ticket by its number in the mission', () => {
    const asks = messages.flatMap((m) => (m.kind === 'brief' ? [askOf(String(m.agent.call.input.description), real)] : []))
    expect(asks).toEqual(['planifier #1', 'coder #1', 'relire #1', 'démo de #1'])
  })
})

describe('the team view, on a discussion', () => {
  it('reads the transcript alone: my words, yours and the agent I sent, in their order, none about a ticket', () => {
    const messages = teamMessagesOf(discussion)
    expect(messages.map(said)).toEqual(['you', 'jarvis', 'you', 'jarvis', 'you', `brief:${sentAgents(discussion)[0].id}`, `answer:${sentAgents(discussion)[0].id}`, 'jarvis', 'you', 'jarvis', 'you', 'jarvis', 'you', 'jarvis'])
    expect(messages.every((m) => m.ticket === null)).toBe(true)
    const answer = messages.find((m) => m.kind === 'answer')
    expect(answer).toMatchObject({ role: 'investigator', run: null })
    // Back in the foreground: my words after it come after its answer.
    expect(Date.parse(answer?.at ?? '')).toBeLessThanOrEqual(Date.parse(messages[7].at))
  })

  it('holds them in one section, with no ticket, that never folds', () => {
    const sections = teamSectionsOf(discussion)
    expect(sections).toHaveLength(1)
    expect(sections[0].ticket).toBeNull()
    expect(folds(sections[0], now)).toBe(false)
    expect(sectionDigest(sections[0], now).steps).toEqual([])
  })

  it('asks the task its description says, and says an agent with no line for you by that task', () => {
    const [agent] = sentAgents(discussion)
    expect(askOf(String(agent.call.input.description))).toBe('compter les fichiers .js')
    // A ticket's id in a discussion's words stays as said: no mission numbers it.
    expect(askOf('Relire APP-52')).toBe('relire APP-52')
    expect(personLine(agent)).toBe('Compter les fichiers .js')
  })
})

describe('what an agent declares', () => {
  /** An agent the brain sent, as the transcript gives it: its type, its description, its report. */
  const agentOf = (type: string, description: string | undefined, result: string): AgentItem => {
    const [real] = sentAgents(discussion)
    return { ...real, call: { ...real.call, input: { ...real.call.input, subagent_type: type, description }, result } }
  }

  it('says the line it declares for you; else what it was asked, in your words; else what its role did — never its raw report', () => {
    const report = 'Status: done\n\n## What I did\n- Added the hook\n\nFor the person: Le forfait arrive.'
    expect(personLine(agentOf('jarvis:implementer', 'Construire la jauge', report))).toBe('Le forfait arrive.')
    expect(reportBody(report)).toBe('Status: done\n\n## What I did\n- Added the hook')
    const raw = 'git status --short in /Users/theo/.jarvis-dev/worktrees/larder printed nothing. I played the 6 steps.'
    const tickets = { tickets: [{ id: 'x', number: 6, created_at: '2026-10-24T09:00:00Z' }] as TicketRow[] }
    expect(personLine(agentOf('jarvis:demo', 'Rejouer la démo de LAR-6', raw), tickets)).toBe('Rejouer la démo de #1')
    expect(personLine(agentOf('jarvis:reviewer', undefined, raw))).toBe(t('conversation.team.did.reviewer'))
    expect(personLine(agentOf('jarvis:demo', '  ', raw))).toBe(t('conversation.team.did.demo'))
    expect(personLine(agentOf('Explore', undefined, raw))).toBe(t('conversation.team.did.agent'))
    expect(wordCount('## What I did\n- Added the `hook`, 3 tests')).toBe(8)
  })

  it('asks a task in a sentence: the ticket\'s id in parentheses or after a dash dropped, its first letter lowered unless a name in capitals', () => {
    const tickets = { tickets: [{ id: 'x', number: 52, created_at: '2026-10-28T09:00:00Z' }] as TicketRow[] }
    expect(askOf('Construire la jauge (APP-52)', tickets)).toBe('construire la jauge')
    expect(askOf('Construire la jauge — APP-52', tickets)).toBe('construire la jauge')
    expect(askOf('Relire APP-52', tickets)).toBe('relire #1')
    expect(askOf('Relire APP-9', tickets)).toBe('relire APP-9')
    expect(askOf('API à relire', tickets)).toBe('API à relire')
  })
})
