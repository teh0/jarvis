// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { paneOfKey } from './page'

/** A key as the window hears it: no modifier unless given. */
const key = (over: Partial<KeyboardEvent>): Pick<KeyboardEvent, 'code' | 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'> => ({ code: '', key: '', metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...over })

describe("a mission's panel from the keyboard", () => {
  it('opens a view by its place with ⌘ and a digit, read from the key whatever the layout, and closes it again', () => {
    // A French keyboard gives « & » and « é » without ⇧: the key's place is what counts.
    expect(paneOfKey(key({ code: 'Digit1', key: '&', metaKey: true }), null)).toBe('tickets')
    expect(paneOfKey(key({ code: 'Digit2', key: 'é', metaKey: true }), 'tickets')).toBe('feed')
    expect(paneOfKey(key({ code: 'Numpad5', key: '5', ctrlKey: true }), null)).toBe('gallery')
    expect(paneOfKey(key({ code: 'Digit6', key: '§', metaKey: true }), null)).toBe('files')
    expect(paneOfKey(key({ code: 'Digit1', key: '&', metaKey: true }), 'tickets')).toBeNull()
    expect(paneOfKey(key({ code: 'Digit9', key: 'ç', metaKey: true }), null)).toBeUndefined()
  })

  it('steps to the next and the previous view, round, with ⌥⌘ and the arrows or ⌃Tab', () => {
    expect(paneOfKey(key({ key: 'ArrowRight', metaKey: true, altKey: true }), 'tickets')).toBe('feed')
    expect(paneOfKey(key({ key: 'ArrowLeft', metaKey: true, altKey: true }), 'tickets')).toBe('files')
    expect(paneOfKey(key({ key: 'Tab', ctrlKey: true }), 'gallery')).toBe('files')
    expect(paneOfKey(key({ key: 'Tab', ctrlKey: true }), 'files')).toBe('tickets')
    expect(paneOfKey(key({ key: 'Tab', ctrlKey: true, shiftKey: true }), 'feed')).toBe('tickets')
    // None open: the first going forward, the last going back.
    expect(paneOfKey(key({ key: 'Tab', ctrlKey: true }), null)).toBe('tickets')
    expect(paneOfKey(key({ key: 'ArrowLeft', metaKey: true, altKey: true }), null)).toBe('files')
  })

  it("leaves every other key alone, the composer's arrows and digits included", () => {
    expect(paneOfKey(key({ code: 'Digit1', key: '1' }), null)).toBeUndefined()
    expect(paneOfKey(key({ key: 'ArrowRight', metaKey: true }), null)).toBeUndefined()
    expect(paneOfKey(key({ code: 'Digit1', key: '1', metaKey: true, altKey: true }), null)).toBeUndefined()
  })
})
