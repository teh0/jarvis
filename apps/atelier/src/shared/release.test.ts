import type { PrCi } from './pr'
import { describe, expect, it } from 'vitest'
import { whyNotCheckable, releaseName, RELEASE_TERMINAL_KEY, releaseIdFromKey, journeyOf, progressOf } from './release'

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
  it('says why not: CI, other project, release running — a merged PR is checked like any other', () => {
    const ctx = { checkedProject: null, releasingProjects: [] as string[] }
    expect(whyNotCheckable(t({ pr_ci: 'red' }), ctx)).toBe('La CI de cette PR échoue.')
    expect(whyNotCheckable(t({ pr_ci: 'running' }), ctx)).toBe('La CI de cette PR tourne encore.')
    expect(whyNotCheckable(t(), { checkedProject: '/autre', releasingProjects: [] })).toBe('Une livraison ne concerne qu’un projet.')
    expect(whyNotCheckable(t(), { checkedProject: null, releasingProjects: ['/basta'] })).toBe('Une livraison de ce projet est en cours.')
    // Merged into the base the tickets go to (dev for appwin), it isn't in prod yet: the release takes it (Theo, 2026-10-19).
    expect(whyNotCheckable(t({ pr_state: 'MERGED' }), ctx)).toBe('')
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

describe('the journey a release draws', () => {
  const label = (s: string): string => s.toUpperCase()

  it('draws the stages and the path the session declared, each part from its point', () => {
    const j = journeyOf(
      progressOf(
        JSON.stringify({
          stages: ['Lire', 'Stores'],
          stage: 'Stores',
          notes: { Stores: 'build 102' },
          path: [
            { name: 'main', kind: 'branch', state: 'done', line: '', url: '' },
            { name: 'app-v1.4.0', kind: 'tag', state: 'active', line: '', url: '' },
          ],
          parts: [
            { name: 'API', from: 'main', state: 'done', line: '' },
            { name: 'App', from: 'app-v1.4.0', state: 'active', line: '' },
            { name: 'Web', from: 'nowhere', state: 'pending', line: '' },
          ],
        }),
      ),
      label,
    )
    expect(j.legacy).toBe(false)
    expect(j.stages.map((s) => [s.label, s.note])).toEqual([['Lire', ''], ['Stores', 'build 102']])
    expect(j.current).toBe(1)
    expect(j.path.map((x) => x.name)).toEqual(['main', 'app-v1.4.0'])
    // A part from an unknown point ships from the last one.
    expect(j.parts.map((x) => x.from)).toEqual(['main', 'app-v1.4.0', 'app-v1.4.0'])
  })

  it('keeps a release from before as it was: fixed stages, the release branch then the PR', () => {
    const j = journeyOf(
      progressOf(
        JSON.stringify({
          stage: 'merge',
          branch: 'release/2026-10-14',
          pr: { number: 36, url: 'https://x/36', merged: false },
          parts: [
            { name: 'API', when: 'before', state: 'done', line: '' },
            { name: 'App', when: 'after', state: 'pending', line: '' },
          ],
        }),
      ),
      label,
    )
    expect(j.legacy).toBe(true)
    expect(j.stages[0].label).toBe('READ')
    expect(j.current).toBe(4)
    expect(j.path).toEqual([
      { name: 'release/2026-10-14', kind: 'branch', state: 'done', line: '', url: '' },
      { name: 'PR #36', kind: 'pr', state: 'waiting', line: '', url: 'https://x/36' },
    ])
    expect(j.parts.map((x) => x.from)).toEqual(['release/2026-10-14', 'PR #36'])
  })
})
