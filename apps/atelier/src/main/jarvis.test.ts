import { describe, expect, it } from 'vitest'
import { jarvisKickoff, jarvisRole } from './jarvis.js'

describe('one Jarvis for every job', () => {
  it('gives every job the same tools, and its own skill', () => {
    const jobs = [
      { job: { kind: 'ticket', number: 7 } as const, skill: 'jarvis:ticket' },
      { job: { kind: 'release', id: 2 } as const, skill: 'jarvis:release' },
      { job: { kind: 'setup' } as const, skill: 'jarvis:foundation' },
      { job: { kind: 'factory' } as const, skill: 'jarvis:factory' },
      { job: { kind: 'discussion' } as const, skill: 'jarvis:brain' },
    ]
    for (const { job, skill } of jobs) {
      const r = jarvisRole({ projectName: 'Basta', job, hasFoundation: true })
      expect(r).toContain('You are Jarvis')
      expect(r).toContain('Basta')
      expect(r).toContain(skill)
      expect(r).toContain('jarvis:brain')
      for (const tool of ['board_read', 'ticket_create', 'ticket_start', 'ticket_pr', 'screen_open', 'notify', 'ticket_state', 'release_read', 'secret_set', 'ask']) expect(r).toContain(tool)
      expect(r).toContain('.jarvis/guardrails.md')
    }
    expect(jarvisRole({ projectName: 'Basta', job: { kind: 'ticket', number: 7 }, hasFoundation: true })).toContain('n°7')
  })

  it('without a foundation, says the project has no guardrails yet', () => {
    expect(jarvisRole({ projectName: 'Basta', job: { kind: 'discussion' }, hasFoundation: false })).toMatch(/hasn't written its guardrails yet/)
  })

  it('starts each job on its skill; a discussion waits for the person', () => {
    expect(jarvisKickoff({ kind: 'release', id: 3 }, 'Basta')).toContain('jarvis:release')
    expect(jarvisKickoff({ kind: 'setup' }, 'Basta')).toContain('jarvis:foundation')
    expect(jarvisKickoff({ kind: 'factory' }, 'Basta')).toContain('jarvis:factory')
    expect(jarvisKickoff({ kind: 'discussion' }, 'Basta')).toBe('')
  })
})
