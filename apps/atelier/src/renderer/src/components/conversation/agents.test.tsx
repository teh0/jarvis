// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import type { ChatItem } from '../../../../shared/chat'
import type { Ctx } from './blocks'
import { AgentLine } from './agents'

afterEach(cleanup)
// No session behind it: its thread is not read.
beforeEach(() => {
  ;(window as unknown as { atelier: unknown }).atelier = { chat: {} }
})

/** A subagent back in a discussion: its type, what it was asked, its report. */
const agent = (type: string, description: string, result: string): Extract<ChatItem, { kind: 'agent' }> => ({
  kind: 'agent',
  id: 'a1',
  call: { id: 'call-1', name: 'Agent', input: { subagent_type: type, description }, status: 'done', result },
  items: [],
  progress: null,
})
const ctx: Ctx = { cwd: '/tmp/p', links: {}, chatKey: '', project: 'p' }
/** The words beside its task once back, without its count and its link. */
const saidBy = (item: Extract<ChatItem, { kind: 'agent' }>): string => {
  const { container } = render(<AgentLine item={item} ctx={ctx} />)
  return container.querySelector('[data-slot=agent-said]')?.textContent ?? ''
}

describe("a subagent's line once back, in the conversation", () => {
  it('says the line it declares for you, never its report in English', () => {
    const said = saidBy(agent('reviewer', 'Relire le hook', 'Status: done\n\n## Verdict\nShip it.\n\nFor the person: Le hook est propre, rien à reprendre.'))
    expect(said).toBe('Le hook est propre, rien à reprendre.')
  })
  it('without that line, says what its role did — its task is already said beside its name', () => {
    expect(saidBy(agent('planner', 'Planifier le bas de la liste', 'Status: done\n\n## The plan\n1. Count the items'))).toBe('A planifié')
    expect(saidBy(agent('reviewer', '', 'Status: done\n\n## What I did\n- Read the diff'))).toBe('A relu')
  })
  it("never says what Claude Code tells the session about a background launch: it is at work", () => {
    const launched = "Async agent launched successfully.\nagentId: a1aa15d4a12ee4951 (internal ID - do not mention to user. Use SendMessage with to: 'a1aa15d4a12ee4951' to continue this agent.)\noutput_file: /private/tmp/x/tasks/a1aa15d4a12ee4951.output"
    // Launched and not back: at work, never « A fini » nor Claude Code's words (Theo, 2026-12-11).
    const { container } = render(<AgentLine item={agent('researcher', 'Chercher les recettes', launched)} ctx={ctx} />)
    expect(container.textContent).not.toMatch(/Async|agentId|fini/)
    expect(container.textContent).toContain('Démarre')
  })
})
