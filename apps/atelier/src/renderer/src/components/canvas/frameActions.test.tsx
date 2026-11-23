// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { kindOf, type CanvasFrame } from '../../../../shared/canvas'
import { t } from '../../../../shared/i18n'
import { FrameActions } from './frameActions'

afterEach(cleanup)
let item: ReturnType<typeof vi.fn>
let reveal: ReturnType<typeof vi.fn>
beforeEach(() => {
  item = vi.fn(async () => ({ canceled: true }))
  reveal = vi.fn()
  Object.assign(window, {
    atelier: {
      designExport: { item, copy: vi.fn(async () => ({ copied: 'image' })), reveal, revealSaved: vi.fn() },
      editors: async () => [{ id: 'zed', name: 'Zed', path: '/Applications/Zed.app', opensAtLine: true }],
      defaultEditor: async () => 'zed',
      copyToClipboard: vi.fn(),
    },
  })
})

const frame = (file: string, title = file.split('/').pop()!): CanvasFrame => ({ id: file, file, kind: kindOf(file)!, title, width: 400, height: 300, x: 0, y: 0, missing: false, stamp: '1' })
const bar = (file: string, title?: string): void => void render(<FrameActions project="/p/ritmo" slug="ritmo" frame={frame(file, title)} />)
const button = (name: string): HTMLElement => screen.getByRole('button', { name })
/** The download menu's lines: each format and the name it saves under. */
const downloads = async (): Promise<string[]> => {
  await userEvent.click(button(t('canvas.export.download')))
  return screen.getAllByRole('menuitem').map((m) => m.textContent ?? '')
}

/** The bar on an item's label (Theo, 2026-11-23: « pouvoir télécharger les assets »): what each kind offers. */
describe('an item’s actions on the canvas', () => {
  it('saves an image at once, copies it, and opens ⋯', async () => {
    bar('moodboard/world/a.jpg')
    expect(button(t('canvas.export.copy'))).toBeTruthy()
    await userEvent.click(button(t('canvas.export.download')))
    expect(item).toHaveBeenCalledWith('/p/ritmo', 'moodboard/world/a.jpg', 'file', { width: 400, height: 300 }, undefined)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('offers an SVG as itself and as PNG at 1x, 2x, 3x', async () => {
    bar('logo/logo.svg')
    expect(await downloads()).toEqual([
      `${t('canvas.export.format.file')}logo.svg`,
      `${t('canvas.export.format.png1')}logo.png`,
      `${t('canvas.export.format.png2')}logo@2x.png`,
      `${t('canvas.export.format.png3')}logo@3x.png`,
    ])
    await userEvent.click(screen.getByRole('menuitem', { name: /logo@3x\.png/ }))
    expect(item).toHaveBeenCalledWith('/p/ritmo', 'logo/logo.svg', 'png3', { width: 400, height: 300 }, undefined)
  })

  it('offers a page as a PNG at 2x, a PDF or its source', async () => {
    bar('moodboard/board.html', 'Moodboard')
    expect(screen.getByText('board.html')).toBeTruthy()
    expect(await downloads()).toEqual([`${t('canvas.export.format.pagePng')}board@2x.png`, `${t('canvas.export.format.pdf')}board.pdf`, `${t('canvas.export.format.file')}board.html`])
  })

  it('offers the token sheet as JSON and CSS', async () => {
    bar('tokens.json')
    expect(await downloads()).toEqual([`${t('canvas.export.format.tokensJson')}tokens.json`, `${t('canvas.export.format.tokensCss')}tokens.css`])
  })

  it('offers a diagram’s drawing and its source', async () => {
    bar('flows/order.mmd')
    expect(await downloads()).toEqual([`${t('canvas.export.format.diagramSvg')}order.svg`, `${t('canvas.export.format.diagramPng')}order@2x.png`, `${t('canvas.export.format.file')}order.mmd`])
  })

  it('never copies a video, still saves it', () => {
    bar('moodboard/motion.mp4')
    expect(screen.queryByRole('button', { name: t('canvas.export.copy') })).toBeNull()
    expect(button(t('canvas.export.download'))).toBeTruthy()
  })

  it('shows the file in the Finder, opens it in the editor, copies its path', async () => {
    bar('design.md')
    await userEvent.click(button(t('canvas.export.more')))
    const items = await screen.findAllByRole('menuitem')
    expect(items.map((m) => m.textContent)).toEqual([t('canvas.export.reveal'), t('design.openWith.openIn', { editor: 'Zed' }), t('canvas.export.copyPath')])
    await userEvent.click(items[0])
    expect(reveal).toHaveBeenCalledWith('/p/ritmo', 'design.md')
    await userEvent.click(button(t('canvas.export.more')))
    await userEvent.click(screen.getByRole('menuitem', { name: t('canvas.export.copyPath') }))
    expect(window.atelier.copyToClipboard).toHaveBeenCalledWith('/p/ritmo/.jarvis/design/design.md')
  })
})
