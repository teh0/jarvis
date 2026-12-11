import { describe, expect, it } from 'vitest'
import type { ChatItem } from '../../../../shared/chat'
import { agentWorking } from './agentModel'

const launched = (over: Partial<Extract<ChatItem, { kind: 'agent' }>> = {}): Extract<ChatItem, { kind: 'agent' }> => ({
  kind: 'agent',
  id: 'a1',
  call: { id: 'c1', name: 'Agent', input: { run_in_background: true }, status: 'done', result: 'Async agent launched successfully.' },
  items: [],
  progress: null,
  at: new Date().toISOString(),
  ...over,
})

describe('a subagent in the background, read again from its transcript', () => {
  it('is at work until it comes back, without the live events', () => {
    expect(agentWorking(launched())).toBe(true)
    expect(agentWorking(launched({ working: false }))).toBe(false)
  })
  it('is gone with its session when never heard of again for half a day', () => {
    expect(agentWorking(launched({ at: new Date(Date.now() - 13 * 3600_000).toISOString() }))).toBe(false)
  })
})
