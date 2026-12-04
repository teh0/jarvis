import { describe, expect, it } from 'vitest'
import { chatOf, type ChatState, type ToolCall } from '../../../../shared/chat'
import { agentsSaid, conjugated, workOf } from './workModel'

const busy = (more: Partial<ChatState> = {}): ChatState => ({ ...chatOf([]), busy: true, ...more })
const running = (name: string, input: Record<string, unknown>): ChatState => {
  const s = busy()
  const c: ToolCall = { id: 'c1', name, input, status: 'running', result: '' }
  s.calls.set(c.id, c)
  return s
}
/** A conversation where agents work, sent by me (`Agent` calls still open): `[id, type, task]` each. */
const sent = (...agents: [string, string, string][]): ChatState => {
  const s = busy()
  for (const [id, type, description] of agents) {
    const call: ToolCall = { id, name: 'Agent', input: { subagent_type: type, description }, status: 'running', result: '' }
    s.calls.set(id, call)
    s.agents.set(id, { kind: 'agent', id, call, items: [], progress: null })
  }
  return s
}
const inView = (...ids: string[]) => (id: string): boolean => ids.includes(id)

describe('workOf', () => {
  it('says nothing at rest', () => expect(workOf(chatOf([]), '/p')).toBeNull())
  it('its turn over, says it waits on what it left running in the background', () => {
    const ci = { id: 'b1', description: 'Watch the CI of PR #17', since: 1 }
    expect(workOf({ ...chatOf([]), background: [ci] }, '/p')).toMatchObject({ kind: 'background', said: 'J’attends un résultat en fond', detail: 'Watch the CI of PR #17' })
    expect(workOf({ ...chatOf([]), background: [ci, { ...ci, id: 'b2' }] }, '/p')).toMatchObject({ kind: 'background', said: 'J’attends 2 résultats en fond', detail: '' })
  })
  it('thinks before anything comes, writes while words come', () => {
    expect(workOf(busy(), '/p')).toMatchObject({ kind: 'thinking', said: 'Je réfléchis…', detail: '' })
    expect(workOf(busy({ streaming: 'Bon' }), '/p')).toMatchObject({ kind: 'writing', said: 'J’écris…' })
  })
  it('says the call at work in the first person, its target when its row is out of view', () => {
    expect(workOf(running('Read', { file_path: '/p/src/a.ts' }), '/p')).toMatchObject({ kind: 'read', said: 'Je lis…', detail: 'src/a.ts', ids: ['c1'] })
    expect(workOf(running('Bash', { command: 'pnpm test' }), '/p')).toMatchObject({ kind: 'bash', detail: 'pnpm test' })
  })
  it('keeps the picture and the sentence of a call whose row is in view, not its target', () =>
    expect(workOf(running('Read', { file_path: '/p/src/a.ts' }), '/p', '', inView('c1'))).toMatchObject({ kind: 'read', said: 'Je lis…', detail: '' }))
  it('says a done call no more', () => {
    const s = running('Read', { file_path: '/p/a.ts' })
    for (const c of s.calls.values()) c.status = 'done'
    expect(workOf(s, '/p')?.kind).toBe('thinking')
  })
  it('speaks in a subagent’s name in its thread', () => expect(workOf(running('Grep', { pattern: 'x' }), '/p', 'le Chercheur')).toMatchObject({ kind: 'search', said: 'Le Chercheur travaille…' }))

  it('says nothing of agents whose rows are in view, while I wait on them', () => {
    const s = sent(['a1', 'jarvis:investigator', 'Cartographier la vraie app Scannoo'])
    expect(workOf(s, '/p', '', inView('a1'))).toBeNull()
  })
  it('reminds of an agent whose row is out of view, the way back to it', () =>
    expect(workOf(sent(['a1', 'jarvis:investigator', 'Cartographier la vraie app Scannoo']), '/p')).toMatchObject({ kind: 'agents', said: "L'Enquêteur cartographie la vraie app Scannoo", ids: ['a1'], roles: ['investigator'] }))
  it('says only the agents out of view', () => {
    const s = sent(['a1', 'jarvis:investigator', 'Cartographier l’app'], ['a2', 'jarvis:reviewer', 'Relire le paiement'])
    expect(workOf(s, '/p', '', inView('a1'))).toMatchObject({ said: 'Le Relecteur relit le paiement', ids: ['a2'] })
  })
  it('says my own work once the agents in view are back to me', () => {
    const s = sent(['a1', 'jarvis:investigator', 'Cartographier l’app'])
    s.agents.get('a1')!.working = true
    s.calls.get('a1')!.status = 'done'
    expect(workOf({ ...s, streaming: 'Bon' }, '/p', '', inView('a1'))?.kind).toBe('writing')
  })
})

describe('agentsSaid', () => {
  it('conjugates a French task in the third person', () => {
    expect(agentsSaid([{ role: 'implementer', task: 'Coder les écrans dans la galerie' }])).toBe("L'Implémenteur code les écrans dans la galerie")
    expect(agentsSaid([{ role: 'researcher', task: 'Lire la doc de RevenueCat' }])).toBe('Le Chercheur lit la doc de RevenueCat')
  })
  it('says « Un agent » for an agent of no role', () => expect(agentsSaid([{ role: 'agent', task: 'Générer les icônes' }])).toBe('Un agent génère les icônes'))
  it('falls back on the task after a colon when it does not conjugate', () => {
    expect(agentsSaid([{ role: 'agent', task: 'Review the payments refactor' }])).toBe('Un agent : review the payments refactor')
    expect(agentsSaid([{ role: 'reviewer', task: 'API du paiement' }])).toBe('Le Relecteur : API du paiement')
  })
  it('says one at work without a task', () => expect(agentsSaid([{ role: 'demo', task: '' }])).toBe('La Démo travaille'))
  it('counts several and lists their tasks', () =>
    expect(agentsSaid([{ role: 'implementer', task: 'Coder les écrans' }, { role: 'agent', task: 'Écrire les tests' }, { role: 'agent', task: 'Générer les icônes' }])).toBe('3 agents travaillent : coder les écrans, écrire les tests, générer les icônes'))
})

describe('conjugated', () => {
  it.each([
    ['Tester le paiement', 'teste le paiement'],
    ['Lever le doute', 'lève le doute'],
    ['Intégrer la maquette', 'intègre la maquette'],
    ['Nettoyer les branches', 'nettoie les branches'],
    ['Créer un ticket', 'crée un ticket'],
    ['Appeler l’API', 'appelle l’API'],
    ['Écrire les tests', 'écrit les tests'],
    ['Vérifier', 'vérifie'],
    ['Chercher pourquoi ça casse', 'cherche pourquoi ça casse'],
  ])('%s → %s', (task, said) => expect(conjugated(task)).toBe(said))
  it('leaves what is not a French infinitive', () => {
    for (const task of ['Render the screens', 'Fix the build', 'README du projet', 'S’assurer du build', 'Sortie du build']) expect(conjugated(task)).toBe('')
  })
})
