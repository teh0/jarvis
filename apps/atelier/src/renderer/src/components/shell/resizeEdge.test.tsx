// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { ResizeEdge } from './sidePanel'

afterEach(cleanup)

const rect = (left: number, width: number): DOMRect => ({ x: left, y: 0, left, top: 0, right: left + width, bottom: 800, width, height: 800, toJSON: () => ({}) }) as DOMRect

/** The shell's layout: a window-wide row, a `display: contents` wrapper (0 wide), the panel at its right end. */
function mount(onWidth: (px: number) => void, onReset?: () => void): HTMLElement {
  const { getByRole } = render(
    <div data-box="row">
      <div data-box="contents">
        <aside data-box="aside">
          <ResizeEdge onWidth={onWidth} onReset={onReset} />
        </aside>
      </div>
    </div>,
  )
  const edge = getByRole('separator')
  const sizes: Record<string, DOMRect> = { row: rect(0, 1000), contents: rect(0, 0), aside: rect(600, 400) }
  for (const el of document.querySelectorAll<HTMLElement>('[data-box]')) el.getBoundingClientRect = () => sizes[el.dataset.box!]
  edge.setPointerCapture = () => {}
  return edge
}

describe('ResizeEdge', () => {
  it('follows the pointer even when the panel sits in a display: contents wrapper', () => {
    const onWidth = vi.fn()
    const edge = mount(onWidth)
    fireEvent.pointerDown(edge, { pointerId: 1, clientX: 600 })
    fireEvent.pointerMove(edge, { pointerId: 1, clientX: 500 })
    expect(onWidth).toHaveBeenLastCalledWith(500)
  })

  it('never gives a width under 320 nor over 80 % of the row', () => {
    const onWidth = vi.fn()
    const edge = mount(onWidth)
    fireEvent.pointerDown(edge, { pointerId: 1, clientX: 600 })
    fireEvent.pointerMove(edge, { pointerId: 1, clientX: 990 })
    expect(onWidth).toHaveBeenLastCalledWith(320)
    fireEvent.pointerMove(edge, { pointerId: 1, clientX: 0 })
    expect(onWidth).toHaveBeenLastCalledWith(800)
  })

  it('goes back to its own width on a double click', () => {
    const onReset = vi.fn()
    fireEvent.doubleClick(mount(vi.fn(), onReset))
    expect(onReset).toHaveBeenCalledOnce()
  })
})
