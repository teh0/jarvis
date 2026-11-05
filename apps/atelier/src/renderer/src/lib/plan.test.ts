import { describe, expect, it } from 'vitest'
import { dialName, gaugesOf, planVerdict, planZone, type PlanWindow } from './plan'

const w = (kind: string, percent: number, label = kind, resetsAt: string | null = null): PlanWindow => ({ kind, label, percent, resetsAt, severity: '' })
const session = (p: number): PlanWindow => w('session', p)
const week = (p: number): PlanWindow => w('weekly_all', p)
const fable = (p: number, resetsAt: string | null = null): PlanWindow => w('weekly_scoped', p, 'Fable', resetsAt)

describe('planZone: the tone of a window, from what it used', () => {
  it('stays calm up to 80 %, warns up to 95 %, then turns red', () => {
    expect(planZone(2)).toBe('calm')
    expect(planZone(80)).toBe('calm')
    expect(planZone(87)).toBe('warning')
    expect(planZone(95)).toBe('warning')
    expect(planZone(96)).toBe('danger')
  })
})

describe('gaugesOf: the gauge that leads and the small ones', () => {
  it('leads with the whole week, then the session and a model’s week', () => {
    const { main, others } = gaugesOf([fable(96), week(87), session(2)])
    expect(main?.kind).toBe('weekly_all')
    expect(others.map((x) => x.kind)).toEqual(['session', 'weekly_scoped'])
  })

  it('leads with the fullest when there is no week', () => {
    expect(gaugesOf([session(2), fable(40)]).main?.label).toBe('Fable')
  })

  it('has no gauge without a window', () => {
    expect(gaugesOf([])).toEqual({ main: null, others: [] })
  })
})

describe('dialName: how a dial is labelled', () => {
  it('names the session and the week, and a model’s week with its name', () => {
    expect(dialName(session(1))).toBe('Session')
    expect(dialName(week(1))).toBe('Semaine')
    expect(dialName(fable(1))).toBe('Fable · semaine')
  })
})

describe('planVerdict: one line, in my voice, about what is left', () => {
  it('says where the margin is and what is nearly full', () => {
    expect(planVerdict([session(2), week(87), fable(96)])).toBe("J'ai de la marge pour la session, mais la semaine Fable est presque pleine.")
  })

  it('says a window fills up when it only warns', () => {
    expect(planVerdict([session(10), week(87)])).toBe("J'ai de la marge pour la session, mais la semaine se remplit : 87 %.")
  })

  it('says all is calm, naming the fullest', () => {
    expect(planVerdict([session(12), week(40)])).toBe("J'ai de la marge partout : la semaine, la plus chargée, n'est qu'à 40 %.")
  })

  it('says when nothing is calm any more', () => {
    expect(planVerdict([session(90), week(97)])).toBe('Je suis presque au bout : la semaine est à 97 %.')
    expect(planVerdict([session(85), week(88)])).toBe('Tout se remplit : la semaine est à 88 %.')
  })

  it('says a full window and when it comes back', () => {
    // 20 s past the 90 minutes, never exactly half a minute: 90.5 would round up when both clocks read the same millisecond.
    const soon = new Date(Date.now() + 90 * 60_000 + 20_000).toISOString()
    expect(planVerdict([session(5), fable(100, soon)])).toBe('La semaine Fable est pleine : je repars dans 1 h 30.')
  })

  it('says nothing without a window', () => {
    expect(planVerdict([])).toBe('')
  })
})
