import { describe, expect, it } from 'vitest'
import { quoteParts } from './quote'

describe('quoteParts: a quote as its preview shows it', () => {
  it('takes an image out of the words, its own words standing in when there are no others', () => {
    expect(quoteParts('![Le badge du compte](atelier://demo/18)')).toEqual({ images: [{ src: 'atelier://demo/18', alt: 'Le badge du compte' }], text: 'Le badge du compte' })
  })

  it('keeps the words around it as plain text', () => {
    expect(quoteParts('Voici **le badge** : ![badge](atelier://demo/18) et le reste')).toEqual({ images: [{ src: 'atelier://demo/18', alt: 'badge' }], text: 'Voici le badge : et le reste' })
  })

  it('leaves out an image the window cannot draw as it is, and quotes without image stay words', () => {
    expect(quoteParts('![plan](/Users/x/plan.png)').images).toEqual([])
    expect(quoteParts('une phrase `code`')).toEqual({ images: [], text: 'une phrase code' })
  })
})
