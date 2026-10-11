import type { PrCi } from './pr'
import { describe, expect, it } from 'vitest'
import { whyNotCheckable, releaseName, RELEASE_TERMINAL_KEY, releaseIdFromKey } from './livraison'

const t = (x: Partial<{ project: string; pr_state: string; pr_ci: PrCi }> = {}) => ({
  project: '/basta',
  pr_state: 'OPEN',
  pr_ci: 'green' as PrCi,
  ...x,
})

describe('whyNotCheckable', () => {
  it('lets an open PR with green CI or no CI be checked', () => {
    expect(whyNotCheckable(t(), { checkedProject: null, releasingProjects: [] })).toBe('')
    expect(whyNotCheckable(t({ pr_ci: '' }), { checkedProject: null, releasingProjects: [] })).toBe('')
  })
  it('says why not: CI, other project, release running, already in main', () => {
    const ctx = { checkedProject: null, releasingProjects: [] as string[] }
    expect(whyNotCheckable(t({ pr_ci: 'red' }), ctx)).toBe('La CI de cette PR échoue.')
    expect(whyNotCheckable(t({ pr_ci: 'running' }), ctx)).toBe('La CI de cette PR tourne encore.')
    expect(whyNotCheckable(t(), { checkedProject: '/autre', releasingProjects: [] })).toBe('Une livraison ne concerne qu’un projet.')
    expect(whyNotCheckable(t(), { checkedProject: null, releasingProjects: ['/basta'] })).toBe('Une livraison de ce projet est en cours.')
    expect(whyNotCheckable(t({ pr_state: 'MERGED' }), ctx)).toBe('Déjà dans main : elle part avec la prochaine livraison.')
  })
})

describe('releaseName', () => {
  it('names a release after its date', () => {
    expect(releaseName('2026-10-11T00:42:00.000Z')).toMatch(/^Livraison du 1[01] octobre$/)
  })
})

describe('a release’s terminal key', () => {
  it('is built and parsed back', () => {
    expect(RELEASE_TERMINAL_KEY(3)).toBe('release-3:release')
    expect(releaseIdFromKey('release-3:release')).toBe(3)
    expect(releaseIdFromKey('t1:workflow')).toBeNull()
  })
})
