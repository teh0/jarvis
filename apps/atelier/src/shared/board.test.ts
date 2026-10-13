import { describe, expect, it } from 'vitest'
import { lifeBoardState } from './board.js'

describe('lifeBoardState: a ticket carried by jarvis:ticket says where it is', () => {
  it('the declared state gives the column; a question waits on you first', () => {
    expect(lifeBoardState('', false)).toBe('inProgress')
    expect(lifeBoardState('working', false)).toBe('inProgress')
    expect(lifeBoardState('to_test', false)).toBe('toReview')
    expect(lifeBoardState('ready', false)).toBe('toReview')
    expect(lifeBoardState('waiting', false)).toBe('waitingOnYou')
    expect(lifeBoardState('to_test', true)).toBe('waitingOnYou')
  })
})
