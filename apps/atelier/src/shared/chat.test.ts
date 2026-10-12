import { describe, expect, it } from 'vitest'
import { chatItems } from './chat'

const j = (o: unknown): string => JSON.stringify(o)
const user = (text: unknown, extra = {}): string => j({ type: 'user', uuid: 'u1', timestamp: 't', message: { role: 'user', content: text }, ...extra })
const assistant = (id: string, content: unknown[]): string => j({ type: 'assistant', uuid: `x-${id}`, timestamp: 't', message: { id, role: 'assistant', content } })

describe('the conversation', () => {
  it('keeps what the person typed and what the AI answered, in order', () => {
    const items = chatItems(
      [
        user('Pourquoi le coupon retire des centimes ?'),
        assistant('m1', [{ type: 'text', text: 'Je regarde.' }]),
        assistant('m1', [{ type: 'tool_use', id: 'r1', name: 'Read', input: { file_path: '/repo/cart.js' } }]),
        user([{ type: 'tool_result', tool_use_id: 'r1', content: 'code' }]),
        assistant('m2', [{ type: 'text', text: 'Le coupon est soustrait tel quel.' }]),
      ],
      '/repo',
    )
    expect(items.map((i) => (i.kind === 'action' ? `${i.activity.verb} ${i.activity.target}` : `${i.kind}: ${i.text}`))).toEqual([
      'user: Pourquoi le coupon retire des centimes ?',
      'assistant: Je regarde.',
      'read cart.js',
      'assistant: Le coupon est soustrait tel quel.',
    ])
  })

  it("joins one answer written over several lines", () => {
    const items = chatItems([assistant('m1', [{ type: 'text', text: 'Un.' }]), assistant('m1', [{ type: 'text', text: 'Deux.' }])], '/r')
    expect(items).toEqual([expect.objectContaining({ kind: 'assistant', text: 'Un.\n\nDeux.' })])
  })

  it('leaves out what nobody typed: reminders, commands, subagents, meta lines', () => {
    const items = chatItems(
      [
        user('<system-reminder>x</system-reminder>'),
        user('<command-name>/clear</command-name>'),
        user('hello', { isMeta: true }),
        j({ type: 'assistant', isSidechain: true, message: { id: 's', content: [{ type: 'text', text: 'sub' }] } }),
        'not json',
      ],
      '/r',
    )
    expect(items).toEqual([])
  })

  it("says Jarvis's own tools in the person's words", () => {
    const items = chatItems(
      [assistant('m', [{ type: 'tool_use', id: 'c', name: 'mcp__atelier__ticket_create', input: { body: '# Coupon en pourcentage\n\nLe coupon…', type: 'bug' } }])],
      '/r',
    )
    expect(items).toEqual([expect.objectContaining({ kind: 'action', activity: { id: 'c', verb: 'ticket', target: 'Coupon en pourcentage' } })])
  })
})
