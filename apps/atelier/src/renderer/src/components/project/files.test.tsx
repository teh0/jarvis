// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { Explorer, type FolderFile } from './files'
import { FolderView } from '@/components/shell/folderView'
import { GitChip } from '@/components/shell/gitChip'
import type { RepoState } from '../../../../shared/types'
import { PaneTabs } from '@/components/mission/parts'

afterEach(cleanup)

const file = (path: string, mark: FolderFile['mark'] = '', dir = false): FolderFile => ({ path, mark, changedAt: 0, ...(dir && { dir: true }) })
let folderChildren: ReturnType<typeof vi.fn>

beforeEach(() => {
  folderChildren = vi.fn(() => Promise.resolve({ files: [file('node_modules/react', 'I', true), file('node_modules/a.js', 'I')], more: 2 }))
  ;(window as unknown as { atelier: unknown }).atelier = {
    git: {
      watch: vi.fn(() => Promise.resolve()),
      unwatch: vi.fn(() => Promise.resolve()),
      onChanged: vi.fn(() => () => undefined),
      state: vi.fn(() => Promise.resolve(null)),
      files: vi.fn(() => Promise.resolve([file('src/app.ts'), file('.env', 'I')])),
      folderChildren,
    },
    repoBranchDiff: vi.fn(() => Promise.resolve(null)),
  }
})

describe('the tree shows what git ignores, as WebStorm', () => {
  it('draws an ignored file in the ignored ink, without a dot, « Ignoré par git » for a screen reader', () => {
    const { getByText, queryByRole } = render(<Explorer files={[file('.env', 'I')]} title="" empty="" />)
    expect(getByText('.env').className).toContain('text-ignored')
    expect(getByText('Ignoré par git').className).toContain('sr-only')
    expect(queryByRole('img', { name: /Nouveau|Modifié|Supprimé/ })).toBeNull()
  })

  it('keeps an ignored folder folded, reads it when opened, and says how many more beyond the cap', async () => {
    const { getByText, queryByText } = render(<Explorer files={[file('app.ts'), file('node_modules', 'I', true)]} title="" empty="" cwd="/repo" />)
    expect(getByText('node_modules').className).toContain('text-ignored')
    // Not read yet: neither « vide » nor its children.
    expect(queryByText('vide')).toBeNull()
    expect(folderChildren).not.toHaveBeenCalled()
    fireEvent.click(getByText('node_modules'))
    expect(folderChildren).toHaveBeenCalledWith('/repo', 'node_modules')
    await waitFor(() => expect(getByText('a.js')).toBeTruthy())
    expect(getByText('… et 2 autres')).toBeTruthy()
    // Its folders open in turn.
    fireEvent.click(getByText('react'))
    expect(folderChildren).toHaveBeenLastCalledWith('/repo', 'node_modules/react')
  })
})

describe('the tree, its icons, git dots and selection', () => {
  it('marks a changed file by a dot named by its state, its folder by a quiet one, no letter', () => {
    const { getByText, getByRole, getAllByRole, queryByText } = render(
      <Explorer files={[file('src/new.ts', 'U'), file('src/old.ts', 'M'), file('src/gone.ts', 'D'), file('docs/a.md')]} title="" empty="" />,
    )
    expect(getByRole('img', { name: 'Nouveau' })).toBeTruthy()
    expect(getByRole('img', { name: 'Modifié' })).toBeTruthy()
    expect(getByRole('img', { name: 'Supprimé' })).toBeTruthy()
    expect(getByText('old.ts').className).toContain('text-warning-text')
    expect(getAllByRole('img', { name: 'Des fichiers ont changé dedans' })).toHaveLength(1)
    expect(queryByText('U')).toBeNull()
  })

  it('gives each file the icon of its kind and a meaningful folder its own', () => {
    const { container } = render(<Explorer files={[file('ios/App.swift'), file('lib/main.dart'), file('package.json')]} title="" empty="" />)
    const icons = [...container.querySelectorAll('img.file-icon')].map((x) => x.getAttribute('data-icon'))
    for (const icon of ['folder-ios-open', 'folder-lib-open', 'swift', 'dart', 'nodejs']) expect(icons).toContain(icon)
  })

  it('lays the selection on the file open beside, and opens a file on a click', () => {
    const onOpen = vi.fn()
    const { getByText } = render(<Explorer files={[file('src/a.ts'), file('src/b.ts')]} title="" empty="" open="src/a.ts" onOpen={onOpen} />)
    expect(getByText('a.ts').closest('button')?.getAttribute('aria-current')).toBe('true')
    expect(getByText('b.ts').closest('button')?.getAttribute('aria-current')).toBeNull()
    fireEvent.click(getByText('b.ts'))
    expect(onOpen).toHaveBeenCalledWith('src/b.ts')
  })

  it('folds and unfolds a folder, its chevron saying which', () => {
    const { getByText, queryByText } = render(<Explorer files={[file('src/a.ts')]} title="" empty="" />)
    const src = getByText('src').closest('button')!
    expect(src.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(src)
    expect(src.getAttribute('aria-expanded')).toBe('false')
    expect(queryByText('a.ts')).toBeNull()
  })
})

describe('« Fichiers » in the head', () => {
  it('is a chip beside the git chip, which still opens what moved', () => {
    const onOpen = vi.fn()
    const onFiles = vi.fn()
    const s = { branch: 'main', changes: [], ahead: 0, behind: 0, upstream: 'origin/main' } as unknown as RepoState
    const { getByTitle } = render(<GitChip cwd="/p" s={s} onOpen={onOpen} onFiles={onFiles} />)
    fireEvent.click(getByTitle('Fichiers'))
    expect(onFiles).toHaveBeenCalledOnce()
    expect(onOpen).not.toHaveBeenCalled()
  })

  it("is never among a mission's view icons", () => {
    const { getAllByRole } = render(<PaneTabs current={null} onPick={vi.fn()} tickets={0} waiting={0} />)
    expect(getAllByRole('tab').map((x) => x.getAttribute('aria-label'))).not.toContain('Fichiers')
  })

  it('opens the folder view on its whole tree, ignored files included', async () => {
    const { getByRole, getByText } = render(<FolderView cwd="/repo" tab="files" />)
    expect(getByRole('tab', { name: 'Fichiers' }).getAttribute('aria-selected')).toBe('true')
    await waitFor(() => expect(getByText('.env')).toBeTruthy())
    expect(getByText('.env').className).toContain('text-ignored')
  })
})

describe('a file written while you browse (Theo, 2026-12-07: « ça m’enlève de l’endroit où je suis »)', () => {
  const written = (path: string): FolderFile => ({ path, mark: 'M', changedAt: Date.now() })
  it('opens the way to it and shows it when you are not in the tree', async () => {
    const { rerender, queryByText } = render(<Explorer files={[file('a/b/c/old.ts')]} title="" empty="" closed />)
    expect(queryByText('new.ts')).toBeNull()
    rerender(<Explorer files={[file('a/b/c/old.ts'), written('a/b/c/new.ts')]} title="" empty="" closed />)
    await waitFor(() => expect(queryByText('new.ts')).not.toBeNull())
  })
  it('leaves the tree where you are once you scrolled or clicked in it', async () => {
    const { rerender, container, queryByText } = render(<Explorer files={[file('a/b/c/old.ts')]} title="" empty="" closed />)
    fireEvent.wheel(container.querySelector('.overflow-y-auto')!)
    rerender(<Explorer files={[file('a/b/c/old.ts'), written('a/b/c/new.ts')]} title="" empty="" closed />)
    await new Promise((r) => setTimeout(r, 30))
    expect(queryByText('new.ts')).toBeNull()
  })
})
