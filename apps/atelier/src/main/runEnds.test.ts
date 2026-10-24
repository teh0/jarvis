import { describe, expect, it } from 'vitest'
import { runEndOf } from './runEnds.js'

const started = { type: 'system', subtype: 'task_started', task_id: 'a8bca0399dab5f137', tool_use_id: 'toolu_013iBDqor5G3EZCGAmf5K5WN', description: 'Plan APP-35' }

describe('the end of a mission agent, from the SDK', () => {
  it('closes an agent stopped in the background the moment it is killed, before any notification', () => {
    const calls = new Map<string, string>()
    expect(runEndOf(started, calls)).toBeNull()
    expect(runEndOf({ type: 'system', subtype: 'task_updated', task_id: 'a8bca0399dab5f137', patch: { status: 'killed', end_time: 1 } }, calls)).toEqual({
      call: 'toolu_013iBDqor5G3EZCGAmf5K5WN',
      outcome: 'stopped',
    })
  })

  it('closes a failed one as failed', () => {
    const calls = new Map([['t1', 'toolu_1']])
    expect(runEndOf({ type: 'system', subtype: 'task_updated', task_id: 't1', patch: { status: 'failed' } }, calls)).toEqual({ call: 'toolu_1', outcome: 'failed' })
  })

  it('leaves a completed one to its answer, which carries its Status line', () => {
    const calls = new Map([['t1', 'toolu_1']])
    expect(runEndOf({ type: 'system', subtype: 'task_updated', task_id: 't1', patch: { status: 'completed' } }, calls)).toBeNull()
    expect(runEndOf({ type: 'system', subtype: 'task_updated', task_id: 't1', patch: { is_backgrounded: true } }, calls)).toBeNull()
  })

  it('ignores a task it never saw start (a command, another process)', () => {
    expect(runEndOf({ type: 'system', subtype: 'task_updated', task_id: 'b9', patch: { status: 'killed' } }, new Map())).toBeNull()
  })

  it('reads the notification, whatever its status', () => {
    const calls = new Map<string, string>()
    const note = (status: string) => runEndOf({ type: 'system', subtype: 'task_notification', task_id: 'x', tool_use_id: 'toolu_9', status }, calls)
    expect(note('stopped')).toEqual({ call: 'toolu_9', outcome: 'stopped' })
    expect(note('failed')).toEqual({ call: 'toolu_9', outcome: 'failed' })
    expect(note('completed')).toEqual({ call: 'toolu_9', outcome: 'done' })
  })

  it('says nothing of other messages', () => {
    expect(runEndOf({ type: 'assistant', message: {} }, new Map())).toBeNull()
    expect(runEndOf({ type: 'system', subtype: 'init' }, new Map())).toBeNull()
    expect(runEndOf(null, new Map())).toBeNull()
  })
})
