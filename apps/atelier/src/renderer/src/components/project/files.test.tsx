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
  it('draws an ignored file in the ignored ink, its I saying « Ignoré par git »', () => {
    const { getByText, getByLabelText } = render(<Explorer files={[file('.env', 'I'), file('app.ts', 'U')]} title="" empty="" />)
    expect(getByText('.env').className).toContain('text-ignored')
    expect(getByText('app.ts').className).toContain('text-success-text')
    expect(getByLabelText('Ignoré par git').textContent).toBe('I')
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
