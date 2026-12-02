// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { Project } from '../../../../shared/types'
import type { TodoItem } from '../../../../shared/todos.mjs'
import { t } from '../../../../shared/i18n'
import { TodoPage } from './todoPage'

afterEach(cleanup)

/** The base as main keeps it (main/todos.ts), each change told to every list as main tells the windows. */
let rows: TodoItem[] = []
let next = 1
const hearers = new Set<(project: string) => void>()
const changed = (project: string): void => hearers.forEach((f) => f(project))
const sorted = (): TodoItem[] => [...rows.filter((x) => !x.done_at).reverse(), ...rows.filter((x) => x.done_at).sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''))]
Object.assign(window, {
  atelier: {
    todos: {
      list: async (project: string) => sorted().filter((x) => x.project === project),
      add: async (project: string, text: string) => {
        const row = { id: next++, project, text: text.trim(), session: '', created_at: new Date().toISOString(), done_at: null }
        rows.push(row)
        changed(project)
        return row
      },
      update: async (id: number, change: { text?: string; done?: boolean }) => {
        rows = rows.map((x) => (x.id !== id ? x : { ...x, ...(change.text?.trim() && { text: change.text.trim() }), ...(change.done !== undefined && { done_at: change.done ? new Date().toISOString() : null }) }))
        changed('/scannoo')
        return rows.find((x) => x.id === id) ?? null
      },
      remove: async (id: number) => {
        rows = rows.filter((x) => x.id !== id)
        changed('/scannoo')
      },
      onChange: (f: (project: string) => void) => (hearers.add(f), () => void hearers.delete(f)),
    },
  },
})

beforeEach(() => {
  rows = []
  next = 1
})

const project = { path: '/scannoo', name: 'Scannoo' } as Project
const page = (titleOf: (session: string) => string = () => ''): { go: ReturnType<typeof vi.fn> } => {
  const go = vi.fn()
  render(<TodoPage project={project} titleOf={titleOf} go={go} add={1} />)
  return { go }
}
const field = (): HTMLInputElement => screen.getByLabelText(t('todos.add'))
const type = async (text: string): Promise<void> => {
  fireEvent.change(field(), { target: { value: text } })
  await act(async () => void fireEvent.keyDown(field(), { key: 'Enter' }))
}

describe('the « À faire » page', () => {
  it('says there is nothing yet, then adds a line on Enter, the newest at the top, its field kept', async () => {
    page()
    expect(await screen.findByText(t('todos.empty'))).toBeTruthy()
    expect(document.activeElement).toBe(field())
    await type('  Vérifier le paywall sur iPhone SE ')
    await type('Repasser l’écran « Récemment supprimé »')
    expect(field().value).toBe('')
    expect(document.activeElement).toBe(field())
    await type('   ')
    const lines = screen.getAllByRole('checkbox').map((b) => b.getAttribute('aria-label'))
    expect(lines).toEqual([t('todos.check', { text: 'Repasser l’écran « Récemment supprimé »' }), t('todos.check', { text: 'Vérifier le paywall sur iPhone SE' })])
  })

  it('moves a ticked line into « Faites », folded, and brings it back unticked', async () => {
    page()
    await type('Vérifier le paywall')
    await act(async () => void fireEvent.click(screen.getByRole('checkbox', { name: t('todos.check', { text: 'Vérifier le paywall' }) })))
    expect(screen.getByText(t('todos.allDone'))).toBeTruthy()
    // Folded: the line is gone from sight until « Faites » opens.
    expect(screen.queryByText('Vérifier le paywall')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: new RegExp(t('todos.done')) }))
    await act(async () => void fireEvent.click(screen.getByRole('checkbox', { name: t('todos.uncheck', { text: 'Vérifier le paywall' }) })))
    expect(screen.getByRole('checkbox', { name: t('todos.check', { text: 'Vérifier le paywall' }) })).toBeTruthy()
    expect(screen.queryByText(t('todos.done'))).toBeNull()
  })

  it('writes a line again in place: Enter keeps, Escape leaves it, empty changes nothing', async () => {
    page()
    await type('Vérifier le paywall')
    fireEvent.click(screen.getByText('Vérifier le paywall'))
    let edit = screen.getByLabelText(t('todos.edit'))
    fireEvent.change(edit, { target: { value: 'Vérifier le paywall sur iPhone SE' } })
    await act(async () => void fireEvent.keyDown(edit, { key: 'Enter' }))
    expect(screen.getByText('Vérifier le paywall sur iPhone SE')).toBeTruthy()
    fireEvent.click(screen.getByText('Vérifier le paywall sur iPhone SE'))
    edit = screen.getByLabelText(t('todos.edit'))
    fireEvent.change(edit, { target: { value: 'Autre chose' } })
    fireEvent.keyDown(edit, { key: 'Escape' })
    expect(screen.getByText('Vérifier le paywall sur iPhone SE')).toBeTruthy()
    fireEvent.click(screen.getByText('Vérifier le paywall sur iPhone SE'))
    edit = screen.getByLabelText(t('todos.edit'))
    fireEvent.change(edit, { target: { value: '   ' } })
    await act(async () => void fireEvent.blur(edit))
    expect(screen.getByText('Vérifier le paywall sur iPhone SE')).toBeTruthy()
  })

  it('removes a line, and starts a discussion on one, its words in the box', async () => {
    const { go } = page()
    await type('Vérifier le paywall')
    await type('Repasser la DA')
    fireEvent.click(screen.getAllByRole('button', { name: t('todos.discuss') })[1])
    expect(go).toHaveBeenCalledWith(expect.objectContaining({ kind: 'new', project: '/scannoo', draft: 'Vérifier le paywall' }))
    expect(go.mock.calls[0][0].send).toBeUndefined()
    await act(async () => void fireEvent.click(screen.getAllByRole('button', { name: t('todos.remove') })[0]))
    expect(screen.queryByText('Repasser la DA')).toBeNull()
    expect(screen.getByText('Vérifier le paywall')).toBeTruthy()
  })

  it('says where I noted a line from, a click away, and nothing once that conversation is gone', async () => {
    rows = [
      { id: 1, project: '/scannoo', text: 'Repasser la DA', session: 's1', created_at: '2026-12-01', done_at: null },
      { id: 2, project: '/scannoo', text: 'Ailleurs', session: 'gone', created_at: '2026-12-01', done_at: null },
    ]
    const { go } = page((s) => (s === 's1' ? 'Refonte des réglages' : ''))
    const row = (await screen.findByText('Repasser la DA')).closest('div') as HTMLElement
    fireEvent.click(within(row).getByText(t('todos.from', { title: 'Refonte des réglages' })))
    expect(go).toHaveBeenCalledWith({ kind: 'channel', project: '/scannoo', session: 's1' })
    expect(screen.getAllByText(/depuis/)).toHaveLength(1)
  })
})
