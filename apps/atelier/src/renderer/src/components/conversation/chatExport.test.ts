import { describe, expect, it } from 'vitest'
import type { ChatItem } from '../../../../shared/chat'
import { chatText, exportName } from './chatExport'

describe('chatText', () => {
  const call = (c: { name: string; input: Record<string, unknown> }): string => `Lance ${String(c.input.command)}`
  it('says who said what, what was done between, a question with its answer, never the thinking', () => {
    const items: ChatItem[] = [
      { kind: 'you', id: '1', text: 'Salut', images: [] },
      { kind: 'thinking', id: '2', text: 'secret' },
      { kind: 'tools', id: '3', calls: [{ id: 'a', name: 'Bash', input: { command: 'ls' }, status: 'done', result: '' }] },
      { kind: 'question', id: '4', call: { id: 'q', name: 'ask', input: {}, status: 'done', result: "Réponse de l'utilisateur, recueillie par Jarvis dans son interface : Nom — Le nom ?\nRéponse : Ritmo" }, questions: [{ header: 'Nom', question: 'Le nom ?' }] },
      { kind: 'ai', id: '5', text: 'Bonjour\n\nDeux paragraphes.' },
    ]
    const text = chatText(items, 'Discussion', call, new Date('2026-10-26T15:00:00Z'))
    expect(text).toContain('── Toi\nSalut')
    expect(text).toContain('   · Lance ls')
    expect(text).toContain('   [Question] Nom — Le nom ?')
    expect(text).toContain('Réponse : Ritmo')
    expect(text).not.toContain('recueillie')
    expect(text).toContain('── Jarvis\nBonjour\n\nDeux paragraphes.')
    expect(text).not.toContain('secret')
  })
})

describe('exportName', () => {
  it('is the title in plain characters and the day', () => {
    expect(exportName('Ajout d’un projet - wikimaster', new Date('2026-10-26T15:00:00Z'))).toBe('ajout-d-un-projet-wikimaster-2026-10-26.txt')
  })
})
