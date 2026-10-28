import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { chatOf, type ChatRecord } from '../../../../shared/chat'
import type { RunRow, TicketRow } from '../../../../shared/entities'
import { t } from '../../../../shared/i18n'
import { sampleMission } from './missionSample'
import { sampleConversation } from './conversationSample'
import { askOf, folds, personLine, reportBody, sectionDigest, sentAgents, teamMessagesOf, teamSectionsOf, wordCount, type TeamMessage } from './teamModel'

const { mission } = sampleMission()
const { s } = sampleConversation(mission)
const now = Date.now()
const said = (m: TeamMessage): string => (m.kind === 'brief' || m.kind === 'answer' ? `${m.kind}:${m.agent.id}` : m.kind)

/**
 * A real mission (the test Jarvis's « Le nombre d'articles », 2026-10-23): its brain's transcript, trimmed of its
 * thoughts and long tool outputs, and its runs and tickets as the database held them. Written before agents declared
 * their line for the person: what an older session shows.
 */
const real = {
  s: chatOf(
    readFileSync(join(import.meta.dirname, '__fixtures__', 'mission-larder.jsonl'), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l) as ChatRecord),
  ),
  ...(JSON.parse(readFileSync(join(import.meta.dirname, '__fixtures__', 'mission-larder.json'), 'utf8')) as { runs: RunRow[]; tickets: TicketRow[] }),
}
const LAR5 = real.tickets[0].id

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

  it('takes an older session\'s line for you from its report\'s first sentence, past its status', () => {
    const review = messages.find((m) => m.kind === 'answer' && m.role === 'reviewer')
    expect(review?.kind === 'answer' && personLine(review.agent.call.result)).toBe('I ran npm test in the mission folder and it printed tests 7, pass 7, fail 0.')
  })

  it('asks the task an older description says, its ticket by its number in the mission', () => {
    const asks = messages.flatMap((m) => (m.kind === 'brief' ? [askOf(String(m.agent.call.input.description), real)] : []))
    expect(asks).toEqual(['planifier #1', 'coder #1', 'relire #1', 'démo de #1'])
  })
})

describe('what an agent declares', () => {
  it('reads the line it says to you, else its report\'s first sentence; the report in full without it', () => {
    const report = 'Status: done\n\n## What I did\n- Added the hook\n\nFor the person: Le forfait arrive.'
    expect(personLine(report)).toBe('Le forfait arrive.')
    expect(reportBody(report)).toBe('Status: done\n\n## What I did\n- Added the hook')
    expect(personLine('Status: done\n\nAdded the hook. Then the tests.')).toBe('Added the hook.')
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
