// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { useChat } from './useChat'

afterEach(cleanup)

/** A conversation's records as Claude Code writes them, and what Jarvis's process says live. */
const you = (text: string, uuid: string): Record<string, unknown> => ({ type: 'user', uuid, message: { role: 'user', content: text } })
const ai = (text: string, uuid: string): Record<string, unknown> => ({ type: 'assistant', uuid, message: { role: 'assistant', content: [{ type: 'text', text }] } })
const writing = (text: string): Record<string, unknown> => ({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })

type Read = { records: Record<string, unknown>[]; busy: boolean }
let live: ((key: string, r: Record<string, unknown>) => void) | null = null
let reading: (key: string) => Promise<Read>

beforeEach(() => {
  live = null
  ;(window as unknown as { atelier: unknown }).atelier = {
    chat: {
      onRecord: (f: typeof live) => {
        live = f
        return () => void (live = null)
      },
      read: vi.fn((key: string) => reading(key)),
    },
  }
})

type Seen = ReturnType<typeof useChat>
function open(chatKey: string): { got: () => Seen; unmount: () => void; rerender: (key: string) => void } {
  let got: Seen | null = null
  const Probe = ({ k }: { k: string }): null => {
    got = useChat(k, '/p')
    return null
  }
  const r = render(<Probe k={chatKey} />)
  return { got: () => got!, unmount: r.unmount, rerender: (k) => r.rerender(<Probe k={k} />) }
}

/** A reading held until the test lets it through, to see what shows before it lands. */
function held(): { promise: Promise<Read>; land: (r: Read) => Promise<void> } {
  let land: (r: Read) => void = () => {}
  const promise = new Promise<Read>((ok) => (land = ok))
  return { promise, land: async (r) => act(async () => land(r)) }
}

describe('a conversation opened again', () => {
  it('shows at once as it was left, then the reading replaces it', async () => {
    reading = async () => ({ records: [you('salut', 'u1'), ai('bonjour', 'a1')], busy: false })
    const first = open('k-again')
    await waitFor(() => expect(first.got().loads).toBe(1))
    first.unmount()

    const next = held()
    reading = () => next.promise
    const again = open('k-again')
    // Before any reading: drawn from memory, a reading already for the thread, nothing animating in.
    expect(again.got().s.items.map((i) => i.kind)).toEqual(['you', 'ai'])
    expect(again.got().loads).toBe(1)
    expect(again.got().s.items.every((i) => again.got().known.has(i.id))).toBe(true)
    await next.land({ records: [you('salut', 'u1'), ai('bonjour', 'a1'), ai('et aussi', 'a2')], busy: false })
    await waitFor(() => expect(again.got().s.items).toHaveLength(3))
    // What the reading brought was there before this opening: it doesn't animate in either; a fresh reading isn't counted twice.
    expect(again.got().s.items.every((i) => again.got().known.has(i.id))).toBe(true)
    expect(again.got().loads).toBe(1)
  })

  it('never shows me writing in a conversation left while I was', async () => {
    reading = async () => ({ records: [you('salut', 'u1')], busy: true })
    const first = open('k-busy')
    await waitFor(() => expect(first.got().s.busy).toBe(true))
    await act(async () => {
      live?.('k-busy', writing('Je cherche'))
      await new Promise((ok) => requestAnimationFrame(() => ok(null)))
    })
    expect(first.got().s.streaming).toBe('Je cherche')
    first.unmount()

    const next = held()
    reading = () => next.promise
    const again = open('k-busy')
    expect(again.got().s.busy).toBe(false)
    expect(again.got().s.streaming).toBe('')
    await next.land({ records: [you('salut', 'u1'), ai('trouvé', 'a1')], busy: false })
    await waitFor(() => expect(again.got().s.items).toHaveLength(2))
    expect(again.got().s.busy).toBe(false)
  })

  it('shows another conversation given without being drawn again, and counts its reading', async () => {
    reading = async (key) => ({ records: [you(key === 'k-one' ? 'un' : 'deux', `u-${key}`)], busy: false })
    const two = open('k-two')
    await waitFor(() => expect(two.got().loads).toBe(1))
    two.unmount()
    const one = open('k-one')
    await waitFor(() => expect(one.got().loads).toBe(1))
    one.rerender('k-two')
    // At once the other one, from memory, never the last one's items for a render.
    expect(one.got().s.items.map((i) => (i.kind === 'you' ? i.text : ''))).toEqual(['deux'])
    await waitFor(() => expect(one.got().loads).toBe(2))
  })
})
