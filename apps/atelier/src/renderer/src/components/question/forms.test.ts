import { describe, expect, it } from 'vitest'
import { ANSWERS, LOOKS, PREVIEWS, answerOf, lookOf } from '../../../../shared/questionForms.mjs'
import { PREVIEW_BLOCKS, QUESTION_PREVIEWS, diagramWords } from '../../../../shared/questionPreviews.mjs'
import fr from '../../../../shared/i18n/fr.json'
import { ANSWER_FIELDS } from './fields'
import { OPTION_LOOKS } from './looks'
import { QUESTION_EXAMPLES } from './kitQuestions'

// Each form and each look has its four parts: its name in the list (the ask tool's schema), its drawing, and its example in the kit.
describe('question forms', () => {
  it('draws every answer form and every look, and nothing else', () => {
    expect(Object.keys(ANSWER_FIELDS).sort()).toEqual([...ANSWERS].sort())
    expect(Object.keys(OPTION_LOOKS).sort()).toEqual([...LOOKS].sort())
  })
  it('shows an example of each in the kit', () => {
    expect([...new Set(QUESTION_EXAMPLES.map(answerOf))].sort()).toEqual(expect.arrayContaining([...ANSWERS].sort()))
    expect([...new Set(QUESTION_EXAMPLES.map(lookOf))].sort()).toEqual([...LOOKS].sort())
  })
  it('builds every preview from known blocks', () => {
    for (const name of PREVIEWS) {
      const entry = QUESTION_PREVIEWS[name]
      if (!Array.isArray(entry)) {
        // A diagram: every word it names has its label.
        for (const w of diagramWords(entry)) expect(Object.keys(fr.questionCard.layer), `${name}: ${w}`).toContain(w)
        continue
      }
      expect(entry.length, name).toBeGreaterThan(0)
      for (const screen of entry) for (const b of screen) expect(PREVIEW_BLOCKS, `${name}: ${b}`).toContain(b.split(':')[0])
    }
  })
  it('reads the older fields as the forms they meant', () => {
    expect(answerOf({ multiSelect: true, options: [{}] })).toBe('many')
    expect(answerOf({ input: { kind: 'link' }, options: [] })).toBe('link')
    expect(answerOf({ options: [{}] })).toBe('one')
    expect(answerOf({ options: [] })).toBe('text')
    expect(answerOf({ answer: 'file', multiSelect: true })).toBe('file')
    expect(lookOf({ options: [{ stacks: ['Flutter'] }] })).toBe('logo')
    expect(lookOf({ options: [{ preview: 'onboarding/slides' }] })).toBe('preview')
    expect(lookOf({ options: [{ preview: 'nowhere' }] })).toBe('text')
  })
})
