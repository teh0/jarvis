// @vitest-environment happy-dom
// A file a message names opens in the wide reader (Theo, 2026-12-07: « qu'on puisse cliquer dessus pour l'ouvrir »).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { MessageProse } from './rows'
import { FileLinksHost } from './fileLinks'

afterEach(cleanup)
let locateFile: ReturnType<typeof vi.fn>
let repoFileContent: ReturnType<typeof vi.fn>
let showInFinder: ReturnType<typeof vi.fn>
const ON_MAC = ['/Users/me/catchup/resume.md', '/Users/me/catchup/a-risque.csv']
beforeEach(() => {
  showInFinder = vi.fn()
  locateFile = vi.fn((places: string[]) => Promise.resolve(places.find((p) => ON_MAC.includes(p)) ?? ''))
  repoFileContent = vi.fn(() => Promise.resolve({ kind: 'text', text: '# Résumé', truncated: false, added: [], modified: [] }))
  ;(window as unknown as { atelier: unknown }).atelier = { locateFile, repoFileContent, showInFinder, repoFileDiff: vi.fn(() => Promise.resolve({ text: '', truncated: false })), editors: vi.fn(() => Promise.resolve([])), defaultEditor: vi.fn(() => Promise.resolve('')) }
})

describe('a file a message names', () => {
  it('is a link when it is on the Mac — a name alone found in the folder the message names — and opens in the reader', async () => {
    const text = 'Le compte rendu : `/Users/me/catchup/resume.md`. Dans le même dossier : `a-risque.csv`. Pour l’ouvrir : `open resume.md`.'
    const { findAllByRole, getByText, findByRole } = render(
      <FileLinksHost cwd="/repo" items={[]}>
        <MessageProse text={text} links={{}} />
      </FileLinksHost>,
    )
    const links = await findAllByRole('link')
    expect(links.map((l) => l.textContent)).toEqual(['/Users/me/catchup/resume.md', 'a-risque.csv'])
    expect(getByText('open resume.md').getAttribute('role')).toBeNull()
    fireEvent.click(links[1])
    await findByRole('dialog')
    await waitFor(() => expect(repoFileContent).toHaveBeenCalledWith('/Users/me/catchup', 'a-risque.csv'))
  })

  it('shortened in a later message, is found in the folder named earlier, and shows in the Finder (Theo, 2026-12-17)', async () => {
    const before = 'Le fichier : `/Users/me/catchup/resume.md`.'
    const later = 'Toujours là : `catchup/a-risque.csv`.'
    const { findAllByRole, findByRole, findByText } = render(
      <FileLinksHost cwd="/repo" items={[{ kind: 'ai', id: '1', text: before }, { kind: 'ai', id: '2', text: later }]}>
        <MessageProse text={later} links={{}} />
      </FileLinksHost>,
    )
    const links = await findAllByRole('link')
    expect(links.map((l) => l.textContent)).toEqual(['catchup/a-risque.csv'])
    fireEvent.click(links[0])
    await findByRole('dialog')
    fireEvent.click(await findByText('Afficher dans le Finder'))
    expect(showInFinder).toHaveBeenCalledWith('/Users/me/catchup/a-risque.csv')
  })
})
