import { describe, expect, it } from 'vitest'
import { pageKeys } from './pageKeys'

describe("a session's keys for a page kept behind", () => {
  it('types what Playwright types, Enter submitting', () => {
    expect(pageKeys('Input.dispatchKeyEvent', { type: 'keyDown', key: 'a', text: 'a' })).toEqual([{ type: 'keyDown', keyCode: 'a' }, { type: 'char', keyCode: 'a' }])
    expect(pageKeys('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', text: '\r' })).toEqual([{ type: 'keyDown', keyCode: 'Enter' }, { type: 'char', keyCode: 'Enter' }])
    expect(pageKeys('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown' })).toEqual([{ type: 'keyUp', keyCode: 'Down' }])
  })

  it('keeps the modifiers, and writes a text character by character', () => {
    expect(pageKeys('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'a', modifiers: 4 })).toEqual([{ type: 'keyDown', keyCode: 'a', modifiers: ['meta'] }])
    expect(pageKeys('Input.insertText', { text: 'hé' })).toEqual([{ type: 'char', keyCode: 'h' }, { type: 'char', keyCode: 'é' }])
  })

  it("says nothing for what it can't say", () => {
    expect(pageKeys('Input.imeSetComposition', { text: 'x' })).toBeNull()
    expect(pageKeys('Input.dispatchKeyEvent', { type: 'keyDown' })).toBeNull()
  })
})
