import { describe, expect, it } from 'vitest'
import { purgeableTickets } from './purge.js'

describe('the ticket folders that can go', () => {
  const tickets = [
    { id: 'shipped', project: '/p', worktree: '/w/shipped', pr_state: 'MERGED' },
    { id: 'merged', project: '/p', worktree: '/w/merged', pr_state: 'MERGED' },
    { id: 'open', project: '/p', worktree: '/w/open', pr_state: 'OPEN' },
    { id: 'busy', project: '/p', worktree: '/w/busy', pr_state: 'MERGED' },
    { id: 'gone', project: '/p', worktree: '/w/gone', pr_state: 'MERGED' },
    { id: 'none', project: '/p', worktree: '', pr_state: 'MERGED' },
  ]
  const ctx = { shipped: new Set(['shipped']), busy: new Set(['busy']), exists: (p: string) => p !== '/w/gone' }

  it('in main — shipped, or merged by hand —, with no session on it, still on disk', () => {
    expect(purgeableTickets(tickets, ctx)).toEqual([
      { id: 'shipped', project: '/p', path: '/w/shipped', reason: 'shipped' },
      { id: 'merged', project: '/p', path: '/w/merged', reason: 'merged' },
    ])
  })
})
