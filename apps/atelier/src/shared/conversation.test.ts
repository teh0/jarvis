import { describe, expect, it } from 'vitest'
import { ingestConversation, newConversation, readConversation } from './conversation'
import { CREATION_KICKOFF, correctionMessage } from './creation'

const user = (at: string, content: unknown, more: Record<string, unknown> = {}): string =>
  JSON.stringify({ type: 'user', timestamp: at, message: { role: 'user', content }, ...more })
const assistant = (at: string, content: unknown[], more: Record<string, unknown> = {}): string =>
  JSON.stringify({ type: 'assistant', timestamp: at, message: { role: 'assistant', content }, ...more })
const toolUse = (id: string, name: string, input: Record<string, unknown>) => ({ type: 'tool_use', id, name, input })
const result = (id: string, text: string, isError = false) => ({ type: 'tool_result', tool_use_id: id, content: text, is_error: isError })

const T = (s: number): string => new Date(Date.UTC(2026, 9, 11, 10, 0, s)).toISOString()

describe('the conversation of a creation session', () => {
  it('shows what you said, without the kickoff, and what the AI said in full', () => {
    const c = readConversation([
      user(T(0), `${CREATION_KICKOFF}\n\nUne app de coaching sportif.`),
      assistant(T(4), [{ type: 'text', text: 'Je pose la base.\n\nUn nom, puis les parties.' }]),
    ])
    expect(c.lines).toEqual([
      { kind: 'you', at: T(0), text: 'Une app de coaching sportif.' },
      { kind: 'ai', at: T(4), text: 'Je pose la base.\n\nUn nom, puis les parties.' },
    ])
  })

  it('leaves out what is not the conversation: meta, commands, notifications, subagents', () => {
    const c = readConversation([
      user(T(0), 'Caveat: the messages below…', { isMeta: true }),
      user(T(1), '<command-name>/clear</command-name>'),
      user(T(2), '<system-reminder>x</system-reminder>'),
      assistant(T(3), [{ type: 'text', text: 'rapport' }], { isSidechain: true, agentId: 'a1' }),
      assistant(T(4), [{ type: 'thinking', thinking: 'hmm' }]),
    ])
    expect(c.lines).toEqual([])
  })

  it('shows a correction made on screen as such', () => {
    const msg = correctionMessage(
      { key: 'project.name', label: '', value: 'fitcoach', why: '', state: 'proposed', by: 'ai', position: 0, updated_at: '', data: '', proof: '' },
      'coachfit',
    )
    expect(readConversation([user(T(0), [{ type: 'text', text: msg }])]).lines).toEqual([
      { kind: 'correction', at: T(0), text: '« fitcoach » → « coachfit » (nom du projet)' },
    ])
  })

  it('turns each decision written into one activity line, pointing at its decision', () => {
    const c = readConversation([
      assistant(T(1), [
        toolUse('c1', 'mcp__atelier__creation_project_set', { field: 'name', value: 'fitcoach', why: 'x' }),
        toolUse('c2', 'mcp__atelier__creation_part_set', {
          id: 'mobile',
          label: 'App mobile',
          folder: 'apps/mobile',
          why: 'x',
          stack: { value: 'Flutter', why: 'y' },
        }),
        toolUse('c3', 'mcp__atelier__creation_part_remove', { id: 'api', why: 'x' }),
        toolUse('c4', 'mcp__atelier__creation_choice_set', { id: 'pay', title: 'Stripe', value: 'sur la landing', why: 'x' }),
        toolUse('c5', 'mcp__atelier__creation_mcp_set', { name: 'figma', why: 'x', remove: true }),
        toolUse('c6', 'mcp__atelier__creation_manifest_set', { part: 'product', text: '…' }),
        toolUse('c7', 'mcp__atelier__creation_read', {}),
        toolUse('c8', 'mcp__atelier__creation_figma_set', { link: 'https://www.figma.com/design/abc/App', name: 'App', why: 'x' }),
        toolUse('c9', 'mcp__atelier__creation_sheet_propose', { part: 'launch', text: 'pnpm dev', why: 'x' }),
        toolUse('c10', 'mcp__atelier__creation_part_set', { id: 'tools', kept: false, why: 'x' }),
      ]),
    ])
    expect(c.lines.map((l) => (l.kind === 'activity' ? [l.text, l.key] : l.kind))).toEqual([
      ['Nom → fitcoach', 'project.name'],
      ['App mobile → apps/mobile · Flutter', 'part.mobile'],
      ['api retirée', undefined],
      ['Choix « Stripe » → sur la landing', 'choice.pay'],
      ['MCP figma retiré', undefined],
      ['Manifeste → Produit', 'manifest.product'],
      ['Figma → App', undefined],
      ['Fiche → Lancer', 'sheet.launch'],
      ['tools écarté', 'part.tools'],
    ])
  })

  it('marks a refused write, and the research the AI does', () => {
    const c = readConversation([
      assistant(T(1), [
        toolUse('c1', 'mcp__atelier__creation_project_set', { field: 'name', value: 'Fit Coach', why: 'x' }),
        toolUse('c2', 'WebSearch', { query: 'expo vs flutter 2026' }),
      ]),
      user(T(2), [result('c1', 'Refusé : un nom court…', true), result('c2', 'ok')]),
    ])
    expect(c.lines).toEqual([
      { kind: 'activity', at: T(1), text: 'Nom → Fit Coach', key: 'project.name', refused: true },
      { kind: 'research', at: T(1), text: 'Recherché : expo vs flutter 2026' },
    ])
  })

  it('shows a question with its answer once it arrives', () => {
    const state = newConversation()
    ingestConversation(
      state,
      assistant(T(1), [
        toolUse('q1', 'mcp__atelier__ask', {
          questions: [{ header: 'Paiements', question: 'Comment les clients paient-ils ?', options: [] }],
        }),
      ]),
    )
    expect(state.lines.at(-1)).toEqual({ kind: 'question', at: T(1), callId: 'q1', text: 'Comment les clients paient-ils ?', header: 'Paiements', answer: null })
    ingestConversation(
      state,
      user(T(30), [
        result(
          'q1',
          "Réponse de l'utilisateur, recueillie par Jarvis dans son interface : Paiements — Comment les clients paient-ils ?\nRéponse : Stripe, sur la landing",
        ),
      ]),
    )
    expect(state.lines.at(-1)).toMatchObject({ kind: 'question', answer: 'Stripe, sur la landing' })
  })

  it('counts the time the AI works, not the time it waits for you', () => {
    const c = readConversation([
      user(T(0), 'Une app.'),
      assistant(T(10), [toolUse('q1', 'mcp__atelier__ask', { questions: [] })]),
      // You take 50 s to answer: not counted.
      user(T(60), [result('q1', 'Réponse : oui')]),
      assistant(T(65), [toolUse('r1', 'Read', { file_path: '/x' })]),
      user(T(67), [result('r1', 'contenu')]),
      assistant(T(70), [{ type: 'text', text: 'Fini.' }]),
      // You come back much later: not counted either.
      user(T(400), 'Et un back-office ?'),
      assistant(T(405), [{ type: 'text', text: 'Oui.' }]),
    ])
    expect(c.workedMs).toBe((10 + 5 + 2 + 3 + 5) * 1000)
  })
})

describe('a round of several questions', () => {
  it('gives each question its own answer', () => {
    const state = newConversation()
    ingestConversation(
      state,
      assistant(T(1), [
        toolUse('q2', 'mcp__atelier__ask', {
          questions: [
            { header: 'Les coachs', question: 'Qui crée les programmes ?', options: [] },
            { header: 'L’achat', question: 'Où achète-t-on ?', options: [] },
          ],
        }),
      ]),
    )
    ingestConversation(
      state,
      user(T(30), [result('q2', 'Les coachs — Qui crée les programmes ?\nRéponse : Un seul coach\n\nL’achat — Où achète-t-on ?\nRéponse : Sur la landing')]),
    )
    const answers = state.lines.filter((l) => l.kind === 'question').map((l) => (l as { answer: string | null }).answer)
    expect(answers.slice(-2)).toEqual(['Un seul coach', 'Sur la landing'])
  })
})
