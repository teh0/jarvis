import { describe, expect, it } from 'vitest'
import { busyIn, byPeriod, favoriteChannels, matchesFilter, periodOf, type Talk } from './lists'
import type { HomeData } from '../../../../shared/home'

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

describe('what keeps a tab at a launch', () => {
  const talks = [{ session: 'w', state: 'working' }, { session: 'q', state: 'asks' }, { session: 'r', state: '' }] as unknown as Talk[]
  const home = { waiting: [{ session: 'm1' }], missions: [{ session: 'm2', state: '', status: 'running' }, { session: 'm3', state: '', status: 'paused' }] } as unknown as HomeData

  it('is a session that waits on you or works', () => {
    expect(['w', 'q', 'r', 'm1', 'm2', 'm3'].map((s) => busyIn(home, talks, s))).toEqual([true, true, false, true, true, false])
  })
})

describe('the sidebar’s favorites', () => {
  const talks = [{ session: 'd1', project: '/p', projectName: 'P', title: 'Discussion', twin: '', state: 'asks', updated_at: at(12) }] as unknown as Talk[]
  const home = { waiting: [], missions: [{ id: 'm1', project: '/p', projectName: 'P', session: 's1', title: 'Mission finie', status: 'done', state: '' }] } as unknown as HomeData

  it('lists the conversations marked, in the order they were, a done mission among them', () => {
    expect(favoriteChannels(home, talks, ['d1', 's1']).map((c) => [c.kind, c.title, c.waiting])).toEqual([
      ['discussion', 'Discussion', 1],
      ['mission', 'Mission finie', 0],
    ])
  })

  it('leaves out one no longer listed', () => {
    expect(favoriteChannels(home, talks, ['gone', 's1']).map((c) => c.session)).toEqual(['s1'])
  })
})
