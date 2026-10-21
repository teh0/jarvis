import { describe, expect, it } from 'vitest'
import { windowsOf } from './planUsage'

describe('windowsOf', () => {
  it('reads the endpoint rows as the footer draws them', () => {
    expect(
      windowsOf({
        limits: [
          { kind: 'session', percent: 23, resets_at: '2026-10-20T15:00:00Z', severity: 'normal' },
          { kind: 'weekly_scoped', percent: 11, resets_at: 1792000000, scope: { model: { display_name: 'Fable' } } },
        ],
      }),
    ).toEqual([
      { kind: 'session', label: 'session', percent: 23, resetsAt: '2026-10-20T15:00:00.000Z', severity: 'normal' },
      { kind: 'weekly_scoped', label: 'Fable', percent: 11, resetsAt: new Date(1792000000 * 1000).toISOString(), severity: 'normal' },
    ])
  })

  it('falls back to the per-window fields, and grades a missing severity', () => {
    expect(windowsOf({ five_hour: { utilization: 92.4, resets_at: null }, seven_day: { utilization: 39 } })).toEqual([
      { kind: 'session', label: 'session', percent: 92, resetsAt: null, severity: 'critical' },
      { kind: 'weekly_all', label: 'weekly_all', percent: 39, resetsAt: null, severity: 'normal' },
    ])
  })

  it('gives nothing for an answer it cannot read', () => {
    expect(windowsOf(null)).toEqual([])
    expect(windowsOf({ limits: [{ kind: 'session' }] })).toEqual([])
  })
})
