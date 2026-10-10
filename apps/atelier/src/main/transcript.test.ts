import { describe, expect, it } from 'vitest'
import { dernierTexte, sommeUsages } from './transcript.js'

const ligne = (id: string, u: Record<string, number>): string =>
  JSON.stringify({ type: 'assistant', message: { id, usage: u } })

describe('sommeUsages', () => {
  it('compte une fois un message écrit sur plusieurs lignes, et range chaque poste', () => {
    const u = { input_tokens: 2, cache_creation_input_tokens: 100, cache_read_input_tokens: 5000, output_tokens: 30 }
    const brut = [
      ligne('m1', u),
      ligne('m1', u),
      ligne('m2', { input_tokens: 1, output_tokens: 10 }),
      JSON.stringify({ type: 'user', message: { usage: { input_tokens: 999 } } }),
      'pas du json',
    ].join('\n')
    expect(sommeUsages(brut)).toEqual({ entree: 3, cache: 100, relu: 5000, sortie: 40 })
  })
})

describe('dernierTexte', () => {
  const l = (o: unknown): string => JSON.stringify(o)
  it('rend le dernier message texte de la session principale, en entier', () => {
    const brut = [
      l({ type: 'assistant', message: { id: 'a', content: [{ type: 'text', text: 'Je commence.' }] } }),
      l({ type: 'assistant', isSidechain: true, message: { id: 's', content: [{ type: 'text', text: 'sous-agent' }] } }),
      l({ type: 'assistant', message: { id: 'b', content: [{ type: 'text', text: 'Fait.' }] } }),
      l({ type: 'assistant', message: { id: 'b', content: [{ type: 'text', text: 'Leçon: x' }] } }),
      l({ type: 'assistant', message: { id: 'c', content: [{ type: 'tool_use', name: 'Bash' }] } }),
      l({ type: 'assistant', isSidechain: true, message: { id: 't', content: [{ type: 'text', text: 'plus tard' }] } }),
      'pas du json "assistant" "text"',
    ].join('\n')
    expect(dernierTexte(brut)).toBe('Fait.\n\nLeçon: x')
    expect(dernierTexte('')).toBeNull()
  })
})
