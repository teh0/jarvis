import { describe, expect, it } from 'vitest'
import { diff, duree, identifiant, jetons, prefixeDe, tempsRelatif } from './format.js'

describe('le préfixe et l’identifiant court', () => {
  it('prend le début d’un nom court, les initiales d’un nom long', () => {
    expect(prefixeDe('basta')).toBe('BAS')
    expect(prefixeDe('les-ignobles-ia')).toBe('LII')
    expect(prefixeDe('mon appli')).toBe('MON')
    expect(prefixeDe('Été')).toBe('ETE')
    expect(prefixeDe('')).toBe('TCK')
  })
  it('donne BAS-12, et rien sans numéro', () => {
    expect(identifiant('basta', 12)).toBe('BAS-12')
    expect(identifiant('basta', null)).toBe('')
  })
})

describe('les temps et les durées', () => {
  const t0 = new Date('2026-10-10T12:00:00Z').getTime()
  it('écrit un temps relatif court', () => {
    expect(tempsRelatif(t0 - 20_000, t0)).toBe("à l'instant")
    expect(tempsRelatif(t0 - 4 * 60_000, t0)).toBe('4 min')
    expect(tempsRelatif(t0 - 2 * 3_600_000, t0)).toBe('2 h')
    expect(tempsRelatif(t0 - 3 * 86_400_000, t0)).toBe('3 j')
    expect(tempsRelatif(t0 - 40 * 86_400_000, t0)).toMatch(/août/)
  })
  it('écrit une durée comme une étape de CI', () => {
    expect(duree(53_000)).toBe('53 s')
    expect(duree(133_000)).toBe('2 min 13 s')
    expect(duree(120_000)).toBe('2 min')
    expect(duree(3_840_000)).toBe('1 h 04')
  })
  it('écrit jetons et diff', () => {
    expect(jetons(812)).toBe('812')
    expect(jetons(42_300)).toBe('42 k')
    expect(jetons(1_200_000)).toBe('1,2 M')
    expect(diff(81, 3)).toBe('+81 −3')
  })
})
