import { describe, expect, it } from 'vitest'
import { answerOf, formatReply, readReply, replyInOneLine } from './reply'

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

describe('the hook’s answer to the agent', () => {
  it('drops the lead, in English or in the French of older transcripts', () => {
    expect(answerOf("The user's answer, collected by Jarvis in its interface: Name — The name?\nRéponse : Ritmo")).toEqual({ reply: 'Name — The name?\nRéponse : Ritmo', wrote: false })
    expect(answerOf("Réponse de l'utilisateur, recueillie par Jarvis dans son interface : Nom — Le nom ?\nRéponse : Ritmo")).toEqual({ reply: 'Nom — Le nom ?\nRéponse : Ritmo', wrote: false })
  })
})
