import { describe, expect, it } from 'vitest'
import { cn } from './cn'

describe('cn', () => {
  it('knows a named size as a size: the later one wins over the kit’s', () => {
    expect(cn('sm:max-w-lg', 'sm:max-w-dialog-lg')).toBe('sm:max-w-dialog-lg')
    expect(cn('w-72', 'w-menu')).toBe('w-menu')
    expect(cn('h-9', 'h-row-md')).toBe('h-row-md')
    expect(cn('pb-2', 'pb-user-bar-clear')).toBe('pb-user-bar-clear')
  })
})
