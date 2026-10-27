// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { StateDot } from './state-dot'
import { Count, Pill } from './pill'
import { JarvisMark } from './jarvis-mark'
import { Avatar } from './avatar'
import { Progress, Steps } from './progress'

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

describe('Pill', () => {
  it('says its word on the ground of its tone, with the tone\'s dot when asked', () => {
    const { container, getByText } = render(<Pill tone="attention" dot>T'attend</Pill>)
    expect(getByText("T'attend").className).toContain('bg-warning/18')
    expect(container.querySelector('[data-state="attention"]')).not.toBeNull()
    expect(nonRoles(container)).toEqual([])
  })

  it('has no dot unless asked, nor on a plain tag', () => {
    const { container } = render(<><Pill tone="success">Recommandé</Pill><Pill tone="plain" dot>~/jarvis</Pill></>)
    expect(container.querySelector('[data-state]')).toBeNull()
    expect(nonRoles(container)).toEqual([])
  })
})

describe('Count', () => {
  it('shows nothing at zero, 99+ past 99 in red', () => {
    expect(render(<Count n={0} tone="alert" />).container.innerHTML).toBe('')
    const { getByText, container } = render(<Count n={120} tone="alert" />)
    expect(getByText('99+').className).toContain('bg-danger')
    expect(nonRoles(container)).toEqual([])
  })

  it('shows a quiet zero only when asked', () => {
    expect(render(<Count n={0} />).container.innerHTML).toBe('')
    expect(render(<Count n={0} zero />).container.textContent).toBe('0')
  })
})

describe('JarvisMark', () => {
  it('draws the app icon at its size, five squares, in roles only', () => {
    const { container } = render(<JarvisMark size={40} />)
    const svg = container.querySelector('svg') as SVGElement
    expect(svg.getAttribute('width')).toBe('40')
    expect(svg.querySelectorAll('.jarvis-mark-square')).toHaveLength(5)
    expect(svg.hasAttribute('data-working')).toBe(false)
    expect(nonRoles(container)).toEqual([])
  })

  it('breathes while working, and two marks never share their gradients', () => {
    const { container } = render(<><JarvisMark size={20} working /><JarvisMark size={20} /></>)
    const [a, b] = container.querySelectorAll('svg')
    expect(a.hasAttribute('data-working')).toBe(true)
    expect(a.querySelector('linearGradient')?.id).not.toBe(b.querySelector('linearGradient')?.id)
  })
})

describe('Avatar', () => {
  it('shows the picture, then the initial when it fails to load', () => {
    const { container } = render(<Avatar name="theo" src="https://github.com/theo.png" size={40} />)
    const img = container.querySelector('img') as HTMLImageElement
    expect(img).not.toBeNull()
    fireEvent.error(img)
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toBe('T')
    expect(nonRoles(container)).toEqual([])
  })

  it('paints an agent\'s disc in its colour role, the initial sized to the disc', () => {
    const { container } = render(<Avatar name="Chercheur" color="var(--series-2)" size={40} />)
    const disc = container.firstElementChild as HTMLElement
    expect(disc.style.width).toBe('40px')
    expect(disc.style.fontSize).toBe('17px')
    expect(disc.textContent).toBe('C')
    expect(nonRoles(container)).toEqual([])
  })
})

describe('Progress', () => {
  it('fills its share in its tone, never past the end', () => {
    const { container } = render(<Progress value={140} tone="attention" />)
    const fill = container.querySelector('i') as HTMLElement
    expect(fill.style.width).toBe('100%')
    expect(fill.className).toContain('bg-warning')
    expect(nonRoles(container)).toEqual([])
  })

  it('stacks its parts and leaves out the empty ones', () => {
    const { container } = render(<Progress parts={[{ value: 50, tone: 'success' }, { value: 0, tone: 'danger' }, { value: 25, tone: 'active' }]} />)
    expect([...container.querySelectorAll('i')].map((i) => i.style.width)).toEqual(['50%', '25%'])
    expect(nonRoles(container)).toEqual([])
  })
})

describe('Steps', () => {
  it('cuts the line in one segment per step, in its state', () => {
    const { container } = render(<Steps steps={['done', 'active', 'todo']} />)
    expect([...container.querySelectorAll('i')].map((i) => i.dataset.state)).toEqual(['done', 'active', 'todo'])
    expect(nonRoles(container)).toEqual([])
  })
})
