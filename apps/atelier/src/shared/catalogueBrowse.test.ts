import { describe, expect, it } from 'vitest'
import type { CatalogueAnalysis, CatalogueGrid, CatalogueScreen } from './catalogue.js'
import { keeps, leadScreen, onboardingFacts, paywallFacts, tagLabel, topTags } from './catalogueBrowse.js'

const screen = (file: string, position: number): CatalogueScreen => ({ flow: file.split('/')[0], position, file, url: '' })
const grid = (kind: CatalogueGrid['kind'], fields: CatalogueGrid['fields'], tags: string[] = []): CatalogueGrid => ({ kind, position: 0, fields, summary: null, tags })
const analysis = (name: string, category: string, grids: CatalogueGrid[]): CatalogueAnalysis =>
  ({ id: 1, app_id: 1, name, category, grids, screens: [] }) as unknown as CatalogueAnalysis

describe('the capture that stands for a grid', () => {
  const screens = [screen('paywall/02.png', 2), screen('paywall/01.png', 1), screen('onboarding/01.png', 1)]
  it('is the first of its flow its fields point to', () => {
    expect(leadScreen(grid('paywall', { close: { screens: ['paywall/02.png', 'onboarding/01.png'] } }), screens)?.file).toBe('paywall/02.png')
  })
  it('is a paywall’s heaviest capture its fields point to — the page complete, not caught as it fades in —, the exit offer aside', () => {
    const timed = [
      { ...screen('paywall/a.png', 1), bytes: 31_000 },
      { ...screen('paywall/b.png', 2), bytes: 63_000 },
      { ...screen('paywall/c.png', 3), bytes: 90_000 },
    ]
    const fields = { close: { screens: ['paywall/a.png'] }, trial: { screens: ['paywall/b.png'] }, exit_offer: { screens: ['paywall/c.png'] } }
    expect(leadScreen(grid('paywall', fields), timed)?.file).toBe('paywall/b.png')
    expect(leadScreen(grid('paywall', fields), timed.map((s) => ({ ...s, bytes: null })))?.file).toBe('paywall/a.png')
  })
  it('is its flow’s first otherwise, none without a capture of its flow', () => {
    expect(leadScreen(grid('paywall', {}), screens)?.file).toBe('paywall/01.png')
    expect(leadScreen(grid('onboarding', {}), [screen('core/01.png', 1)])).toBeNull()
  })
})

describe('the chips', () => {
  it('say a tag in French', () => {
    expect(tagLabel('trial:none')).toBe('Essai : aucun')
    expect(tagLabel('social_proof:user-count')).toBe("Preuve sociale : nombre d'inscrits")
  })
  it('are the most shared tags of a kind, none every grid of its kind carries, two per field, the currency left out', () => {
    const pay = (tags: string[]): CatalogueGrid => grid('paywall', {}, ['format:full-screen', 'currency:eur', ...tags])
    const all = [
      analysis('A', 'Education', [pay(['trial:none', 'media:timer', 'media:image', 'media:video']), grid('onboarding', {}, ['account:before-value'])]),
      analysis('B', 'Finance', [pay(['trial:none', 'media:timer', 'media:image', 'media:video'])]),
      analysis('C', 'Finance', [pay(['hardness:hard']), grid('onboarding', {}, ['account:none'])]),
    ]
    expect(topTags(all, 'paywall')).toEqual(['media:image', 'media:timer', 'trial:none', 'hardness:hard'])
    expect(topTags(all, null, 5)).toEqual(['media:image', 'media:timer', 'trial:none', 'account:before-value', 'account:none'])
  })
})

describe('the filter', () => {
  const a = analysis('Astra AI', 'Education', [grid('paywall', {}, ['trial:none']), grid('onboarding', {}, ['account:before-value'])])
  it('keeps by words, category, and tags carried by any of the app’s grids', () => {
    expect(keeps(a, { words: 'astra', category: null, tags: [] })).toBe(true)
    expect(keeps(a, { words: '', category: 'Finance', tags: [] })).toBe(false)
    expect(keeps(a, { words: '', category: 'Education', tags: ['trial:none', 'account:before-value'] })).toBe(true)
    expect(keeps(a, { words: '', category: null, tags: ['trial:none', 'hardness:hard'] })).toBe(false)
  })
})

describe('the facts of a card', () => {
  it('say how a paywall closes and its trial', () => {
    expect(paywallFacts(grid('paywall', { hardness: { value: 'dismissible' }, trial: { value: 'none' } }))).toBe('refermable · sans essai')
    expect(paywallFacts(grid('paywall', { hardness: { value: 'hard' }, trial: { value: { days: 7 } } }))).toBe('bloquant · essai de 7 j')
  })
  it('say how long an onboarding is and when it asks for the account', () => {
    expect(onboardingFacts(grid('onboarding', { length: { value: 30 }, account: { value: 'before-value' } }))).toBe('30 écrans · compte avant la valeur')
    expect(onboardingFacts(grid('onboarding', { length: { value: 5 }, account: { value: 'none' } }))).toBe('5 écrans · sans compte')
    expect(onboardingFacts(grid('onboarding', { account: { value: 'unknown' } }))).toBe('')
  })
})
