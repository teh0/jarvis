import { describe, expect, it } from 'vitest'
import type { PaneView } from './parts'
import { canStep, NO_HISTORY, step, stepOfKey, visit, type PaneHistory } from './paneHistory'

const seen = (...views: PaneView[]): PaneHistory => views.reduce(visit, NO_HISTORY)

describe("a mission's panel history", () => {
  it('goes back and forward through the views opened, as a browser', () => {
    const h = seen('tickets', 'feed', 'gallery')
    expect(canStep(h, 1)).toBe(false)
    const back = step(step(h, -1), -1)
    expect(back.stack[back.at]).toBe('tickets')
    expect(canStep(back, -1)).toBe(false)
    expect(step(back, -1)).toBe(back)
    const fwd = step(back, 1)
    expect(fwd.stack[fwd.at]).toBe('feed')
  })

  it('drops the views ahead when another opens after going back, and never stacks the same view twice', () => {
    const h = visit(step(seen('tickets', 'feed', 'gallery'), -1), 'note')
    expect(h.stack).toEqual(['tickets', 'feed', 'note'])
    expect(canStep(h, 1)).toBe(false)
    expect(visit(h, 'note')).toBe(h)
  })

  it('keeps the last thirty', () => {
    const many = Array.from({ length: 40 }, (_, k): PaneView => (k % 2 ? 'feed' : 'tickets'))
    expect(seen(...many).stack).toHaveLength(30)
  })

  it('reads ⌘[ and ⌘] from the keys themselves, nothing else', () => {
    const key = (code: string, over = {}) => ({ code, metaKey: true, ctrlKey: false, altKey: false, shiftKey: false, ...over })
    expect(stepOfKey(key('BracketLeft'))).toBe(-1)
    expect(stepOfKey(key('BracketRight'))).toBe(1)
    expect(stepOfKey(key('BracketLeft', { metaKey: false }))).toBeUndefined()
    expect(stepOfKey(key('BracketLeft', { shiftKey: true }))).toBeUndefined()
    expect(stepOfKey(key('KeyA'))).toBeUndefined()
  })
})
