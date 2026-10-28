// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { DropOverlay } from './drop-overlay'

afterEach(cleanup)

/** A drag's data as the browser gives it: its kinds, and the files it carries. */
const carrying = (files: File[], types = files.length > 0 ? ['Files'] : ['text/plain']): { dataTransfer: Partial<DataTransfer> } => ({ dataTransfer: { types, files: files as unknown as FileList, dropEffect: 'none' } })

const setup = (onFiles = vi.fn()) => {
  const view = render(
    <DropOverlay onFiles={onFiles} title="Dépose pour joindre" hint="à ton message dans #essai" note="Images, PDF, code">
      <div data-testid="feed"><p data-testid="child">Un message</p></div>
    </DropOverlay>,
  )
  const overlay = view.container.querySelector('[data-slot=drop-overlay] > [data-state]') as HTMLElement
  return { ...view, overlay, onFiles, zone: view.container.firstElementChild as HTMLElement }
}

describe('DropOverlay', () => {
  it('shows over the whole pane while files are dragged on it, and does not blink across its children', () => {
    const { overlay, zone, getByTestId, getByRole } = setup()
    const file = new File(['x'], 'notes.pdf', { type: 'application/pdf' })
    expect(overlay.dataset.state).toBe('closed')
    fireEvent.dragEnter(zone, carrying([file]))
    expect(overlay.dataset.state).toBe('open')
    expect(getByRole('status').textContent).toContain('Dépose pour joindre')
    // Into a child and out of it: one enter more, one leave more, still open.
    fireEvent.dragEnter(getByTestId('child'), carrying([file]))
    fireEvent.dragLeave(getByTestId('child'), carrying([file]))
    expect(overlay.dataset.state).toBe('open')
    fireEvent.dragLeave(zone, carrying([file]))
    expect(overlay.dataset.state).toBe('closed')
  })

  it('hands the dropped files over and hides', () => {
    const { overlay, zone, onFiles } = setup()
    const file = new File(['x'], 'capture.png', { type: 'image/png' })
    fireEvent.dragEnter(zone, carrying([file]))
    fireEvent.drop(zone, carrying([file]))
    expect(onFiles).toHaveBeenCalledWith([file])
    expect(overlay.dataset.state).toBe('closed')
  })

  it('leaves a text or a link dragged alone, and hides on Escape', () => {
    const { overlay, zone, onFiles } = setup()
    fireEvent.dragEnter(zone, carrying([]))
    expect(overlay.dataset.state).toBe('closed')
    fireEvent.drop(zone, carrying([]))
    expect(onFiles).not.toHaveBeenCalled()
    fireEvent.dragEnter(zone, carrying([new File(['x'], 'a.txt')]))
    expect(overlay.dataset.state).toBe('open')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(overlay.dataset.state).toBe('closed')
  })
})
