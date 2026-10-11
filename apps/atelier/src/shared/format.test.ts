import { describe, expect, it } from 'vitest'
import { diff, formatDuration, shortId, formatTokens, prefixOf, relativeTime } from './format.js'

describe('le préfixe et l’identifiant court', () => {
  it('prend le début d’un nom court, les initiales d’un nom long', () => {
    expect(prefixOf('basta')).toBe('BAS')
    expect(prefixOf('les-ignobles-ia')).toBe('LII')
    expect(prefixOf('mon appli')).toBe('MON')
    expect(prefixOf('Été')).toBe('ETE')
    expect(prefixOf('')).toBe('TCK')
  })
  it('donne BAS-12, et rien sans numéro', () => {
    expect(shortId('basta', 12)).toBe('BAS-12')
    expect(shortId('basta', null)).toBe('')
  })
})

describe('les temps et les durées', () => {
  const t0 = new Date('2026-10-10T12:00:00Z').getTime()
  it('écrit un temps relatif court', () => {
    expect(relativeTime(t0 - 20_000, t0)).toBe("à l'instant")
    expect(relativeTime(t0 - 4 * 60_000, t0)).toBe('4 min')
    expect(relativeTime(t0 - 2 * 3_600_000, t0)).toBe('2 h')
    expect(relativeTime(t0 - 3 * 86_400_000, t0)).toBe('3 j')
    expect(relativeTime(t0 - 40 * 86_400_000, t0)).toMatch(/août/)
  })
  it('écrit une durée comme une étape de CI', () => {
    expect(formatDuration(53_000)).toBe('53 s')
    expect(formatDuration(133_000)).toBe('2 min 13 s')
    expect(formatDuration(120_000)).toBe('2 min')
    expect(formatDuration(3_840_000)).toBe('1 h 04')
  })
  it('écrit jetons et diff', () => {
    expect(formatTokens(812)).toBe('812')
    expect(formatTokens(42_300)).toBe('42 k')
    expect(formatTokens(1_200_000)).toBe('1,2 M')
    expect(diff(81, 3)).toBe('+81 −3')
  })
})
