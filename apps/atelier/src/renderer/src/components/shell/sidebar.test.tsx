// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import type { Project } from '../../../../shared/types'
import type { HomeData } from '../../../../shared/home'
import { t } from '../../../../shared/i18n'
import { Sidebar, useRail } from './sidebar'
import { ProjectEntries } from './columns'
import { RAIL } from './place'
import type { Place } from './place'

vi.mock('@/components/project/projectSquare', () => ({ ProjectSquare: () => null }))

/** The project's « À faire »: two lines to do, one done; a session notes another (main's `todos:changed`). */
let todos = [
  { id: 1, project: '/basta', text: 'a', session: '', created_at: '', done_at: null as string | null },
  { id: 2, project: '/basta', text: 'b', session: '', created_at: '', done_at: null as string | null },
  { id: 3, project: '/basta', text: 'c', session: '', created_at: '', done_at: '2026-12-01' as string | null },
]
const hearers = new Set<(project: string) => void>()
Object.assign(window, {
  atelier: {
    todos: {
      list: async (project: string) => todos.filter((x) => x.project === project),
      onChange: (f: (project: string) => void) => (hearers.add(f), () => void hearers.delete(f)),
    },
  },
})

beforeEach(() => localStorage.clear())
afterEach(cleanup)

const project = { path: '/basta', name: 'Basta' } as Project
const home = { waiting: [], missions: [] } as unknown as HomeData

const bar = (rail: boolean, over: Partial<React.ComponentProps<typeof Sidebar>> = {}): Record<string, ReturnType<typeof vi.fn>> => {
  const fns = { onHome: vi.fn(), onProject: vi.fn(), onSearch: vi.fn(), onRail: vi.fn(), go: vi.fn(), onAdd: vi.fn(), onApp: vi.fn() }
  const place: Place = { kind: 'overview', project: project.path }
  render(
    <Sidebar
      projects={[project]}
      here={project.path}
      place={place}
      home={home}
      talks={[]}
      underway={new Map()}
      waitingIn={() => 3}
      isOpen={() => true}
      entries={(p) => <ProjectEntries project={p} place={place} missions={[]} talks={[]} waitingOn={() => 0} go={fns.go} shown={[place]} goBeside={vi.fn()} onStart={vi.fn()} rail={rail} />}
      menu={() => null}
      onHome={fns.onHome}
      onProject={fns.onProject}
      onSetUp={vi.fn()}
      onAdd={fns.onAdd}
      onSearch={fns.onSearch}
      onOpen={vi.fn()}
      pages={[]}
      browsing={false}
      onPage={vi.fn()}
      onNewPage={vi.fn()}
      device={false}
      onDevice={vi.fn()}
      onApp={fns.onApp}
      rail={rail}
      onRail={fns.onRail}
      {...over}
    />,
  )
  return fns
}

describe('useRail', () => {
  it('folds and unfolds the sidebar, from its button or ⌘\\, and remembers it across launches', () => {
    const first = renderHook(() => useRail())
    expect(first.result.current[0]).toBe(false)
    act(() => first.result.current[1]())
    expect(first.result.current[0]).toBe(true)
    expect(localStorage.getItem(RAIL)).toBe('true')
    first.unmount()
    // A new launch reads it back.
    const next = renderHook(() => useRail())
    expect(next.result.current[0]).toBe(true)
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: '\\', metaKey: true })))
    expect(next.result.current[0]).toBe(false)
    expect(localStorage.getItem(RAIL)).toBe('false')
  })
})

describe('Sidebar in its rail', () => {
  it('names every icon for the screen reader and the tooltip, and its button unfolds it', () => {
    const fns = bar(true)
    for (const name of [t('shell.search'), t('shell.home'), 'Basta', t('shell.overview'), t('shell.group.missions'), t('shell.group.discussions'), t('shell.todos'), t('shell.design'), t('shell.addProject'), t('shell.browser'), t('shell.device'), t('desktop.app.git'), t('desktop.app.catalogue')])
      expect(screen.getByRole('button', { name })).toBeTruthy()
    // No full rows: the project's name is no text of its own.
    expect(screen.queryByText('Basta')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: t('shell.expandBar') }))
    expect(fns.onRail).toHaveBeenCalledOnce()
  })

  it('does what the full entries do', () => {
    const fns = bar(true)
    fireEvent.click(screen.getByRole('button', { name: t('shell.home') }))
    fireEvent.click(screen.getByRole('button', { name: 'Basta' }))
    fireEvent.click(screen.getByRole('button', { name: t('shell.group.missions') }))
    fireEvent.click(screen.getByRole('button', { name: t('shell.search') }))
    fireEvent.click(screen.getByRole('button', { name: t('desktop.app.catalogue') }))
    expect(fns.onApp).toHaveBeenCalledWith('catalogue')
    expect(fns.onHome).toHaveBeenCalledOnce()
    expect(fns.onProject).toHaveBeenCalledWith('/basta')
    expect(fns.go).toHaveBeenCalledWith({ kind: 'list', project: '/basta', of: 'missions' })
    expect(fns.onSearch).toHaveBeenCalledOnce()
    // The same place, clicked in the full bar.
    cleanup()
    const full = bar(false)
    fireEvent.click(screen.getByRole('button', { name: t('shell.group.missions') }))
    fireEvent.click(screen.getByRole('button', { name: t('desktop.app.git') }))
    expect(full.onApp).toHaveBeenCalledWith('git')
    expect(full.go).toHaveBeenCalledWith({ kind: 'list', project: '/basta', of: 'missions' })
    fireEvent.click(screen.getByRole('button', { name: t('shell.collapseBar') }))
    expect(full.onRail).toHaveBeenCalledOnce()
  })

  it('marks the place on screen and keeps what waits on you as a count', () => {
    bar(true, { isOpen: () => false })
    const square = screen.getByRole('button', { name: 'Basta' })
    expect(square.getAttribute('aria-current')).toBe('page')
    expect(square.textContent).toBe('3')
  })

  it('counts the lines still to do in « À faire », live, and its « + » opens the page on its field', async () => {
    const full = bar(false)
    const entry = screen.getByRole('button', { name: new RegExp(t('shell.todos')) })
    expect(await within(entry).findByText('2')).toBeTruthy()
    todos = [...todos, { id: 4, project: '/basta', text: 'd', session: 's1', created_at: '', done_at: null }]
    await act(async () => hearers.forEach((f) => f('/basta')))
    expect(within(entry).getByText('3')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: t('shell.newTodo') }))
    expect(full.go).toHaveBeenCalledWith({ kind: 'todos', project: '/basta', add: expect.any(Number) })
  })

  it('shows its name in a tooltip under the pointer', async () => {
    vi.useFakeTimers()
    bar(true)
    fireEvent.pointerMove(screen.getByRole('button', { name: t('shell.home') }))
    act(() => void vi.advanceTimersByTime(400))
    vi.useRealTimers()
    expect((await screen.findAllByText(t('shell.home'))).length).toBeGreaterThan(0)
  })
})
