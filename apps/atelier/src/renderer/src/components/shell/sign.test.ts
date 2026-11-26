import { describe, expect, it } from 'vitest'
import { endedTurns, homeMissionFacts, signOf, signWords, turnsOf, type Turn } from './sign'
import type { HomeData, HomeMission } from '../../../../shared/home'
import type { Talk } from './lists'

const quiet = { waiting: false, working: false, unseen: false }
const facts = (group: 'waiting' | 'working' | 'discussion' | 'paused' | 'done', shipped = 3, total = 5) => ({ group, shipped, total })

describe('the sign of a conversation', () => {
  it('says nothing of a quiet discussion: its icon stays', () => {
    expect(signOf(quiet)).toEqual({ kind: 'none' })
  })

  it('puts what waits on you first, then the work, then the answer not seen, then the mission’s state', () => {
    expect(signOf({ waiting: true, working: true, unseen: true })).toEqual({ kind: 'waiting' })
    expect(signOf({ ...quiet, working: true, unseen: true })).toEqual({ kind: 'working' })
    expect(signOf({ ...quiet, unseen: true })).toEqual({ kind: 'unseen' })
    expect(signOf({ ...quiet, unseen: true, mission: facts('working') })).toEqual({ kind: 'mission', group: 'working', shipped: 3, total: 5 })
    expect(signOf({ ...quiet, unseen: true, mission: facts('done') })).toEqual({ kind: 'unseen' })
    expect(signOf({ waiting: true, working: false, unseen: false, mission: facts('working') })).toEqual({ kind: 'waiting' })
  })

  it('tells a mission by its state: at work its ring, at rest its frozen ring, done its check, still talked its icon', () => {
    expect(signOf({ ...quiet, mission: facts('working') })).toEqual({ kind: 'mission', group: 'working', shipped: 3, total: 5 })
    expect(signOf({ ...quiet, mission: facts('paused') })).toEqual({ kind: 'mission', group: 'paused', shipped: 3, total: 5 })
    expect(signOf({ ...quiet, mission: facts('done', 5, 5) })).toEqual({ kind: 'mission', group: 'done', shipped: 5, total: 5 })
    expect(signOf({ ...quiet, mission: facts('discussion') })).toEqual({ kind: 'none' })
    // A mission's own ask (a ticket's) waits on you even when Home has not counted it yet.
    expect(signOf({ ...quiet, mission: facts('waiting') })).toEqual({ kind: 'waiting' })
    // A mission's brain at work is its ring, never the discussion's spinner.
    expect(signOf({ ...quiet, working: true, mission: facts('working') }).kind).toBe('mission')
  })

  it('says the state in words for the tooltip', () => {
    expect(signWords({ kind: 'none' })).toBe('')
    expect(signWords({ kind: 'waiting' })).toBe("T'attend")
    expect(signWords({ kind: 'working' })).toBe('Je travaille…')
    expect(signWords({ kind: 'unseen' })).toBe('Nouvelle réponse')
    expect(signWords({ kind: 'mission', group: 'working', shipped: 3, total: 5 })).toBe('Mission en cours · 3 tickets livrés sur 5')
    expect(signWords({ kind: 'mission', group: 'working', shipped: 1, total: 4 })).toBe('Mission en cours · 1 ticket livré sur 4')
    expect(signWords({ kind: 'mission', group: 'working', shipped: 0, total: 0 })).toBe('Mission en cours')
    expect(signWords({ kind: 'mission', group: 'paused', shipped: 3, total: 5 })).toBe('En pause')
    expect(signWords({ kind: 'mission', group: 'done', shipped: 5, total: 5 })).toBe('Mission livrée')
  })
})

describe('a mission as Home lists it', () => {
  const m = (extra: Partial<HomeMission>): HomeMission => ({ id: 'm', project: '/p', projectName: 'p', session: 's', title: 'M', status: 'discussion', shipped: 3, total: 5, current: '', step: '', state: '', tokens: 0, cost: 0, ...extra })
  it('reads its group and its tickets shipped', () => {
    expect(homeMissionFacts(m({ status: 'running' }))).toEqual({ group: 'working', shipped: 3, total: 5 })
    expect(homeMissionFacts(m({ state: 'working' }))).toEqual({ group: 'working', shipped: 3, total: 5 })
    expect(homeMissionFacts(m({ status: 'paused', state: 'asks' })).group).toBe('paused')
    expect(homeMissionFacts(m({ state: 'asks' })).group).toBe('waiting')
    expect(homeMissionFacts(m({ status: 'done' })).group).toBe('done')
    expect(homeMissionFacts(m({})).group).toBe('discussion')
  })
})

describe('a turn that ends', () => {
  const talk = (session: string, state: Talk['state'], excerpt: string): Talk => ({ session, project: '/p', projectName: 'p', title: session, created_at: '', updated_at: '', state, twin: '', excerpt })
  const home = (state: HomeMission['state']): HomeData => ({ tickets: [], waiting: [], discussions: [], activity: {}, tokens: {}, missions: [{ id: 'm', project: '/p', projectName: 'p', session: 'ms', title: 'M', status: 'running', shipped: 0, total: 2, current: '', step: '', state, tokens: 0, cost: 0 }] })

  it('reads each conversation’s turn: a discussion by its state and its last words, a mission by its brain', () => {
    expect(turnsOf(home('working'), [talk('d', 'working', 'Bonjour')])).toEqual({
      d: { kind: 'discussion', working: true, said: 'Bonjour' },
      ms: { kind: 'mission', working: true, said: '' },
    })
  })

  it('ends when the work stops or when new last words come', () => {
    const before = turnsOf(home('working'), [talk('a', 'working', 'x'), talk('b', '', 'x'), talk('c', '', 'x'), talk('d', 'working', 'x')])
    const after = turnsOf(home(''), [talk('a', '', 'x'), talk('b', '', 'une réponse'), talk('c', '', 'x'), talk('d', 'working', 'y')])
    expect(endedTurns(before, after).sort()).toEqual(['a', 'b', 'ms'])
  })

  it('never at the first reading, for a conversation just come, nor for one that turned from a discussion into a mission', () => {
    const now = turnsOf(null, [talk('a', '', 'x')])
    expect(endedTurns(null, now)).toEqual([])
    expect(endedTurns({}, now)).toEqual([])
    const was: Record<string, Turn> = { ms: { kind: 'discussion', working: false, said: '@mission' } }
    expect(endedTurns(was, turnsOf(home(''), []))).toEqual([])
  })
})
