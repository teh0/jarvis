// @vitest-environment happy-dom
// The agents at work at the thread's foot (Theo, 2026-12-04: « réserver un encart en bas du chat… pour montrer les agents en cours »).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { chatOf, type ChatItem, type ChatState } from '../../../../shared/chat'
import { navigation } from '@/lib/navigation'
import type { Ctx } from './blocks'
import { AgentsAtWork } from './agentsAtWork'
import { workingAgents } from './teamModel'

afterEach(cleanup)
beforeEach(() => {
  ;(window as unknown as { atelier: unknown }).atelier = { chat: {} }
})

const agent = (id: string, description: string, working: boolean): Extract<ChatItem, { kind: 'agent' }> => ({
  kind: 'agent',
  id,
  call: { id, name: 'Agent', input: { subagent_type: 'jarvis:implementer', description }, status: working ? 'running' : 'done', result: working ? '' : 'Status: done' },
  items: [],
  progress: null,
})
/** A conversation whose agents are these, the ones at work and the ones back. */
const withAgents = (...agents: Extract<ChatItem, { kind: 'agent' }>[]): ChatState => {
  const s = chatOf([])
  for (const a of agents) {
    s.items.push(a)
    s.agents.set(a.id, a)
  }
  return s
}
const ctx: Ctx = { cwd: '/p', links: {}, chatKey: 'k', project: '/p' }
const strip = (c: HTMLElement): HTMLElement | null => c.querySelector('[data-agents-at-work]')

describe('the agents at work above the box', () => {
  it('reads the agents still at work, in the background too, never the ones back', () => {
    const back = { ...agent('b', 'Relire', false) }
    const away = { ...agent('c', 'Coder la suite', false), working: true }
    expect(workingAgents(withAgents(agent('a', 'Écrire les tests', true), back, away)).map((a) => a.id)).toEqual(['a', 'c'])
  })

  it('shows nothing when no agent works', () => {
    const { container } = render(<AgentsAtWork s={withAgents(agent('b', 'Relire', false))} ctx={ctx} />)
    expect(strip(container)).toBeNull()
    expect(container.textContent).not.toContain('Relire')
  })

  it('shows a row per agent at work, three at most and « +N agents »', () => {
    const s = withAgents(agent('a', 'Tâche A', true), agent('b', 'Tâche B', false), agent('c', 'Tâche C', true), agent('d', 'Tâche D', true), agent('e', 'Tâche E', true), agent('f', 'Tâche F', true))
    const { container } = render(<AgentsAtWork s={s} ctx={ctx} />)
    expect(strip(container)).toBeTruthy()
    expect(['Tâche A', 'Tâche C', 'Tâche D'].every((x) => container.textContent?.includes(x))).toBe(true)
    expect(container.textContent).not.toContain('Tâche B')
    expect(container.textContent).not.toContain('Tâche E')
    expect(container.textContent).toContain('+2 agents')
  })

  it('opens the thread of the agent clicked', () => {
    const openAgent = vi.fn()
    navigation.current = { openAgent } as unknown as typeof navigation.current
    const { getByText } = render(<AgentsAtWork s={withAgents(agent('a', 'Écrire les tests', true))} ctx={ctx} />)
    fireEvent.click(getByText('Écrire les tests'))
    expect(openAgent).toHaveBeenCalledWith(expect.objectContaining({ callId: 'a', task: 'Écrire les tests', chatKey: 'k' }))
  })
})
