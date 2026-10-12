import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { putTicket } from './db.js'
import { releaseRole, createRelease, finishRelease, release, runningReleases, shippedTickets, ticketsOfRelease } from './release.js'

// The method is read from the plugin, which only Electron can locate.
vi.mock('./plugin.js', () => ({ method: () => ['', '═══ TA MÉTHODE ═══', '', 'Livrer'] }))

beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-livraison-')), 'atelier.db')
  const base = { slug: 's', type: 'bug' as const, title: 't', phase: 'ready' as const }
  putTicket({ ...base, id: 'a1', project: '/basta' })
  putTicket({ ...base, id: 'a2', project: '/basta' })
  putTicket({ ...base, id: 'b1', project: '/autre' })
})

describe('a release', () => {
  it('is created for a project and its tickets, one at a time per project', () => {
    const r = createRelease('/basta', ['a1', 'a2'])
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(release(r.id)).toMatchObject({ project: '/basta', state: 'running' })
    expect(ticketsOfRelease(r.id).sort()).toEqual(['a1', 'a2'])
    expect(createRelease('/basta', ['a1'])).toEqual({ ok: false, reason: 'Une livraison de ce projet est déjà en cours.' })
    expect(createRelease('/autre', ['b1']).ok).toBe(true)
    expect(runningReleases().map((l) => l.project).sort()).toEqual(['/autre', '/basta'])
  })

  it('refuses an empty release or one that mixes two projects', () => {
    expect(createRelease('/x', [])).toEqual({ ok: false, reason: 'Coche au moins un ticket.' })
    expect(createRelease('/y', ['a1'])).toEqual({ ok: false, reason: 'Une livraison ne concerne qu’un projet.' })
  })

  it('done, its tickets are shipped; failed, they stay to ship', () => {
    const [b] = runningReleases().filter((l) => l.project === '/basta')
    finishRelease(b.id, 'done', '')
    expect(release(b.id)).toMatchObject({ state: 'done' })
    expect(shippedTickets().sort()).toEqual(['a1', 'a2'])
    const [a] = runningReleases()
    finishRelease(a.id, 'failed', 'build en échec')
    expect(release(a.id)).toMatchObject({ state: 'failed', reason: 'build en échec' })
    expect(shippedTickets()).not.toContain('b1')
    // a finished release cannot be finished again
    finishRelease(b.id, 'failed', 'x')
    expect(release(b.id)?.state).toBe('done')
  })
})

describe('the release role', () => {
  it('carries the atelier rule, the project guardrails and points to the skill', () => {
    const c = releaseRole({ guardrails: 'Aucun paiement réel.', release_process: 'Tag app-v<version>, Codemagic.', launch: 'flutter run' })
    expect(c).toMatch(/ceux qui l'utilisent déjà/)
    expect(c).toContain('Aucun paiement réel.')
    expect(c).toContain('Livraison :\nTag app-v<version>, Codemagic.')
    expect(c).not.toContain('flutter run')
    expect(c).toContain('release_finish')
    // The method is the release skill's, loaded by the session.
    expect(c).toContain('skill jarvis:release')
  })

  it('with a foundation, sends to .jarvis/ and never to the old sheet', () => {
    const c = releaseRole({ guardrails: 'Aucun paiement réel.', release_process: 'Tag app-v<version>.' }, true)
    expect(c).toContain('.jarvis/release.md')
    expect(c).toContain('.jarvis/guardrails.md')
    expect(c).not.toContain('Aucun paiement réel.')
    expect(c).not.toContain('project_sheet')
    expect(c).toContain('skill jarvis:release')
  })
})
