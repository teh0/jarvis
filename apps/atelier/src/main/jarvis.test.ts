import { describe, expect, it } from 'vitest'
import { jarvisKickoff, jarvisRole } from './jarvis.js'

describe('one Jarvis for every job', () => {
  it('gives every job the same tools, and its own skill', () => {
    const jobs = [
      { job: { kind: 'setup' } as const, skill: 'jarvis:foundation' },
      { job: { kind: 'discussion' } as const, skill: 'The brain' },
    ]
    for (const { job, skill } of jobs) {
      const r = jarvisRole({ projectName: 'Basta', job, hasFoundation: true, map: '# The brain\n\nThe main path.' })
      expect(r).toContain('You are Jarvis')
      expect(r).toContain('Basta')
      expect(r).toContain(skill)
      expect(r).toContain('# The brain\n\nThe main path.')
      expect(r).not.toContain('jarvis:brain')
      for (const tool of ['mission_write', 'mission_ticket', 'mission_read', 'ticket_read', 'plan_write', 'demo_step', 'ticket_pr', 'preview', 'device', 'screen_open', 'notify', 'secret_set', 'ask']) expect(r).toContain(tool)
      expect(r).toContain('.jarvis/guardrails.md')
    }
    expect(jarvisRole({ projectName: 'Basta', job: { kind: 'discussion' }, hasFoundation: true })).not.toMatch(/jarvis:ticket|jarvis:factory|ticket_state|ticket_start/)
  })

  it('tells every job what the screen draws in a message', () => {
    const r = jarvisRole({ projectName: 'Basta', job: { kind: 'discussion' }, hasFoundation: true })
    for (const block of ['```mermaid', '```chart', '$$', '[!WARNING]']) expect(r).toContain(block)
  })

  it('without a foundation, says the project has no guardrails yet', () => {
    expect(jarvisRole({ projectName: 'Basta', job: { kind: 'discussion' }, hasFoundation: false })).toMatch(/hasn't written its guardrails yet/)
  })

  it('has a discussion name itself after the first message, not a setup', () => {
    expect(jarvisRole({ projectName: 'Basta', job: { kind: 'discussion' }, hasFoundation: true })).toContain("Name it with conversation_title after the person's first message")
    expect(jarvisRole({ projectName: 'Basta', job: { kind: 'setup' }, hasFoundation: true })).not.toContain('Name it with conversation_title')
  })

  it('starts each job on its skill; a discussion waits for the person', () => {
    expect(jarvisKickoff({ kind: 'setup' })).toContain('jarvis:foundation')
    expect(jarvisKickoff({ kind: 'discussion' })).toBe('')
  })
})
