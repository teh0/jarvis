import { beforeAll, describe, expect, it } from 'vitest'
import { closeRunTree, open, dbPath, openRun, reopenRun, runsOfMission } from './db.js'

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

  it('reads "DONE" as done', () => {
    seed('r-caps')
    closeRunTree('r-caps', '2026-10-25T09:00:00Z', 'failed', 'Status: DONE\nCommit: b3e1b98')
    expect(row('r-caps').outcome).toBe('done')
  })

  it('stops the agents it had sent when it is stopped or fails', () => {
    seed('r-lead')
    seed('r-kid', 'r-lead')
    closeRunTree('r-lead', '2026-10-25T09:00:00Z', 'stopped')
    expect(row('r-kid')).toMatchObject({ outcome: 'stopped', ended_at: '2026-10-25T09:00:00Z' })
  })

  it('leaves the agents it sent in the background working when it hands back', () => {
    // 2026-10-30: an implementer handed back « waiting on the builder's commit » while its builder still worked.
    seed('r-waits')
    seed('r-bg', 'r-waits')
    closeRunTree('r-waits', '2026-10-25T09:00:00Z', 'done', 'Status: done')
    expect(row('r-bg').ended_at).toBeNull()
  })
})

describe('an agent written to again (SendMessage)', () => {
  it('works again, and keeps the hand-back of its new end', () => {
    seed('r-again')
    closeRunTree('r-again', '2026-10-25T09:00:00Z', 'done', 'Status: done\nFirst answer')
    reopenRun('r-again')
    expect(row('r-again')).toMatchObject({ ended_at: null, outcome: '', summary: '' })
    closeRunTree('r-again', '2026-10-25T09:10:00Z', 'done', 'Status: done\nSecond answer')
    expect(row('r-again')).toMatchObject({ ended_at: '2026-10-25T09:10:00Z', summary: 'Status: done\nSecond answer' })
  })

  it('changes nothing for one still working, or unknown', () => {
    seed('r-busy')
    reopenRun('r-busy')
    reopenRun('nobody')
    expect(row('r-busy').ended_at).toBeNull()
  })
})

describe('the ticket a mission agent works on', () => {
  const seedMission = (): void => {
    const d = open(dbPath())
    d.prepare("insert or ignore into mission (id, project, number, session, created_at, updated_at) values ('m2', '/p', 2, 'brain-2', '', '')").run()
    for (const [id, number, step] of [['t-29', 29, 'release'], ['t-30', 30, 'plan'], ['t-31', 31, 'plan']] as const)
      d.prepare("insert or ignore into ticket (id, project, slug, type, title, phase, created_at, updated_at, number, mission, position, status, step) values (?, '/p', 'p', 'feature', ?, 'ready', '', '', ?, 'm2', ?, 'running', ?)").run(id, id, number, number - 28, step)
  }

  it('is the one the brain names in the description, whatever ticket was last moved', () => {
    seedMission()
    openRun({ id: 'c-29', session: 'brain-2', parent: '', agent: 'jarvis:planner', description: 'Plan APP-29', at: '2026-10-24T10:59:00Z' })
    openRun({ id: 'c-31', session: 'brain-2', parent: '', agent: 'jarvis:planner', description: 'Plan APP-31', at: '2026-10-24T10:59:01Z' })
    const runs = runsOfMission('m2')
    expect(runs.find((r) => r.id === 'c-29')).toMatchObject({ ticket: 't-29', step: 'plan' })
    expect(runs.find((r) => r.id === 'c-31')).toMatchObject({ ticket: 't-31', step: 'plan' })
  })

  it('falls back on the ticket last moved to that step when no id is named', () => {
    seedMission()
    open(dbPath()).prepare("update ticket set updated_at = '2026-10-24T11:00:00Z' where id = 't-30'").run()
    openRun({ id: 'c-x', session: 'brain-2', parent: '', agent: 'jarvis:planner', description: 'Plan the next ticket', at: '2026-10-24T11:01:00Z' })
    expect(runsOfMission('m2').find((r) => r.id === 'c-x')).toMatchObject({ ticket: 't-30' })
  })
})

describe("a builder's commit ticks the task's 'Committed' box", () => {
  it('on the task the hand-back names, with the hash, said unverified when the mission has no folder to check it in', () => {
    const d = open(dbPath())
    d.prepare("insert or ignore into mission (id, project, number, session, created_at, updated_at) values ('m3', '/p', 3, 'brain-3', '', '')").run()
    const plan = ['### Task 1: Quantities', '', '- [x] 400 g : 4/4', '- [ ] Committed', '', '### Task 2: Kilos', '', '- [ ] 1 kg', '- [ ] Committed'].join('\n')
    d.prepare("insert or ignore into ticket (id, project, slug, type, title, phase, created_at, updated_at, number, mission, position, status, step, plan) values ('t-40', '/p', 'p', 'feature', 'x', 'ready', '', '', 40, 'm3', 1, 'running', 'code', ?)").run(plan)
    d.prepare("insert into run (id, session, mission, ticket, parent, step, agent, description, started_at) values ('lead-40', 'brain-3', 'm3', 't-40', '', 'code', 'implementer', 'Code APP-40', '2026-10-25T08:00:00Z')").run()
    openRun({ id: 'b-40-1', session: 'brain-3', parent: 'lead-40', agent: 'jarvis:builder', description: 'Build APP-40 Task 1', at: '2026-10-25T08:01:00Z' })
    closeRunTree('b-40-1', '2026-10-25T08:05:00Z', 'done', '- Task: 1\n- Status: DONE\n- Commit: b3e1b98 feat: quantities\n- Tests: 4/4')
    const after = (d.prepare("select plan from ticket where id = 't-40'").get() as { plan: string }).plan
    expect(after).toContain("- [x] Committed : b3e1b98 (said by the builder, not seen in the mission's folder)\n\n### Task 2")
    expect(after).toContain('- [ ] 1 kg\n- [ ] Committed')
  })

  it('does nothing for a builder that names no commit, or a blocked one', () => {
    const d = open(dbPath())
    openRun({ id: 'b-40-2', session: 'brain-3', parent: 'lead-40', agent: 'jarvis:builder', description: 'Build APP-40 Task 2', at: '2026-10-25T08:06:00Z' })
    closeRunTree('b-40-2', '2026-10-25T08:08:00Z', 'done', '- Task: 2\n- Status: BLOCKED\n- Commit: none\n- The cause does not hold')
    expect((d.prepare("select plan from ticket where id = 't-40'").get() as { plan: string }).plan).toContain('- [ ] 1 kg\n- [ ] Committed')
  })
})

