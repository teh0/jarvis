import { describe, expect, it } from 'vitest'
import { formatReply, readReply, replyInOneLine } from './reply'

describe('a round of answers', () => {
  const qs = [{ header: 'Storage', question: 'Where to keep the consent?' }, { question: 'And how long?' }]
  it('reads back what it writes, in order', () => {
    const text = formatReply(qs, ['localStorage', '13 months'])
    expect(text).toBe('Storage — Where to keep the consent?\nRéponse : localStorage\n\nQ2 — And how long?\nRéponse : 13 months')
    expect(readReply(text)).toEqual(['localStorage', '13 months'])
  })
  it('keeps an answer on several lines whole', () => {
    expect(readReply(formatReply([qs[0]], ['maquette : https://a\napp : https://b']))).toEqual(['maquette : https://a\napp : https://b'])
  })
  it('a reply in the person’s own words stays whole', () => {
    expect(readReply('Fais au plus simple')).toEqual([])
    expect(replyInOneLine('Fais au plus simple')).toBe('Fais au plus simple')
  })
})
