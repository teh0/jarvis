// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import ChatThread from './thread'

afterEach(cleanup)

/** The Claude session behind the chat, as main says it: held until the test lets it through, or given at once. */
let session: (key: string) => Promise<string>
const sent = vi.fn()

/** Whatever else the thread asks main for: nothing to say (an empty list, awaited), nothing to listen to (its stop, called). */
const nothing = Object.assign(() => undefined, { then: (ok: (v: unknown[]) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve([]).then(ok, ko) })
const quiet = (): unknown => new Proxy(() => undefined, { get: (_t, name) => (name === 'then' ? undefined : quiet()), apply: () => nothing })

beforeEach(() => {
  localStorage.clear()
  sent.mockReset()
  const chat = { read: () => Promise.resolve({ records: [], busy: false }), onRecord: () => () => undefined, session: (key: string) => session(key), send: sent }
  ;(window as unknown as { atelier: unknown }).atelier = new Proxy({ chat, workflows: () => Promise.resolve(null) }, { get: (t, name) => (name in t ? t[name as keyof typeof t] : quiet()) })
})

/** A reading held until the test lets it through. */
function held(): { promise: Promise<string>; land: (s: string) => Promise<void> } {
  let land: (s: string) => void = () => {}
  const promise = new Promise<string>((ok) => (land = ok))
  return { promise, land: async (s) => act(async () => land(s)) }
}

let n = 0
/** A conversation opened: its thread, its box. */
async function open(chatKey: string): Promise<{ box: () => HTMLTextAreaElement; unmount: () => void }> {
  const r = render(<ChatThread key={`${chatKey}:${n++}`} chatKey={chatKey} project="/p" cwd="/p" folder="f" ask={null} onOpenInside={() => undefined} />)
  await act(async () => undefined)
  return { box: () => r.container.querySelector<HTMLTextAreaElement>('[data-composer]')!, unmount: r.unmount }
}
const type = (box: HTMLTextAreaElement, text: string): void => void fireEvent.change(box, { target: { value: text } })

describe("a conversation's draft", () => {
  it('is there at once when the conversation opens again, before its Claude session is read', async () => {
    session = () => Promise.resolve('A')
    const first = await open('k1')
    type(first.box(), 'mon message en cours')
    first.unmount()

    const later = held()
    session = () => later.promise
    const again = await open('k1')
    expect(again.box().value).toBe('mon message en cours')
    await later.land('A')
    expect(again.box().value).toBe('mon message en cours')
  })

  it('keeps what you type while its Claude session is still being read', async () => {
    session = () => Promise.resolve('A')
    const first = await open('k2')
    type(first.box(), 'brouillon d’avant')
    first.unmount()

    const later = held()
    session = () => later.promise
    const again = await open('k2')
    type(again.box(), 'tapé tout de suite')
    await later.land('A')
    expect(again.box().value).toBe('tapé tout de suite')
  })

  it('does not come back once sent, even written before its Claude session was known', async () => {
    const later = held()
    session = () => later.promise
    const first = await open('k3')
    type(first.box(), 'envoyé déjà')
    await later.land('A')
    fireEvent.keyDown(first.box(), { key: 'Enter' })
    expect(sent).toHaveBeenCalledWith('k3', 'envoyé déjà', [])
    first.unmount()

    session = () => Promise.resolve('A')
    const again = await open('k3')
    expect(again.box().value).toBe('')
  })

  it('stays when the Claude session behind the same conversation changes (a setup started again)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      let now = 'A'
      session = () => Promise.resolve(now)
      const thread = await open('setup:p')
      type(thread.box(), 'ma réponse au setup')
      // Its session ends, then another takes the same key: read again every 5 s.
      now = ''
      await act(async () => void vi.advanceTimersByTime(5000))
      now = 'B'
      await act(async () => void vi.advanceTimersByTime(5000))
      expect(thread.box().value).toBe('ma réponse au setup')
    } finally {
      vi.useRealTimers()
    }
  })
})
