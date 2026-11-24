import { describe, expect, it } from 'vitest'
import { freshWaiting } from './waitingToasts'

const q = (asks: string, mission = 'm1') => ({ kind: 'question' as const, mission, project: '/p', session: 's', label: 'Mission', projectName: 'P', detail: '', asks })

describe('freshWaiting', () => {
  it('tells nothing of what already waited when Jarvis opened', () => {
    expect(freshWaiting(null, [q('a')]).fresh).toEqual([])
  })

  it('tells a question that drops out a moment only once', () => {
    let s = freshWaiting(null, []).told
    const first = freshWaiting(s, [q('a')])
    expect(first.fresh).toHaveLength(1)
    s = freshWaiting(first.told, []).told
    expect(freshWaiting(s, [q('a')]).fresh).toEqual([])
  })

  it('tells a new question of the same mission', () => {
    const s = freshWaiting(freshWaiting(null, []).told, [q('a')]).told
    expect(freshWaiting(s, [q('b')]).fresh).toHaveLength(1)
  })
})
