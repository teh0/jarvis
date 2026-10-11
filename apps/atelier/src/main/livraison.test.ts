import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { putTicket } from './db.js'
import { consigneLivraison, creerLivraison, finirLivraison, livraison, livraisonsEnCours, ticketsLivres, ticketsDeLaLivraison } from './livraison.js'

// La méthode se lit dans le plugin, que seul Electron sait trouver.
vi.mock('./plugin.js', () => ({ methode: () => ['', '═══ TA MÉTHODE ═══', '', 'Livrer'] }))

beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-livraison-')), 'atelier.db')
  const base = { slug: 's', type: 'bug' as const, title: 't', phase: 'ready' as const }
  putTicket({ ...base, id: 'a1', project: '/basta' })
  putTicket({ ...base, id: 'a2', project: '/basta' })
  putTicket({ ...base, id: 'b1', project: '/autre' })
})

describe('une livraison', () => {
  it('se crée pour un projet et ses tickets, une à la fois par projet', () => {
    const r = creerLivraison('/basta', ['a1', 'a2'])
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(livraison(r.id)).toMatchObject({ project: '/basta', state: 'running' })
    expect(ticketsDeLaLivraison(r.id).sort()).toEqual(['a1', 'a2'])
    expect(creerLivraison('/basta', ['a1'])).toEqual({ ok: false, raison: 'Une livraison de ce projet est déjà en cours.' })
    expect(creerLivraison('/autre', ['b1']).ok).toBe(true)
    expect(livraisonsEnCours().map((l) => l.project).sort()).toEqual(['/autre', '/basta'])
  })

  it('refuse une livraison vide ou qui mêle deux projets', () => {
    expect(creerLivraison('/x', [])).toEqual({ ok: false, raison: 'Coche au moins un ticket.' })
    expect(creerLivraison('/y', ['a1'])).toEqual({ ok: false, raison: 'Une livraison ne concerne qu’un projet.' })
  })

  it('finie, ses tickets sont livrés ; échouée, ils restent à livrer', () => {
    const [b] = livraisonsEnCours().filter((l) => l.project === '/basta')
    finirLivraison(b.id, 'done', '')
    expect(livraison(b.id)).toMatchObject({ state: 'done' })
    expect(ticketsLivres().sort()).toEqual(['a1', 'a2'])
    const [a] = livraisonsEnCours()
    finirLivraison(a.id, 'failed', 'build en échec')
    expect(livraison(a.id)).toMatchObject({ state: 'failed', reason: 'build en échec' })
    expect(ticketsLivres()).not.toContain('b1')
    // une livraison finie ne se refinit pas
    finirLivraison(b.id, 'failed', 'x')
    expect(livraison(b.id)?.state).toBe('done')
  })
})

describe('la consigne de la livraison', () => {
  it('porte la règle de l’atelier, les garde-fous du projet et la méthode', () => {
    const c = consigneLivraison('Aucun paiement réel.')
    expect(c).toMatch(/ceux qui l'utilisent déjà/)
    expect(c).toContain('Aucun paiement réel.')
    expect(c).toContain('livraison_finir')
    expect(c.indexOf('TA MÉTHODE')).toBeGreaterThan(c.indexOf('GARDE-FOUS'))
  })
})
