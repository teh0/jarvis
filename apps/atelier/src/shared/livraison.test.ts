import type { CiPR } from './pr'
import { describe, expect, it } from 'vitest'
import { pourquoiPasCochable, nomDeLivraison, CLE_LIVRAISON, idDeCle } from './livraison'

const t = (x: Partial<{ project: string; pr_etat: string; pr_ci: CiPR }> = {}) => ({
  project: '/basta',
  pr_etat: 'OPEN',
  pr_ci: 'green' as CiPR,
  ...x,
})

describe('pourquoiPasCochable', () => {
  it('laisse cocher une PR ouverte à la CI verte ou sans CI', () => {
    expect(pourquoiPasCochable(t(), { projetCoche: null, projetsQuiLivrent: [] })).toBe('')
    expect(pourquoiPasCochable(t({ pr_ci: '' }), { projetCoche: null, projetsQuiLivrent: [] })).toBe('')
  })
  it('dit pourquoi non : CI, autre projet, livraison en cours, déjà dans main', () => {
    const ctx = { projetCoche: null, projetsQuiLivrent: [] as string[] }
    expect(pourquoiPasCochable(t({ pr_ci: 'red' }), ctx)).toBe('La CI de cette PR échoue.')
    expect(pourquoiPasCochable(t({ pr_ci: 'running' }), ctx)).toBe('La CI de cette PR tourne encore.')
    expect(pourquoiPasCochable(t(), { projetCoche: '/autre', projetsQuiLivrent: [] })).toBe('Une livraison ne concerne qu’un projet.')
    expect(pourquoiPasCochable(t(), { projetCoche: null, projetsQuiLivrent: ['/basta'] })).toBe('Une livraison de ce projet est en cours.')
    expect(pourquoiPasCochable(t({ pr_etat: 'MERGED' }), ctx)).toBe('Déjà dans main : elle part avec la prochaine livraison.')
  })
})

describe('nomDeLivraison', () => {
  it('nomme une livraison par sa date', () => {
    expect(nomDeLivraison('2026-10-11T00:42:00.000Z')).toMatch(/^Livraison du 1[01] octobre$/)
  })
})

describe('la clé du terminal d’une livraison', () => {
  it('se fabrique et se relit', () => {
    expect(CLE_LIVRAISON(3)).toBe('livraison-3:livraison')
    expect(idDeCle('livraison-3:livraison')).toBe(3)
    expect(idDeCle('t1:workflow')).toBeNull()
  })
})
