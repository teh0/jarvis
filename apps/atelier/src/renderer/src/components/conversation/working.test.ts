import { describe, expect, it } from 'vitest'
import { chatOf, type ChatState, type ToolCall } from '../../../../shared/chat'
import { workOf } from './working'

const busy = (more: Partial<ChatState> = {}): ChatState => ({ ...chatOf([]), busy: true, ...more })
const running = (name: string, input: Record<string, unknown>): ChatState => {
  const s = busy()
  const c: ToolCall = { id: 'c1', name, input, status: 'running', result: '' }
  s.calls.set(c.id, c)
  return s
}

describe('workOf', () => {
  it('says nothing at rest', () => expect(workOf(chatOf([]), '/p')).toBeNull())
  it('thinks before anything comes, writes while words come', () => {
    expect(workOf(busy(), '/p')).toMatchObject({ kind: 'thinking', said: 'Je réfléchis…', detail: '' })
    expect(workOf(busy({ streaming: 'Bon' }), '/p')).toMatchObject({ kind: 'writing', said: 'J’écris…' })
  })
  it('says the call at work in the first person, its target under it', () => {
    expect(workOf(running('Read', { file_path: '/p/src/a.ts' }), '/p')).toMatchObject({ kind: 'read', said: 'Je lis…', detail: 'src/a.ts' })
    expect(workOf(running('Bash', { command: 'pnpm test' }), '/p')).toMatchObject({ kind: 'bash', detail: 'pnpm test' })
  })
  it('says a done call no more', () => {
    const s = running('Read', { file_path: '/p/a.ts' })
    for (const c of s.calls.values()) c.status = 'done'
    expect(workOf(s, '/p')?.kind).toBe('thinking')
  })
  it('speaks in a subagent’s name in its thread', () => expect(workOf(running('Grep', { pattern: 'x' }), '/p', 'le Chercheur')).toMatchObject({ kind: 'search', said: 'Le Chercheur travaille…' }))
})
