// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { SelectionPlate } from './selection-plate'

afterEach(cleanup)

const List = ({ at }: { at: number }): React.JSX.Element => (
  <div className="relative isolate">
    <SelectionPlate />
    {[0, 1, 2].map((i) => (
      <button key={i} aria-current={i === at ? 'page' : undefined}>
        {i}
      </button>
    ))}
  </div>
)

describe('SelectionPlate', () => {
  it('lies under the chosen row, which drops its own ground, and goes with the choice', async () => {
    const { container, rerender } = render(<List at={0} />)
    const rows = [...container.querySelectorAll('button')]
    expect(rows[0].hasAttribute('data-plated')).toBe(true)
    rerender(<List at={2} />)
    // Watched: the change lands on the next frame.
    await act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))))
    expect(rows.map((r) => r.hasAttribute('data-plated'))).toEqual([false, false, true])
  })

  it('hides when nothing is chosen, and lets go of its row as it leaves', async () => {
    const { container, rerender, unmount } = render(<List at={1} />)
    const plate = container.querySelector('[data-slot=selection-plate]') as HTMLElement
    rerender(<List at={-1} />)
    await act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))))
    expect(plate.style.opacity).toBe('0')
    rerender(<List at={1} />)
    await act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))))
    const row = container.querySelectorAll('button')[1]
    expect(row.hasAttribute('data-plated')).toBe(true)
    unmount()
    expect(row.hasAttribute('data-plated')).toBe(false)
  })
})
