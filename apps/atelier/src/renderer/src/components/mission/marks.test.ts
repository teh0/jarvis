import { describe, expect, it } from 'vitest'
import type { MissionView, RunRow, TicketRow } from '../../../../shared/entities'
import { missionMarks } from './marks'

const ticket = (over: Partial<TicketRow>): TicketRow => ({ id: 't1', project: '/p', slug: '', type: 'feature', title: 'Le total', phase: 'ready', prs: [], branch: '', worktree: '', body: '', request: '', session: '', number: 5, created_at: '2026-10-24T00:00:00Z', updated_at: '2026-10-24T00:00:00Z', ...over }) as TicketRow
const run = (over: Partial<RunRow>): RunRow => ({ id: 'r', session: 's', mission: 'm', ticket: 't1', parent: '', step: 'code', agent: 'jarvis:builder', description: '', started_at: '2026-10-24T00:01:00Z', ended_at: null, outcome: '', summary: '', ...over })
const mission = (over: Partial<MissionView>): MissionView => ({ id: 'm', project: '/p', number: 3, session: 's', title: '', status: 'running', goal: '', decisions: '', learned: '', created_at: '2026-10-23T00:00:00Z', updated_at: '', go_at: null, done_at: null, tickets: [], runs: [], ...over }) as MissionView

describe('missionMarks', () => {
  it('tells a ticket written, each step once, then where it stands, in time order', () => {
    const marks = missionMarks(
      mission({
        go_at: '2026-10-24T00:00:30Z',
        tickets: [ticket({ status: 'waiting', updated_at: '2026-10-24T00:09:00Z' })],
        runs: [
          run({ id: 'a', step: 'plan', started_at: '2026-10-24T00:01:00Z' }),
          run({ id: 'b', step: 'code', started_at: '2026-10-24T00:02:00Z' }),
          run({ id: 'c', step: 'code', started_at: '2026-10-24T00:03:00Z' }),
          run({ id: 'd', step: 'code', parent: 'b', started_at: '2026-10-24T00:02:30Z' }),
        ],
      }),
    )
    expect(marks.map((x) => (x.kind === 'step' ? `step:${x.step}` : x.kind))).toEqual(['created', 'go', 'step:plan', 'step:code', 'waiting'])
  })

  it('says nothing of a ticket still to come but its creation', () => {
    expect(missionMarks(mission({ tickets: [ticket({ status: 'upcoming' })] })).map((x) => x.kind)).toEqual(['created'])
  })
})
