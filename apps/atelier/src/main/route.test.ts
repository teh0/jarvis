import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseChain } from '../shared/chain.js'
import { demoMessage, stepMessage, ticketRole, ticketSkillRole } from './route.js'

const chain = parseChain(readFileSync(join(import.meta.dirname, '../../../../chain.yaml'), 'utf8'))

describe('the ticket session (decision 021)', () => {
  it('is told how steps reach it, and that a subagent step is not its own work', () => {
    const role = ticketRole(chain, { number: 3, hasFoundation: true, sheetGuardrails: '' })
    expect(role).toContain('ticket n°3')
    expect(role).toContain('« Étape : »')
    expect(role).toContain('PAR UN SOUS-AGENT NEUF')
    expect(role).toContain('plan_write')
  })

  it('does plan itself, with its skill and its verdicts', () => {
    const m = stepMessage('plan', chain, { number: 3 })
    expect(m).toMatch(/^Étape : Plan, par toi\./)
    expect(m).toContain('jarvis:plan')
    expect(m).toContain('ready, missing_info')
    expect(m).not.toContain('Agent')
  })

  it('hands review to a fresh subagent, with a brief that ends on its verdict, and what sent it there', () => {
    const m = stepMessage('review', chain, { number: 3 }, 'La démo a vu une ligne à 0.')
    expect(m).toMatch(/^Étape : Relecture, par un sous-agent neuf\./)
    expect(m).toContain('model « opus »')
    const brief = m.slice(m.indexOf('<<<'), m.indexOf('>>>'))
    expect(brief).toContain('jarvis:review')
    expect(brief).toContain('Tu ne touches jamais au code.')
    expect(brief).toContain('accepted, to_fix, to_rule')
    expect(brief).toContain('La démo a vu une ligne à 0.')
    expect(m.slice(m.indexOf('>>>'))).toContain("rends son verdict avec l'outil verdict")
  })

  it('runs the demo through a subagent, with the answer that reopened it', () => {
    const m = demoMessage('BRIEF DE DÉMO', "c'est appliqué")
    expect(m).toContain('BRIEF DE DÉMO')
    expect(m.indexOf("c'est appliqué")).toBeLessThan(m.indexOf('Étape : Démo'))
    expect(m).toContain("tu n'as pas de verdict à rendre")
  })
})

describe('ticketSkillRole: the session carries the ticket with jarvis:ticket', () => {
  it('points to the skill and its tools, and asks for no verdict', () => {
    const r = ticketSkillRole({ number: 7, hasFoundation: true, sheetGuardrails: '' })
    expect(r).toContain('n°7')
    expect(r).toContain('jarvis:ticket')
    for (const tool of ['ticket_state', 'demo_plan', 'secret_set', 'ask']) expect(r).toContain(tool)
    expect(r).not.toMatch(/^\s+verdict\s/m)
    expect(r).not.toContain('verdict tool')
  })
})
