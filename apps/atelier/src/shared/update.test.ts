import { describe, expect, it } from 'vitest'
import { newer } from './update'

describe('newer', () => {
  it('compares versions number by number, a dev build counting as its base', () => {
    expect(newer('1.2.10', '1.2.9')).toBe(true)
    expect(newer('1.2.9', '1.2.10')).toBe(false)
    expect(newer('1.1.0', '1.1.0-dev')).toBe(false)
    expect(newer('2.0', '1.9.9')).toBe(true)
  })
})
