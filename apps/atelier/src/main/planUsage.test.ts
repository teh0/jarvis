import { describe, expect, it } from 'vitest'
import { loginState, planNameOf, windowsOf } from './planUsage'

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

describe('loginState', () => {
  const now = Date.parse('2026-10-25T10:00:00Z')
  it('says what there is to read before asking the endpoint: no login, an expired one, a good one', () => {
    expect(loginState(null, now)).toBe('noAccount')
    expect(loginState({ expiresAt: now - 1 }, now)).toBe('expired')
    expect(loginState({ expiresAt: now + 60_000 }, now)).toBe('ok')
    expect(loginState({ expiresAt: null }, now)).toBe('ok')
  })
})

describe('planNameOf', () => {
  it("keeps the plan's family, whatever the login calls it", () => {
    expect(planNameOf('max')).toBe('max')
    expect(planNameOf('Max_5x')).toBe('max')
    expect(planNameOf('pro')).toBe('pro')
    expect(planNameOf('team')).toBe('team')
    expect(planNameOf('enterprise')).toBe('enterprise')
    expect(planNameOf('')).toBe('')
    expect(planNameOf(undefined)).toBe('')
    expect(planNameOf('maximal')).toBe('')
  })
})
