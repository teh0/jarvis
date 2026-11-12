import { describe, expect, it } from 'vitest'
import { excerptOf, lastSaid } from './lastSaid'

const line = (o: object): string => JSON.stringify(o)
const you = (content: unknown, extra: object = {}): string => line({ type: 'user', message: { role: 'user', content }, ...extra })
const ai = (content: unknown, extra: object = {}): string => line({ type: 'assistant', message: { model: 'claude-opus-5-5', content }, ...extra })

describe('the last words of a conversation', () => {
  it('is the last message said, the AI’s as the person’s', () => {
    expect(lastSaid([you('Bonjour'), ai([{ type: 'text', text: 'Je regarde le dépôt.' }])])).toBe('Je regarde le dépôt.')
    expect(lastSaid([ai([{ type: 'text', text: 'Fini.' }]), you('Merci, on passe aux écrans de détail.')])).toBe('Merci, on passe aux écrans de détail.')
  })

  it('never shows a tool: its call, its result, a subagent’s line', () => {
    const lines = [
      ai([{ type: 'text', text: 'On garde la grille.' }]),
      ai([{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'ls' } }]),
      you([{ type: 'tool_result', tool_use_id: 't1', content: 'a.ts\nb.ts' }]),
      ai([{ type: 'text', text: 'Un sous-agent parle.' }], { isSidechain: true }),
      line({ type: 'system', subtype: 'stop_hook_summary' }),
    ]
    expect(lastSaid(lines)).toBe('On garde la grille.')
  })

  it('leaves out what nobody typed: Claude Code’s own lines, Jarvis’s kickoff, a meta line', () => {
    const lines = [
      you('Par quel chantier on commence ?'),
      you('<system-reminder>context</system-reminder>'),
      you('[Jarvis] Load the jarvis:discussion skill'),
      you('Caveat: the messages below…', { isMeta: true }),
      ai([{ type: 'text', text: 'No response requested.' }], { message: { model: '<synthetic>', content: [{ type: 'text', text: 'x' }] } }),
    ]
    expect(lastSaid(lines)).toBe('Par quel chantier on commence ?')
  })

  it('reads its text blocks beside an image, skips a broken line, and is empty before anything is said', () => {
    expect(lastSaid([you([{ type: 'image', source: {} }, { type: 'text', text: 'Regarde ça' }]), '{"type":"assist'])).toBe('Regarde ça')
    expect(lastSaid([line({ type: 'ai-title', aiTitle: 'Titre' })])).toBe('')
  })
})

describe('a message as one line of words', () => {
  it('keeps its last paragraph, its marks taken off', () => {
    expect(excerptOf('## Le plan\n\n- **Un** point\n- `deux`\n\nJe repose la question : par [quel chantier](http://x) on commence ?')).toBe('Je repose la question : par quel chantier on commence ?')
  })

  it('takes a callout’s mark off', () => {
    expect(excerptOf('> [!NOTE] La page utilise encore les flèches.')).toBe('La page utilise encore les flèches.')
  })

  it('drops code blocks, tables and rules', () => {
    expect(excerptOf('Voilà le résultat.\n\n```ts\nconst a = 1\n```\n\n| a | b |\n|---|---|\n\n---')).toBe('Voilà le résultat.')
  })

  it('makes one line of a list, and cuts a long one', () => {
    expect(excerptOf('1. Lire\n2. Écrire')).toBe('Lire Écrire')
    const long = excerptOf('mot '.repeat(80))
    expect(long.length).toBe(200)
    expect(long.endsWith('…')).toBe(true)
  })
})
