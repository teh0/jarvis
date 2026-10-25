import { beforeAll, describe, expect, it } from 'vitest'
import { closeRunTree, open, dbPath, runsOfMission } from './db.js'

/**
 * A mission's runs close on whichever event comes first; the hand-back fills in whenever it arrives. The transcript
 * side (main/handBack.ts) is read through the session's file, absent here: these runs have no transcript.
 */
beforeAll(() => {
  process.env['ATELIER_BASE'] = ':memory:'
})

const seed = (id: string, parent = ''): void => {
  open(dbPath())
    .prepare("insert into run (id, session, mission, ticket, parent, step, agent, description, started_at) values (?, 's1', 'm1', 't1', ?, 'code', 'implementer', ?, '2026-10-25T08:00:00Z')")
    .run(id, parent, id)
}
const row = (id: string) => runsOfMission('m1').find((r) => r.id === id)!

describe('closing a mission agent', () => {
  it('takes its outcome from the Status line of its answer, not from the event', () => {
    seed('r-review')
    closeRunTree('r-review', '2026-10-25T09:00:00Z', 'done', '## Review (round 1)\nStatus: failed\nVerdict: À corriger')
    expect(row('r-review').outcome).toBe('failed')
    expect(row('r-review').summary).toContain('À corriger')
  })

  it('closes on a notification without text, then keeps the hand-back the hook brings later', () => {
    seed('r-late')
    closeRunTree('r-late', '2026-10-25T09:00:00Z', 'done')
    expect(row('r-late')).toMatchObject({ outcome: 'done', summary: '', ended_at: '2026-10-25T09:00:00Z' })
    closeRunTree('r-late', '2026-10-25T09:00:02Z', 'done', 'Status: asks\nThe person decides the ACL.')
    expect(row('r-late')).toMatchObject({ outcome: 'asks', ended_at: '2026-10-25T09:00:00Z' })
    expect(row('r-late').summary).toContain('ACL')
  })

  it('never rewrites a hand-back already kept', () => {
    seed('r-kept')
    closeRunTree('r-kept', '2026-10-25T09:00:00Z', 'done', 'Status: done\nProof: 4/4')
    closeRunTree('r-kept', '2026-10-25T09:00:05Z', 'failed', 'Status: failed')
    expect(row('r-kept')).toMatchObject({ outcome: 'done', summary: 'Status: done\nProof: 4/4' })
  })

  it('reads « DONE » as done', () => {
    seed('r-caps')
    closeRunTree('r-caps', '2026-10-25T09:00:00Z', 'failed', 'Status: DONE\nCommit: b3e1b98')
    expect(row('r-caps').outcome).toBe('done')
  })

  it('stops the agents it had sent, which cannot outlive it', () => {
    seed('r-lead')
    seed('r-kid', 'r-lead')
    closeRunTree('r-lead', '2026-10-25T09:00:00Z', 'done', 'Status: done')
    expect(row('r-kid')).toMatchObject({ outcome: 'stopped', ended_at: '2026-10-25T09:00:00Z' })
  })
})
