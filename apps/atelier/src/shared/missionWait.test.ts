import { describe, expect, it } from 'vitest'
import { withAsks } from './missionWait'
import type { MissionView, RunRow, TicketRow } from './entities'
import type { TrailEvent } from './trail'

const ticket = (id: string, status = 'running'): TicketRow => ({ id, status, wait_kind: '', wait_text: '' }) as unknown as TicketRow
const run = (id: string, ticket: string, parent = '', ended_at: string | null = null): RunRow => ({ id, ticket, parent, ended_at }) as unknown as RunRow
const mission = (runs: RunRow[]): MissionView => ({ session: 's', tickets: [ticket('t1'), ticket('t2')], runs }) as unknown as MissionView
const ask = (id: string, call: string, state: 'running' | 'done', description = 'Quelle unité ?'): TrailEvent => ({ at: 0, kind: 'ask', file: '', agent: 'a', call, session: 's', id, description, state })

describe('withAsks', () => {
  it("moves the ticket whose agent asks to « T'attend », with the question", () => {
    const m = withAsks(mission([run('r1', 't1')]), [ask('q1', 'r1', 'running')])
    expect(m.tickets[0]).toMatchObject({ status: 'waiting', wait_kind: 'question', wait_text: 'Quelle unité ?' })
    expect(m.tickets[1].status).toBe('running')
  })

  it('lets it go back once answered', () => {
    const m = withAsks(mission([run('r1', 't1')]), [ask('q1', 'r1', 'running'), ask('q1', 'r1', 'done')])
    expect(m.tickets[0].status).toBe('running')
  })

  it("gives a nested agent's question to its parent's ticket, and the brain's own to none", () => {
    const m = withAsks(mission([run('r1', 't2'), run('r2', '', 'r1')]), [ask('q1', 'r2', 'running'), ask('q2', '', 'running')])
    expect(m.tickets.map((x) => x.status)).toEqual(['running', 'waiting'])
  })
})
