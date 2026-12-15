import { describe, expect, it } from 'vitest'
import { chatOf } from '../../../../shared/chat'
import { agentWorking } from './agentModel'

describe('an agent launched in the background whose process died', () => {
  it('is no longer at work once a reading says its run ended, and no line is added to the thread', () => {
    const records = [
      { type: 'assistant', uuid: 'a1', timestamp: new Date().toISOString(), message: { content: [{ type: 'tool_use', id: 'call1', name: 'Agent', input: { description: 'Planifier', run_in_background: true } }] } },
      { type: 'user', uuid: 'u1', timestamp: new Date().toISOString(), message: { content: [{ type: 'tool_result', tool_use_id: 'call1', content: 'Async agent launched successfully.' }] } },
    ]
    const before = chatOf(records)
    expect(agentWorking(before.agents.get('call1')!)).toBe(true)
    const after = chatOf([...records, { type: 'system', subtype: 'task_notification', tool_use_id: 'call1', status: 'stopped', quiet: true }])
    const agent = after.agents.get('call1')!
    expect(agentWorking(agent)).toBe(false)
    expect(agent.cut).toBe(true)
    expect(after.items.filter((i) => i.kind === 'agentDone')).toHaveLength(0)
    // Done by its run's account: done, not cut.
    const done = chatOf([...records, { type: 'system', subtype: 'task_notification', tool_use_id: 'call1', status: 'done', quiet: true }]).agents.get('call1')!
    expect(agentWorking(done)).toBe(false)
    expect(done.cut).toBeUndefined()
  })
})
