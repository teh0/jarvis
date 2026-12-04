// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { designIndex, markStale, parseRegistry, type DesignIndex } from '../../../../shared/designDeliverables'
import type { AssetFile } from '../../../../shared/canvas'
import { t } from '../../../../shared/i18n'
import { DeliverableIndex } from './deliverableIndex'
import { DELIVERABLE_ARTS } from './deliverableArt'

afterEach(cleanup)
// The pages' pictures and the diagrams, asked of main: none here.
beforeEach(() => void Object.assign(window, { atelier: { designSnapshot: async () => null, designRead: async () => null } }))

const registry = parseRegistry(readFileSync(join(__dirname, '../../../../../../../skills/design/deliverables.yaml'), 'utf8'))
const at = (path: string): AssetFile => ({ path, mtime: 1 })
/** A project's index: these files, those of them not committed, those deliverables left out. */
const indexOf = (files: string[], dirty: string[] = [], skipped: string[] = []): DesignIndex =>
  designIndex(registry, files.map(at), new Set(dirty), Object.fromEntries(skipped.map((id) => [id, { why: 'Le client a le sien' }])))

const page = (index: DesignIndex): { onOpen: ReturnType<typeof vi.fn>; onStart: ReturnType<typeof vi.fn> } => {
  const fns = { onOpen: vi.fn(), onStart: vi.fn() }
  render(<DeliverableIndex project="/p/ritmo" slug="ritmo" index={index} figma={null} entrance={false} onFigma={() => undefined} {...fns} />)
  return fns
}
const card = (name: string): HTMLElement => screen.getByRole('button', { name: new RegExp(`^${name}`) })

/** The Design page's index as a scene: its head says where the design stands and goes on; its cards open, walk, and draw what is to do. */
describe('the Design index', () => {
  it('draws a picture for every deliverable the registry names', () => {
    for (const d of registry.flatMap((p) => p.deliverables)) expect(DELIVERABLE_ARTS).toContain(d.art)
  })

  it('starts the design on a fresh project: nothing drawn yet, the first deliverable next, « Lancer @design »', () => {
    const { onStart } = page(indexOf([]))
    expect(screen.getByRole('heading', { name: t('canvas.index.fresh') })).toBeTruthy()
    expect(screen.getByText(t('canvas.index.next', { name: 'Benchmark' }))).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: t('canvas.index.launch') }))
    expect(onStart).toHaveBeenCalledWith('@design ')
    // Each deliverable to do shows the picture of what it will be, not an empty frame.
    expect(card('Moodboard').querySelector('.dh-art')).not.toBeNull()
  })

  it('says how many are done out of those kept, what is under way, and goes on from there', () => {
    const { onStart } = page(indexOf(['benchmark/board.html', 'personas/lea.html', 'flows/reserver.mmd'], ['flows/reserver.mmd'], ['logo']))
    expect(screen.getByRole('heading', { name: t('canvas.index.done', { count: 2, total: 11 }) })).toBeTruthy()
    expect(screen.getByText(t('canvas.index.underWay', { name: 'User flows' }))).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: t('canvas.index.continue') }))
    expect(onStart).toHaveBeenCalledWith(`@design ${t('canvas.index.continueDraft', { name: 'User flows' })}`)
    // Left out: its picture still, its why in its state.
    expect(card('Logo').textContent).toContain(`${t('canvas.index.state.skipped')} · Le client a le sien`)
    expect(card('Logo').querySelector('[data-skipped] .dh-art')).not.toBeNull()
  })

  it('says all is done, with nothing more to start', () => {
    const all = registry.flatMap((p) => p.deliverables).map((d) => (d.paths[0].endsWith('/') ? `${d.paths[0]}a.html` : d.paths[0]))
    page(indexOf(all))
    expect(screen.getByText(t('canvas.index.allDone'))).toBeTruthy()
    expect(screen.queryByRole('button', { name: t('canvas.index.continue') })).toBeNull()
  })

  it('marks a done deliverable the project moved past « Périmé », why beside it, the same mark on each', () => {
    const index = markStale(indexOf(['sitemap/sitemap.mmd', 'brand/couverture.png', 'logo/a.svg']), { sitemap: { kind: 'code' }, brand: { kind: 'changed', file: 'tokens.json' } })
    page(index)
    const marks = [card("Architecture de l'information"), card('Charte graphique')].map((c) => c.querySelector('[data-stale]'))
    expect(marks[0]?.textContent).toBe(`${t('canvas.stale.mark')}${t('canvas.stale.code')}`)
    expect(marks[1]?.textContent).toBe(`${t('canvas.stale.mark')}${t('canvas.stale.changed', { file: 'tokens.json' })}`)
    expect(marks[1]?.textContent).toContain('tokens.json modifié après')
    // Done and true: its state as ever.
    expect(card('Logo').querySelector('[data-stale]')).toBeNull()
    expect(card('Logo').textContent).toContain(t('canvas.index.state.done'))
  })

  it('opens a card in one click, walks the cards with the arrows, and keeps the notes and the rest quieter', () => {
    const { onOpen } = page(indexOf(['design.md', 'misc/ref.html']))
    fireEvent.click(card('Personas'))
    expect(onOpen).toHaveBeenCalledWith('persona')
    card('Benchmark').focus()
    fireEvent.keyDown(card('Benchmark'), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(card('Personas'))
    fireEvent.keyDown(card('Personas'), { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(card('Benchmark'))
    fireEvent.click(card(t('canvas.index.notes')))
    expect(onOpen).toHaveBeenCalledWith('notes')
    expect(card(t('canvas.index.others')).hasAttribute('data-flat')).toBe(true)
  })

  it('downloads a deliverable with files whole, beside its card; the logo also exports its variants', async () => {
    const deliverable = vi.fn(async () => ({ canceled: true }))
    Object.assign(window.atelier, { designExport: { deliverable, logoMarks: async () => ['logo/logo.svg'] } })
    page(indexOf(['moodboard/board.html', 'logo/logo.svg']))
    const all = screen.getAllByRole('button', { name: t('canvas.export.all') })
    // the moodboard's and the logo's; none on a card without files
    expect(all).toHaveLength(2)
    fireEvent.click(all[0])
    expect(deliverable).toHaveBeenCalledWith('/p/ritmo', 'moodboard')
    await userEvent.click(all[1])
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual([t('canvas.export.all'), t('canvas.export.logo.open')])
  })
})
