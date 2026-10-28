import { describe, expect, it } from 'vitest'
import { clip, diff, formatDuration, shortId, formatTokens, prefixOf, relativeTime, shortDate } from './format.js'

describe('prefix and short id', () => {
  it('takes the start of a short name, the initials of a long one', () => {
    expect(prefixOf('basta')).toBe('BAS')
    expect(prefixOf('acme-web-app')).toBe('AWA')
    expect(prefixOf('mon appli')).toBe('MON')
    expect(prefixOf('Été')).toBe('ETE')
    expect(prefixOf('')).toBe('TCK')
  })
  it('gives BAS-12, and nothing without a number', () => {
    expect(shortId('basta', 12)).toBe('BAS-12')
    expect(shortId('basta', null)).toBe('')
  })
})

describe('times and durations', () => {
  const t0 = new Date('2026-10-10T12:00:00Z').getTime()
  it('writes a short relative time', () => {
    expect(relativeTime(t0 - 20_000, t0)).toBe("à l'instant")
    expect(relativeTime(t0 - 4 * 60_000, t0)).toBe('4 min')
    expect(relativeTime(t0 - 2 * 3_600_000, t0)).toBe('2 h')
    expect(relativeTime(t0 - 3 * 86_400_000, t0)).toBe('3 j')
    expect(relativeTime(t0 - 40 * 86_400_000, t0)).toMatch(/août/)
  })
  it('writes a duration like a CI step', () => {
    expect(formatDuration(53_000)).toBe('53 s')
    expect(formatDuration(133_000)).toBe('2 min 13 s')
    expect(formatDuration(120_000)).toBe('2 min')
    expect(formatDuration(3_840_000)).toBe('1 h 04')
  })
  it('writes tokens and diff', () => {
    expect(formatTokens(812)).toBe('812')
    expect(formatTokens(42_300)).toBe('42 k')
    expect(formatTokens(1_200_000)).toBe('1,2 M')
    expect(diff(81, 3)).toBe('+81 −3')
  })
})

describe('shortDate', () => {
  it('writes the day and the short month, nothing for an unreadable date', () => {
    expect(shortDate('2026-10-21T12:00:00Z')).toBe('21 oct.')
    expect(shortDate('nope')).toBe('')
  })
})

describe('clip', () => {
  it('keeps a short text whole and cuts a long one with an ellipsis, no space before it', () => {
    expect(clip('essai', 48)).toBe('essai')
    expect(clip('une très longue discussion', 9)).toBe('une très…')
    expect(clip('abc', 3)).toBe('abc')
  })
})
