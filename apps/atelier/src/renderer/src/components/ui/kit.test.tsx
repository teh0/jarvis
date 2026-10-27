// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { StateDot } from './state-dot'

afterEach(cleanup)

const PALETTE = /^(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+$|^(?:black|white)$/
const COLOUR_UTILITY = /^(?:bg|text|border(?:-[trblxy])?|ring|fill|stroke|outline|divide|from|to|via|shadow|decoration|accent|caret)-(.+)$/

/** Every colour a piece paints that is not a role: Tailwind's palette, an arbitrary value, a colour written in a style. */
function nonRoles(root: Element): string[] {
  const found: string[] = []
  for (const el of [root, ...root.querySelectorAll('*')]) {
    for (const token of (el.getAttribute('class') ?? '').split(/\s+/)) {
      const utility = token.split(':').at(-1)?.replace(/^!/, '').replace(/\/\d+$/, '') ?? ''
      const m = COLOUR_UTILITY.exec(utility)
      if (m && (PALETTE.test(m[1]) || /^\[(?:#|rgb|hsl|oklch|oklab|color-mix|var\()/.test(m[1]))) found.push(token)
    }
    const style = el.getAttribute('style') ?? ''
    for (const [, value] of style.matchAll(/(?:color|background|fill|stroke)[\w-]*:\s*([^;]+)/g)) if (!/^var\(--[\w-]+\)$/.test(value.trim())) found.push(value.trim())
  }
  return found
}

describe('StateDot', () => {
  it('draws a dot of its state, hidden from screen readers, in roles only', () => {
    const { container } = render(<StateDot state="attention" size="md" />)
    const dot = container.firstElementChild as HTMLElement
    expect(dot.getAttribute('aria-hidden')).toBe('true')
    expect(dot.className).toContain('bg-warning')
    expect(dot.className).toContain('size-2')
    expect(nonRoles(container)).toEqual([])
  })

  it('pulses only when asked', () => {
    const { container, rerender } = render(<StateDot state="active" />)
    expect(container.innerHTML).not.toContain('animate-pulse')
    rerender(<StateDot state="active" pulse />)
    expect(container.innerHTML).toContain('animate-pulse')
  })
})
