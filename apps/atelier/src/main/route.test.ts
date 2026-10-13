import { describe, expect, it } from 'vitest'
import { ticketSkillRole } from './route.js'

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
