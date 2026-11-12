import { describe, expect, it } from 'vitest'
import { twinSuffixes } from './discussionTwins'

const at = (day: number, h: number, m = 0): string => new Date(2026, 10, day, h, m).toISOString()
const d = (session: string, title: string, created_at: string, project = '/p/basta') => ({ session, project, title, created_at })
const now = new Date(2026, 10, 12, 18)

describe('what tells apart discussions with the same title', () => {
  it('is nothing for a title of its own', () => {
    expect(twinSuffixes([d('a', 'Coupon en centimes', at(3, 10)), d('b', 'Design du projet', at(5, 10))], now).size).toBe(0)
  })

  it('is the day each began, its case and accents aside', () => {
    const s = twinSuffixes([d('a', 'Design du projet', at(3, 10)), d('b', 'design du projét', at(5, 10)), d('c', 'Autre', at(5, 11))], now)
    expect([s.get('a'), s.get('b'), s.has('c')]).toEqual(['3 nov.', '5 nov.', false])
  })

  it('is the time when two began the same day, with the day before today', () => {
    const s = twinSuffixes([d('a', 'Passage au dev', at(12, 9, 5)), d('b', 'Passage au dev', at(12, 14, 30)), d('c', 'Version', at(3, 9)), d('e', 'Version', at(3, 16))], now)
    expect([s.get('a'), s.get('b')]).toEqual(['09:05', '14:30'])
    expect([s.get('c'), s.get('e')]).toEqual(['3 nov. 09:00', '3 nov. 16:00'])
  })

  it("is nothing between two projects' discussions", () => {
    expect(twinSuffixes([d('a', 'Design', at(3, 10)), d('b', 'Design', at(5, 10), '/p/other')], now).size).toBe(0)
  })
})
