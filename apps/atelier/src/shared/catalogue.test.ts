import { describe, expect, it } from 'vitest'
import { codeWord, dayOf, fieldName, genreKey, genreName, orderedFields, ratingText, screensByFlow, valueLines, withoutTitle, type CatalogueScreen } from './catalogue.js'

const screen = (flow: string, position: number): CatalogueScreen => ({ flow, position, file: `${flow}/${position}.png`, url: '' })

describe('the screens by flow', () => {
  it('puts the flows in the order a new user meets them, an unknown one last, each in its order of capture', () => {
    const groups = screensByFlow([screen('core', 1), screen('paywall', 2), screen('paywall', 1), screen('extra', 1), screen('sign-up', 1), screen('onboarding', 1)])
    expect(groups.map((g) => g.flow)).toEqual(['sign-up', 'onboarding', 'paywall', 'core', 'extra'])
    expect(groups[2].screens.map((s) => s.position)).toEqual([1, 2])
  })
})

describe('the fields', () => {
  it('follows the grid’s order, an unknown field last', () => {
    expect(orderedFields({ exit: {}, zeta: {}, length: {}, quiz: {} }).map(([k]) => k)).toEqual(['length', 'quiz', 'exit', 'zeta'])
  })
  it('reads a word, a number, a list of words and an empty list, the grids’ codes in French', () => {
    expect(valueLines({ value: 'before-value' })).toEqual(['avant la valeur'])
    expect(valueLines({ value: 0 })).toEqual(['0'])
    expect(valueLines({ value: ['goal-choice', 'pledge'] })).toEqual(["choix d'un objectif, promesse d'engagement"])
    expect(valueLines({ value: [], screens: [] })).toEqual([])
  })
  it('gives a line per plan, its keys and values in French, a true flag by its name, a false one left out, its note last', () => {
    const plans = { value: [{ price: '100 €', period: 'year', selected: true }, { note: 'a yearly plan', price: '149,88 €', selected: false }] }
    expect(valueLines(plans)).toEqual(['prix 100 € · période an · sélectionnée', 'prix 149,88 € · note a yearly plan'])
  })
  it('reads an object as its keys and values, and adds what else the field carries', () => {
    expect(valueLines({ value: { about: ['goal', 'pain'], questions: 19 } })).toEqual(['sujets objectif, difficulté · questions 19'])
    expect(valueLines({ value: 30, band: '16-30', note: 'n', screens: ['a.png'] })).toEqual(['30', 'tranche 16-30'])
    expect(valueLines({ value: ['terms'], price_near_cta: true })).toEqual(["conditions d'utilisation", 'prix près du bouton'])
  })
})

describe('the codes in French', () => {
  it('names a field, an unknown one by its words', () => {
    expect(fieldName('social_proof')).toBe('Preuve sociale')
    expect(fieldName('made_up')).toBe('made up')
  })
  it('names a code, an unknown one by its words, and leaves the rest as written', () => {
    expect(codeWord('user-count')).toBe("nombre d'inscrits")
    expect(codeWord('made-up')).toBe('made up')
    expect(codeWord('16-30')).toBe('16-30')
    expect(codeWord('EUR, FR')).toBe('EUR, FR')
    expect(codeWord('Acheter Plus annuel')).toBe('Acheter Plus annuel')
  })
})

describe('the formats', () => {
  it('writes the rating with its count, nothing without one', () => {
    expect(ratingText('4.68109', 6403)).toMatch(/^4,7 · 6\s403 notes$/)
    expect(ratingText(5, 1)).toBe('5 · 1 note')
    expect(ratingText('4.2', null)).toBe('4,2')
    expect(ratingText(null, null)).toBe('')
  })
  it('writes the day with its year', () => {
    expect(dayOf('2026-11-14T00:00:00.000Z')).toMatch(/^14 nov\. 2026$/)
    expect(dayOf(null)).toBe('')
  })
  it('drops the market’s title, keeps the rest', () => {
    expect(withoutTitle('# Astra — le marché\n\nApp Store FR.\n\n## La promesse')).toBe('App Store FR.\n\n## La promesse')
    expect(withoutTitle('App Store FR.')).toBe('App Store FR.')
  })
})

describe('the store categories', () => {
  it('names each as the French store does, and keeps one it does not know', () => {
    expect(genreKey('Health & Fitness')).toBe('health-and-fitness')
    expect(genreName('Education')).toBe('Éducation')
    expect(genreName('Photo & Video')).toBe('Photo et vidéo')
    expect(genreName('Spatial Computing')).toBe('Spatial Computing')
  })
})
