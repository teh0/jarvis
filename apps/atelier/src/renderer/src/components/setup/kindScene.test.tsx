// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { t } from '../../../../shared/i18n'
import { KindScene } from './kindScene'

afterEach(cleanup)

const scene = (): { onLaunch: ReturnType<typeof vi.fn>; onClose: ReturnType<typeof vi.fn> } => {
  const fns = { onLaunch: vi.fn(), onClose: vi.fn() }
  render(<KindScene entrance={false} {...fns} />)
  return fns
}
const card = (kind: 'import' | 'create' | 'copycat'): HTMLElement => screen.getByRole('button', { name: new RegExp(t(`tunnel.type.${kind}`)) })

describe('the add-project scene', () => {
  it('shows the three paths, each with its three steps, and no checkbox nor Next', () => {
    scene()
    for (const k of ['import', 'create', 'copycat'] as const) {
      expect(card(k)).toBeTruthy()
      expect(card(k).getAttribute('aria-describedby')).toBe(`kind-steps-${k}`)
    }
    expect(screen.getByText(t('tunnel.type.steps.copycat.two'))).toBeTruthy()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByText(t('assistant.next'))).toBeNull()
  })

  it('launches a path in one click, once, after its card has grown', async () => {
    const { onLaunch } = scene()
    fireEvent.click(card('create'))
    fireEvent.click(card('import'))
    await waitFor(() => expect(onLaunch).toHaveBeenCalledWith('create'), { timeout: 2000 })
    expect(onLaunch).toHaveBeenCalledTimes(1)
  })

  it('moves between the cards with the arrows, round, and starts on the first', () => {
    scene()
    expect(document.activeElement).toBe(card('import'))
    fireEvent.keyDown(card('import'), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(card('create'))
    fireEvent.keyDown(card('create'), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(card('copycat'))
    fireEvent.keyDown(card('copycat'), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(card('import'))
    fireEvent.keyDown(card('import'), { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(card('copycat'))
  })

  it('cancels with Escape and with Cancel', () => {
    const { onClose } = scene()
    fireEvent.keyDown(card('import'), { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: t('common.cancel') }))
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('writes the title at once when it is not the first showing', () => {
    scene()
    expect(screen.getByRole('heading', { name: t('tunnel.type.title') }).textContent).toBe(t('tunnel.type.title'))
  })
})
