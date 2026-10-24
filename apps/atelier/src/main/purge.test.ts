import { describe, expect, it } from 'vitest'
import { purgeableMissions, purgeableTickets } from './purge.js'
import type { PrState, TicketPr } from '../shared/pr.js'

const pr = (state: PrState, repo = 'o/r'): TicketPr => ({ repo, number: 1, url: `https://github.com/${repo}/pull/1`, state, ci: '', checks: [], own: repo === 'o/r' })

describe('the ticket folders that can go', () => {
  const tickets = [
    { id: 'shipped', project: '/p', worktree: '/w/shipped', prs: [pr('MERGED')] },
    { id: 'merged', project: '/p', worktree: '/w/merged', prs: [pr('MERGED')] },
    { id: 'open', project: '/p', worktree: '/w/open', prs: [pr('OPEN')] },
    { id: 'busy', project: '/p', worktree: '/w/busy', prs: [pr('MERGED')] },
    { id: 'gone', project: '/p', worktree: '/w/gone', prs: [pr('MERGED')] },
    { id: 'none', project: '/p', worktree: '', prs: [pr('MERGED')] },
    // Its code merged, its infra's PR still open: not in main yet.
    { id: 'half', project: '/p', worktree: '/w/half', prs: [pr('MERGED'), pr('OPEN', 'o/infra')] },
  ]
  const ctx = { shipped: new Set(['shipped']), busy: new Set(['busy']), exists: (p: string) => p !== '/w/gone' }

  it('in main — shipped, or merged by hand —, with no session on it, still on disk', () => {
    expect(purgeableTickets(tickets, ctx)).toEqual([
      { id: 'shipped', project: '/p', path: '/w/shipped', reason: 'shipped' },
      { id: 'merged', project: '/p', path: '/w/merged', reason: 'merged' },
    ])
  })
})

describe('the mission folders that can go', () => {
  const missions = [
    { id: 'done', project: '/p', folder: '/w/done', status: 'done', session: 's1' },
    { id: 'running', project: '/p', folder: '/w/running', status: 'running', session: 's2' },
    { id: 'talking', project: '/p', folder: '/w/talking', status: 'done', session: 'busy' },
    { id: 'gone', project: '/p', folder: '/w/gone', status: 'done', session: 's3' },
    { id: 'none', project: '/p', folder: '', status: 'done', session: 's4' },
  ]
  it('done, its brain not at work, still on disk', () => {
    expect(purgeableMissions(missions, { busy: new Set(['busy']), exists: (p) => p !== '/w/gone' })).toEqual([
      { id: 'done', project: '/p', path: '/w/done', reason: 'missionDone' },
    ])
  })
})
