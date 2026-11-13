import { describe, expect, it } from 'vitest'
import { firstDrawn } from './older'

const groups = (n: number, unread = -1) => Array.from({ length: n }, (_, k) => ({ unread: k === unread }))

describe('the groups of a thread drawn at first', () => {
  it('draws the last ones, all of them with no limit or when there are fewer', () => {
    expect(firstDrawn(groups(100), 40)).toBe(60)
    expect(firstDrawn(groups(100), undefined)).toBe(0)
    expect(firstDrawn(groups(10), 40)).toBe(0)
  })

  it('starts at the New line when it is further up, the thread opening on it', () => {
    expect(firstDrawn(groups(100, 20), 40)).toBe(20)
    expect(firstDrawn(groups(100, 90), 40)).toBe(60)
  })
})
