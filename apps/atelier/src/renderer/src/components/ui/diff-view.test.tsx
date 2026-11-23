// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { DiffView, contentLines, editsAsDiff } from './diff-view'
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

  it('reads a file as it is: every line numbered, none folded, none tinted, a quiet bar where it changed, no count', () => {
    const text = Array.from({ length: 40 }, (_, i) => `ligne ${i + 1}`).join('\n') + '\n'
    const { container, queryByText } = render(<DiffView path="a.ts" lines={contentLines(text)} changed={{ added: [3], modified: [20] }} />)
    const rows = container.querySelectorAll('[data-at]')
    expect(rows).toHaveLength(40)
    expect(rows[39].textContent).toBe('40ligne 40')
    expect(queryByText(/inchangée/)).toBeNull()
    expect(container.querySelector('[data-kind="+"], [data-kind="-"]')).toBeNull()
    expect(container.querySelector('.bg-success\\/12')).toBeNull()
    expect(rows[2].querySelector('[data-bar]')?.getAttribute('data-bar')).toBe('added')
    expect(rows[19].querySelector('[data-bar]')?.getAttribute('data-bar')).toBe('modified')
    expect(rows[0].querySelector('[data-bar]')).toBeNull()
    expect(queryByText('+0')).toBeNull()
  })

  it('says where a file read as it is was cut', () => {
    const { getByText } = render(<DiffView path="a.ts" lines={contentLines('a\nb')} changed={{ added: [], modified: [] }} truncated />)
    expect(getByText(/Coupé après 2 lignes/)).toBeTruthy()
  })
})

describe('contentLines', () => {
  it('numbers a text as lines, its last newline closing the last line rather than opening one', () => {
    expect(contentLines('a\nb\n')).toEqual([
      { oldLine: 1, newLine: 1, kind: ' ', text: 'a' },
      { oldLine: 2, newLine: 2, kind: ' ', text: 'b' },
    ])
    expect(contentLines('')).toEqual([])
  })
})
