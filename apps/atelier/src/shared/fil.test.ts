import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { avaler, nouvelEtat, sousAgentsActifs } from './fil.js'

/** Une vraie session superpowers (Claude Code 2.1.287), allégée et anonymisée. */
const session = readFileSync(join(import.meta.dirname, '__fixtures__', 'session.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)

/** Le nombre de sous-agents actifs après chaque ligne qui contient `marque`. */
function actifsApres(marque: string): number {
  const e = nouvelEtat()
  for (const l of session) {
    avaler(e, l)
    if (l.includes(marque)) return sousAgentsActifs(e)
  }
  throw new Error(`marque absente : ${marque}`)
}

describe('sousAgentsActifs', () => {
  it('aucun avant le premier lancement', () => {
    expect(actifsApres('superpowers:writing-plans')).toBe(0)
  })

  it('un sous-agent lancé en fond reste actif après le résultat « lancé »', () => {
    // Le tour de la session principale finit pendant qu'il travaille : c'est
    // le cas qui faisait dire « t'attend » à tort.
    expect(actifsApres('"pendingBackgroundAgentCount": 1')).toBe(1)
  })

  it('sa notification de fin le retire', () => {
    expect(actifsApres('Agent \\"Implement Task 1: provider fix\\" finished')).toBe(0)
  })

  it('le relecteur est actif pendant la relecture, puis fini', () => {
    expect(actifsApres('Revue en cours sur le diff')).toBe(1)
    const e = nouvelEtat()
    for (const l of session) avaler(e, l)
    expect(sousAgentsActifs(e)).toBe(0)
  })

  it('un sous-agent au premier plan finit avec le résultat de son outil', () => {
    const e = nouvelEtat()
    avaler(e, JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'x1', name: 'Task', input: {} }] } }))
    expect(sousAgentsActifs(e)).toBe(1)
    avaler(e, JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'x1' }] }, toolUseResult: { status: 'completed' } }))
    expect(sousAgentsActifs(e)).toBe(0)
  })

  it('un redémarrage de la session enterre les sous-agents d’avant', () => {
    const e = nouvelEtat()
    avaler(e, JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'x2', name: 'Agent', input: {} }] } }))
    avaler(e, JSON.stringify({ type: 'attachment', attachment: { type: 'hook_success', hookEvent: 'SessionStart' } }))
    expect(sousAgentsActifs(e)).toBe(0)
  })

  it('une ligne illisible est ignorée', () => {
    const e = nouvelEtat()
    avaler(e, '{pas du json')
    expect(sousAgentsActifs(e)).toBe(0)
  })
})
