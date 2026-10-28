// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { DiffView, editsAsDiff } from './diff-view'
import { parseDiff } from '@/lib/diff'

afterEach(cleanup)

describe('DiffView', () => {
  it('heads with the path and its count, tints added and removed lines, numbers them, and parts two hunks with a quiet row', () => {
    const text = ['@@ -1,2 +1,2 @@', ' un', '-deux', '+trois', '@@ -40,1 +40,2 @@ function x', ' quarante', '+quarante et un'].join('\n')
    const { container, getByText } = render(<DiffView path="src/lib/a.ts" lines={parseDiff(text)} />)
    expect(getByText('src/lib/')).toBeTruthy()
    expect(getByText('a.ts').parentElement?.className).toContain('font-mono')
    expect(getByText('+2')).toBeTruthy()
    expect(getByText('−1')).toBeTruthy()
    expect(container.querySelector('[data-kind="+"]')?.className).toContain('bg-success/12')
    expect(container.querySelector('[data-kind="-"]')?.className).toContain('bg-danger/12')
    expect(container.querySelector('[data-kind="+"]')?.textContent).toContain('2trois')
    const gaps = container.querySelectorAll('[data-slot=diff-gap]')
    expect(gaps).toHaveLength(1)
    expect(gaps[0].textContent).toBe('⋯ function x')
  })

  it('reads a new file as itself, untinted, and edits as unnumbered hunks', () => {
    const { container, getByText, rerender } = render(<DiffView path="neuf.ts" lines={parseDiff('@@ -0,0 +1,2 @@\n+a\n+b')} />)
    expect(getByText('Nouveau fichier')).toBeTruthy()
    expect(container.querySelector('[data-kind="+"]')?.className).not.toContain('bg-success')
    rerender(<DiffView path="a.ts" lines={editsAsDiff([[{ sign: '-', text: 'x' }, { sign: '+', text: 'y' }], [{ sign: '+', text: 'z' }]])} />)
    expect(container.querySelectorAll('[data-slot=diff-gap]')).toHaveLength(1)
    expect(container.querySelector('[data-kind="-"]')?.textContent).toBe('x')
  })
})
