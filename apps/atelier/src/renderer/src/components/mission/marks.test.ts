import { describe, expect, it } from 'vitest'
import type { MissionView, RunRow, TicketRow } from '../../../../shared/entities'
import { foldSteps, missionMarks } from './marks'

const ticket = (over: Partial<TicketRow>): TicketRow => ({ id: 't1', project: '/p', slug: '', type: 'feature', title: 'Le total', phase: 'ready', prs: [], branch: '', worktree: '', body: '', request: '', session: '', number: 5, created_at: '2026-10-24T00:00:00Z', updated_at: '2026-10-24T00:00:00Z', ...over }) as TicketRow
const run = (over: Partial<RunRow>): RunRow => ({ id: 'r', session: 's', mission: 'm', ticket: 't1', parent: '', step: 'code', agent: 'jarvis:builder', description: '', started_at: '2026-10-24T00:01:00Z', ended_at: null, outcome: '', summary: '', ...over })
const mission = (over: Partial<MissionView>): MissionView => ({ id: 'm', project: '/p', number: 3, session: 's', title: '', status: 'running', goal: '', decisions: '', learned: '', created_at: '2026-10-23T00:00:00Z', updated_at: '', go_at: null, done_at: null, tickets: [], runs: [], ...over }) as MissionView

describe('missionMarks', () => {
  it('tells a ticket written, each step once, then where it stands, in time order', () => {
    const marks = missionMarks(
      mission({
        go_at: '2026-10-24T00:00:30Z',
        tickets: [ticket({ status: 'waiting', wait_kind: 'test', updated_at: '2026-10-24T00:09:00Z' })],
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

  it('marks a ticket ready, and a wait only when it asks the user (a release with no gate open does not)', () => {
    const kinds = (over: Partial<MissionView>): string[] => missionMarks(mission(over)).map((x) => x.kind)
    expect(kinds({ tickets: [ticket({ status: 'ready' })] })).toEqual(['created', 'ready'])
    expect(kinds({ tickets: [ticket({ status: 'waiting', wait_kind: 'release' })] })).toEqual(['created'])
    expect(kinds({ tickets: [ticket({ status: 'waiting', wait_kind: 'release' })], gates: 1 })).toEqual(['created', 'waiting'])
  })

  it('says nothing of a ticket still to come but its creation', () => {
    expect(missionMarks(mission({ tickets: [ticket({ status: 'upcoming' })] })).map((x) => x.kind)).toEqual(['created'])
  })

  it('folds a ticket\'s steps that follow each other within half an hour, not another ticket\'s nor a later one', () => {
    const t1 = ticket({ status: 'running' })
    const t2 = ticket({ id: 't2', number: 6, status: 'running' })
    const marks = missionMarks(
      mission({
        tickets: [t1, t2],
        runs: [
          run({ id: 'a', step: 'plan', started_at: '2026-10-24T00:11:00Z' }),
          run({ id: 'b', step: 'code', started_at: '2026-10-24T00:13:00Z' }),
          run({ id: 'c', step: 'review', started_at: '2026-10-24T00:14:00Z' }),
          run({ id: 'd', ticket: 't2', step: 'plan', started_at: '2026-10-24T00:15:00Z' }),
          run({ id: 'e', step: 'demo', started_at: '2026-10-24T02:00:00Z' }),
        ],
      }),
    ).filter((x) => x.kind !== 'created')
    expect(foldSteps(marks).map((g) => g.map((x) => (x.kind === 'step' ? x.step : x.kind)).join('+'))).toEqual(['plan+code+review', 'plan', 'demo'])
  })
})
