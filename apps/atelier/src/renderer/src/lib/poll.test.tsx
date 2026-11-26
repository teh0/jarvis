// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { Shown } from '@/lib/shown'
import { poll, same, usePoll, useSteady } from './poll'

/** The window minimised or shown again, as the browser tells it. */
function windowShows(shows: boolean): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (shows ? 'visible' : 'hidden') })
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers()
  windowShows(true)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('same and useSteady', () => {
  it('tells readings apart by content, a Map by its entries', () => {
    expect(same({ a: [1, 2], m: new Map([['x', 1]]) }, { a: [1, 2], m: new Map([['x', 1]]) })).toBe(true)
    expect(same({ a: [1, 2] }, { a: [1, 3] })).toBe(false)
    expect(same(new Map([['x', 1]]), new Map([['x', 2]]))).toBe(false)
    expect(same(null, null)).toBe(true)
  })

  it('a reading of the same content keeps the value held and draws nothing; a different one replaces it', () => {
    let draws = 0
    let set: (v: { n: number }) => void = () => undefined
    const seen: { n: number }[] = []
    function Holder(): null {
      const [v, setV] = useSteady({ n: 1 })
      draws++
      set = setV
      seen.push(v)
      return null
    }
    render(<Holder />)
    act(() => set({ n: 1 }))
    expect(draws).toBe(1)
    act(() => set({ n: 2 }))
    expect(draws).toBe(2)
    expect(seen.at(-1)).toEqual({ n: 2 })
    const held = seen.at(-1)
    act(() => set({ n: 2 }))
    expect(seen.at(-1)).toBe(held)
  })
})

describe('poll', () => {
  it('reads now and every period while the window shows, nothing while it is hidden, at once when it shows again', () => {
    const read = vi.fn()
    const stop = poll(read, 1000)
    expect(read).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(3000)
    expect(read).toHaveBeenCalledTimes(4)
    windowShows(false)
    vi.advanceTimersByTime(10_000)
    expect(read).toHaveBeenCalledTimes(4)
    windowShows(true)
    expect(read).toHaveBeenCalledTimes(5)
    vi.advanceTimersByTime(1000)
    expect(read).toHaveBeenCalledTimes(6)
    stop()
    vi.advanceTimersByTime(5000)
    expect(read).toHaveBeenCalledTimes(6)
  })
})

describe('usePoll', () => {
  function Reader({ read }: { read: (alive: () => boolean) => void }): null {
    usePoll(read, 1000, [])
    return null
  }

  it('stops in a view kept behind the one on screen, and reads at once when it is shown again', () => {
    const read = vi.fn()
    const view = (on: boolean): React.JSX.Element => (
      <Shown.Provider value={on}>
        <Reader read={read} />
      </Shown.Provider>
    )
    const { rerender } = render(view(true))
    vi.advanceTimersByTime(2000)
    expect(read).toHaveBeenCalledTimes(3)
    act(() => rerender(view(false)))
    vi.advanceTimersByTime(10_000)
    expect(read).toHaveBeenCalledTimes(3)
    act(() => rerender(view(true)))
    expect(read).toHaveBeenCalledTimes(4)
  })

  it('an answer come back after the component left lands nowhere', () => {
    let alive: () => boolean = () => true
    const { unmount } = render(<Reader read={(a) => (alive = a)} />)
    expect(alive()).toBe(true)
    unmount()
    expect(alive()).toBe(false)
  })
})
