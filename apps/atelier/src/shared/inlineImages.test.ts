import { describe, expect, it } from 'vitest'
import { imageTag, interleave, placed, withoutImage } from './inlineImages'

describe('images placed in the words', () => {
  const text = `Phrase A, voici un screen : ${imageTag(1)}\nPhrase B, voici l'autre : ${imageTag(2)}`

  it('sends each image right after its tag, the tags kept in the words', () => {
    expect(interleave(text, 2)).toEqual([
      { text: 'Phrase A, voici un screen : [Image 1]' },
      { image: 0 },
      { text: "\nPhrase B, voici l'autre : [Image 2]" },
      { image: 1 },
    ])
  })

  it('sends an image no tag names at the end, and leaves a tag naming no image as words', () => {
    expect(interleave('Regarde [Image 3]', 2)).toEqual([{ text: 'Regarde [Image 3]' }, { image: 0 }, { image: 1 }])
    expect(interleave('', 1)).toEqual([{ image: 0 }])
  })

  it('shows each image in place of its tag, the untagged ones apart', () => {
    expect(placed(`A ${imageTag(2)} B`, 2)).toEqual({ parts: [{ text: 'A ' }, { image: 1 }, { text: ' B' }], rest: [0] })
    expect(placed('Sans balise', 1)).toEqual({ parts: [{ text: 'Sans balise' }], rest: [0] })
  })

  it('takes an image out: its tag gone, the next ones renumbered', () => {
    expect(withoutImage(`A ${imageTag(1)} B ${imageTag(2)} C ${imageTag(3)}`, 2)).toBe('A [Image 1] B C [Image 2]')
  })
})
