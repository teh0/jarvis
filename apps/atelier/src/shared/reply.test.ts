import { describe, expect, it } from 'vitest'
import { formatReply, readReply, replyInOneLine } from './reply'

describe('a round of answers', () => {
  const qs = [{ header: 'Stockage', question: 'Où garder le consentement ?' }, { question: 'Et la durée ?' }]
  it('reads back what it writes, in order', () => {
    const text = formatReply(qs, ['localStorage', '13 mois'])
    expect(text).toBe('Stockage — Où garder le consentement ?\nRéponse : localStorage\n\nQ2 — Et la durée ?\nRéponse : 13 mois')
    expect(readReply(text)).toEqual(['localStorage', '13 mois'])
  })
  it('keeps an answer on several lines whole', () => {
    expect(readReply(formatReply([qs[0]], ['maquette : https://a\napp : https://b']))).toEqual(['maquette : https://a\napp : https://b'])
  })
  it('a reply in the person’s own words stays whole', () => {
    expect(readReply('Fais au plus simple')).toEqual([])
    expect(replyInOneLine('Fais au plus simple')).toBe('Fais au plus simple')
  })
})
