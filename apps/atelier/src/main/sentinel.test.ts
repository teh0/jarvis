import { describe, expect, it } from 'vitest'
import type { RunRow } from '../shared/entities.js'
import { CONTEXT_SHARES, SILENT_AGAIN_MS, SILENT_MS, sentinelTick, type SentinelDeps } from './sentinel.js'

const T0 = Date.parse('2026-10-25T09:00:00Z')
const run = (p: Partial<RunRow> & { id: string }): RunRow => ({
  session: 's1', mission: 'm1', ticket: 't1', parent: '', step: 'code', agent: 'implementer', description: p.id,
  started_at: new Date(T0).toISOString(), ended_at: null, outcome: '', summary: '', ...p,
})

const deps = (over: Partial<SentinelDeps>, told: string[] = []): SentinelDeps => ({
  missions: () => [{ id: 'm1', session: 's1' }],
  runs: () => [],
  lastSeen: () => null,
  context: () => null,
  tell: (_s, text) => {
    told.push(text)
    return true
  },
  now: () => T0 + 60_000,
  ...over,
})

describe('the sentinel', () => {
  it('tells the brain of an agent that ended while the one it sent was still at work', () => {
    const told: string[] = []
    const end = '2026-10-25T09:10:00Z'
    const runs = [
      run({ id: 'lead', description: 'Code APP-30', ended_at: end, outcome: 'done' }),
      run({ id: 'kid', description: 'Build APP-30 task 2', agent: 'builder', parent: 'lead', ended_at: end, outcome: 'stopped' }),
      run({ id: 'kid-done', description: 'Build APP-30 task 1', agent: 'builder', parent: 'lead', ended_at: '2026-10-25T09:05:00Z', outcome: 'done' }),
    ]
    const memory = new Map<string, number>()
    const notices = sentinelTick(deps({ runs: () => runs }, told), memory)
    expect(notices.map((n) => n.kind)).toEqual(['orphan'])
    expect(told[0]).toContain('« Code APP-30 » (implementer) ended while « Build APP-30 task 2 » (builder)')
    expect(told[0]).not.toContain('task 1')
    // Told once.
    expect(sentinelTick(deps({ runs: () => runs }, told), memory)).toEqual([])
  })

  it('says nothing of an agent stopped by its brain, whose agents stopped with it', () => {
    const end = '2026-10-25T09:10:00Z'
    const runs = [run({ id: 'p', ended_at: end, outcome: 'stopped' }), run({ id: 'k', parent: 'p', ended_at: end, outcome: 'stopped' })]
    expect(sentinelTick(deps({ runs: () => runs }), new Map())).toEqual([])
  })

  it('tells of an agent silent for a quarter of an hour, then once more at three quarters', () => {
    const told: string[] = []
    const runs = [run({ id: 'rel', description: 'Livraison APP-32', agent: 'release' })]
    const memory = new Map<string, number>()
    const at = (ms: number) => deps({ runs: () => runs, lastSeen: () => T0, now: () => T0 + ms }, told)
    expect(sentinelTick(at(SILENT_MS - 1000), memory)).toEqual([])
    expect(sentinelTick(at(SILENT_MS), memory).map((n) => n.kind)).toEqual(['silent'])
    expect(told[0]).toContain('« Livraison APP-32 » (release) has written nothing for 15 minutes')
    expect(sentinelTick(at(SILENT_MS + 60_000), memory)).toEqual([])
    expect(sentinelTick(at(SILENT_AGAIN_MS), memory).map((n) => n.kind)).toEqual(['silent'])
    expect(told[1]).toContain('still written nothing for 45 minutes')
    expect(sentinelTick(at(SILENT_AGAIN_MS + 3_600_000), memory)).toEqual([])
  })

  it('counts from the start when the agent has no transcript yet', () => {
    const runs = [run({ id: 'r' })]
    expect(sentinelTick(deps({ runs: () => runs, lastSeen: () => null, now: () => T0 + SILENT_MS }), new Map()).length).toBe(1)
  })

  it("tells the brain its context is past 70 %, then past 85 %", () => {
    const told: string[] = []
    const memory = new Map<string, number>()
    const at = (used: number) => deps({ context: () => ({ used, window: 1_000_000 }) }, told)
    expect(sentinelTick(at(600_000), memory)).toEqual([])
    expect(sentinelTick(at(CONTEXT_SHARES[0] * 1_000_000), memory).map((n) => n.kind)).toEqual(['context'])
    expect(told[0]).toContain('70 %')
    expect(told[0]).toContain('mission_write')
    expect(sentinelTick(at(800_000), memory)).toEqual([])
    expect(sentinelTick(at(900_000), memory).length).toBe(1)
    expect(sentinelTick(at(950_000), memory)).toEqual([])
  })

  it('keeps a notice nobody took for the next pass', () => {
    const memory = new Map<string, number>()
    const runs = [run({ id: 'r' })]
    let open = false
    const d = deps({ runs: () => runs, lastSeen: () => T0, now: () => T0 + SILENT_MS, tell: () => open })
    expect(sentinelTick(d, memory)).toEqual([])
    open = true
    expect(sentinelTick(d, memory).length).toBe(1)
  })
})
