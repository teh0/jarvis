import { describe, expect, it } from 'vitest'
import { t } from '../../../../shared/i18n'
import { sampleMission } from './missionSample'
import { sampleConversation } from './conversationSample'
import { askOf, folds, personLine, reportBody, sectionDigest, teamMessagesOf, teamSectionsOf, ticketsOf, wordCount, type TeamMessage } from './teamPrototype'

const { mission } = sampleMission()
const { s } = sampleConversation(mission)
const now = Date.now()
const said = (m: TeamMessage): string => (m.kind === 'brief' || m.kind === 'answer' ? `${m.kind}:${m.agent.id}` : m.kind)

describe('the team view (prototype)', () => {
  it('says each agent as my brief then its answer: next to it in the foreground, where it came back in the background', () => {
    const order = teamMessagesOf(s, mission.runs).map(said)
    expect(order.slice(0, 6)).toEqual(['you', 'jarvis', 'brief:r8', 'answer:r8', 'brief:r5', 'answer:r5'])
    // r14 came back before r1 left; r7 came back after r1 left, while r1 still works (its slot right after its brief).
    const tail = order.slice(order.indexOf('brief:r7'))
    expect(tail).toEqual(['brief:r7', 'brief:r14', 'answer:r14', 'brief:r1', 'answer:r1', 'answer:r7', 'brief:r6', 'answer:r6'])
  })

  it('times an answer when it came back, and keeps the question to you open', () => {
    const messages = teamMessagesOf(s, mission.runs)
    const r7 = messages.find((m) => m.kind === 'answer' && m.agent.id === 'r7')
    expect(r7?.at).toBe(mission.runs.find((r) => r.id === 'r7')?.ended_at)
    const question = messages.find((m) => m.kind === 'question')
    // Asked after #3's demo came back: its time, not the demo's start.
    expect(question).toMatchObject({ open: true, text: t('system.missionSample.talk.question'), at: mission.runs.find((r) => r.id === 'r2')?.ended_at })
  })

  it('sets my words in the ticket around them, the next brief\'s when I announce it, and yours in the mission', () => {
    const sections = teamSectionsOf(s, mission)
    expect(sections.map((x) => x.ticket?.id ?? null)).toEqual([null, 't1', 't3', 't5', 't2', 't5'])
    const one = sections[1].messages
    // 'retry' sits between two agents of #1; 'shipped' follows #1's demo; 'next' announces #3's plan.
    expect(one.filter((m) => m.kind === 'jarvis').map((m) => (m.kind === 'jarvis' ? m.text : ''))).toEqual([t('system.missionSample.talk.go'), t('system.missionSample.talk.retry'), t('system.missionSample.talk.shipped')])
    expect(sections[2].messages[0]).toMatchObject({ kind: 'jarvis', text: t('system.missionSample.talk.next') })
    expect(sections[3].messages[0]).toMatchObject({ kind: 'jarvis', text: t('system.missionSample.talk.parallel') })
  })

  it('reads a ticket\'s ticket from what surrounds a message, never across your words', () => {
    const m = (kind: 'you' | 'jarvis', id: string): TeamMessage => ({ kind, id, at: '', text: '' })
    const agent = (id: string, ticket: string): TeamMessage => ({ kind: 'answer', id, at: '', role: 'planner', agent: {} as never, run: { ticket } as never })
    expect(ticketsOf([agent('a', 'x'), m('you', 'y'), m('jarvis', 'j')])).toEqual(['x', null, null])
    expect(ticketsOf([agent('a', 'x'), m('jarvis', 'j'), agent('b', 'z')])).toEqual(['x', 'x', 'z'])
  })

  it('folds a shipped ticket\'s section to its steps, the failed review and the code sent again in it', () => {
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

  it('reads the line an agent says to you, else its report\'s first words; the report in full without it', () => {
    const report = 'Status: done\n\n## What I did\n- Added the hook\n\nFor the person: Le forfait arrive.'
    expect(personLine(report)).toBe('Le forfait arrive.')
    expect(reportBody(report)).toBe('Status: done\n\n## What I did\n- Added the hook')
    expect(personLine('Status: done\n\nAdded the hook.')).toBe('Added the hook.')
    expect(wordCount('## What I did\n- Added the `hook`, 3 tests')).toBe(8)
  })

  it('asks a task in a sentence, its first letter lowered unless it is a name in capitals', () => {
    expect(askOf('Relire la carte')).toBe('relire la carte')
    expect(askOf('API à relire')).toBe('API à relire')
  })
})
