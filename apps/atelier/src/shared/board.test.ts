import { describe, expect, it } from 'vitest'
import { lifeBoardState, waitingOn } from './board.js'
import type { TicketRow } from './entities.js'
import type { PrState, TicketPr } from './pr.js'

const pr = (state: PrState): TicketPr => ({ repo: 'o/r', number: 1, url: 'https://github.com/o/r/pull/1', state, ci: '', own: true })

describe('lifeBoardState: a ticket carried by jarvis:ticket says where it is', () => {
  it('the declared state gives the column; a question waits on you first', () => {
    expect(lifeBoardState('', false)).toBe('inProgress')
    expect(lifeBoardState('working', false)).toBe('inProgress')
    expect(lifeBoardState('to_test', false)).toBe('toReview')
    expect(lifeBoardState('ready', false)).toBe('toReview')
    expect(lifeBoardState('waiting', false)).toBe('waitingOnYou')
    expect(lifeBoardState('to_test', true)).toBe('waitingOnYou')
  })
})

describe('waitingOn: a ticket starts once the tickets it waits on are merged', () => {
  const row = (id: string, more: Partial<TicketRow> = {}): TicketRow => ({ id, blocked_by: '', prs: [], driver: '', ...more }) as TicketRow
  it('names the blockers whose PR is not merged, and forgets a blocker deleted since', () => {
    const api = row('api', { prs: [pr('OPEN')] })
    const done = row('done', { prs: [pr('MERGED')] })
    const sdk = row('sdk', { blocked_by: 'api,done,gone' })
    expect(waitingOn(sdk, [api, done, sdk]).map((t) => t.id)).toEqual(['api'])
    expect(waitingOn(sdk, [{ ...api, prs: [pr('MERGED')] }, done, sdk])).toEqual([])
  })
  it('a ticket already started waits on nothing: its session goes on', () => {
    expect(waitingOn(row('sdk', { blocked_by: 'api', driver: 'skill' }), [row('api')])).toEqual([])
  })
})
