import { describe, expect, it } from 'vitest'
import { byPeriod, matchesFilter, periodOf } from './lists'

const now = new Date(2026, 10, 12, 18)
const at = (day: number, h = 10): string => new Date(2026, 10, day, h).toISOString()

describe('when a conversation last moved', () => {
  it('counts in local days: today, yesterday, the week, then older', () => {
    expect([at(12, 0), at(11, 23), at(11, 0), at(6, 0), at(5, 23), at(1)].map((d) => periodOf(d, now))).toEqual(['today', 'yesterday', 'yesterday', 'week', 'older', 'older'])
  })

  it('takes an unreadable date as older', () => {
    expect(periodOf('', now)).toBe('older')
  })

  it('cuts a list into its periods, in their order, each in the list’s order, the empty ones left out', () => {
    const list = [{ id: 'a', at: at(12) }, { id: 'b', at: at(3) }, { id: 'c', at: at(12, 8) }, { id: 'd', at: at(9) }]
    expect(byPeriod(list, (x) => x.at, now).map((g) => [g.period, g.items.map((x) => x.id)])).toEqual([
      ['today', ['a', 'c']],
      ['week', ['d']],
      ['older', ['b']],
    ])
  })
})

describe('a list’s filter', () => {
  it('finds what is typed in any of the texts, its case and accents aside', () => {
    expect(matchesFilter('refonte', 'Design', 'On garde la REFONTE complète')).toBe(true)
    expect(matchesFilter('ecran', 'Les écrans de détail')).toBe(true)
    expect(matchesFilter('coupon', 'Design', undefined)).toBe(false)
  })

  it('keeps everything while empty', () => {
    expect(matchesFilter('  ', 'Design')).toBe(true)
  })
})
