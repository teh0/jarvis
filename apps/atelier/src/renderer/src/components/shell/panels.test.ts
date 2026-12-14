// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { ownerOf, usePanels } from './panels'

afterEach(cleanup)

const device = { kind: 'device' as const, url: 'http://127.0.0.1:3100/a' }

describe("each conversation's right-hand panel", () => {
  it("shows a session's device beside its own conversation only, kept alive behind another", () => {
    const { result, rerender } = renderHook(({ owner }) => usePanels(owner), { initialProps: { owner: 'b' } })
    act(() => result.current.setFor('a', device))
    // Project B's conversation on screen: A's simulator isn't shown there, but drawn behind for its session.
    expect(result.current.panel).toBeNull()
    expect(result.current.drawn).toEqual([expect.objectContaining({ owner: 'a', on: false })])
    rerender({ owner: 'a' })
    expect(result.current.panel).toEqual(device)
    const id = result.current.drawn[0].id
    rerender({ owner: '' })
    expect(result.current.panel).toBeNull()
    // The same one, never drawn anew: its stream doesn't start again.
    expect(result.current.drawn[0].id).toBe(id)
  })

  it('carries a fresh discussion’s panel into the conversation it becomes', () => {
    const fresh = ownerOf({ kind: 'new', project: '/p', n: 1 })
    const { result, rerender } = renderHook(({ owner }) => usePanels(owner), { initialProps: { owner: fresh } })
    act(() => result.current.set({ kind: 'page', url: 'https://example.com', project: '/p' }))
    act(() => result.current.carry(fresh, 's1'))
    rerender({ owner: ownerOf({ kind: 'channel', project: '/p', session: 's1' }) })
    expect(result.current.panel).toEqual(expect.objectContaining({ url: 'https://example.com' }))
  })
})
