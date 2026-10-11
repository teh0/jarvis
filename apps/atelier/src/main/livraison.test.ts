import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { putTicket } from './db.js'
import { releaseRole, createRelease, finishRelease, release, runningReleases, shippedTickets, ticketsOfRelease } from './livraison.js'

// La méthode se lit dans le plugin, que seul Electron sait trouver.
vi.mock('./plugin.js', () => ({ method: () => ['', '═══ TA MÉTHODE ═══', '', 'Livrer'] }))

beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-livraison-')), 'atelier.db')
  const base = { slug: 's', type: 'bug' as const, title: 't', phase: 'ready' as const }
  putTicket({ ...base, id: 'a1', project: '/basta' })
  putTicket({ ...base, id: 'a2', project: '/basta' })
  putTicket({ ...base, id: 'b1', project: '/autre' })
})

describe('une livraison', () => {
  it('se crée pour un projet et ses tickets, une à la fois par projet', () => {
    const r = createRelease('/basta', ['a1', 'a2'])
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(release(r.id)).toMatchObject({ project: '/basta', state: 'running' })
    expect(ticketsOfRelease(r.id).sort()).toEqual(['a1', 'a2'])
    expect(createRelease('/basta', ['a1'])).toEqual({ ok: false, reason: 'Une livraison de ce projet est déjà en cours.' })
    expect(createRelease('/autre', ['b1']).ok).toBe(true)
    expect(runningReleases().map((l) => l.project).sort()).toEqual(['/autre', '/basta'])
  })

  it('refuse une livraison vide ou qui mêle deux projets', () => {
    expect(createRelease('/x', [])).toEqual({ ok: false, reason: 'Coche au moins un ticket.' })
    expect(createRelease('/y', ['a1'])).toEqual({ ok: false, reason: 'Une livraison ne concerne qu’un projet.' })
  })

  it('finie, ses tickets sont livrés ; échouée, ils restent à livrer', () => {
    const [b] = runningReleases().filter((l) => l.project === '/basta')
    finishRelease(b.id, 'done', '')
    expect(release(b.id)).toMatchObject({ state: 'done' })
    expect(shippedTickets().sort()).toEqual(['a1', 'a2'])
    const [a] = runningReleases()
    finishRelease(a.id, 'failed', 'build en échec')
    expect(release(a.id)).toMatchObject({ state: 'failed', reason: 'build en échec' })
    expect(shippedTickets()).not.toContain('b1')
    // une livraison finie ne se refinit pas
    finishRelease(b.id, 'failed', 'x')
    expect(release(b.id)?.state).toBe('done')
  })
})

describe('la consigne de la livraison', () => {
  it('porte la règle de l’atelier, les garde-fous du projet et la méthode', () => {
    const c = releaseRole('Aucun paiement réel.')
    expect(c).toMatch(/ceux qui l'utilisent déjà/)
    expect(c).toContain('Aucun paiement réel.')
    expect(c).toContain('livraison_finir')
    expect(c.indexOf('TA MÉTHODE')).toBeGreaterThan(c.indexOf('GARDE-FOUS'))
  })
})
