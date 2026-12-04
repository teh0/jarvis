// @vitest-environment happy-dom
// A file read wide over the window (Theo, 2026-12-04: the side panel « wrappé dans la barre »): opened, closed, never wrapped.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { t } from '../../../../shared/i18n'
import { FileReaderSheet, type OpenFile } from './fileReaderSheet'

afterEach(cleanup)

const long = `const x = ${'"a very long line that would wrap in a narrow panel", '.repeat(12)}\n`
beforeEach(() => {
  ;(window as unknown as { atelier: unknown }).atelier = {
    repoFileContent: async () => ({ kind: 'text', text: `un\n${long}`, truncated: false, added: [], modified: [] }),
    repoFileDiff: async () => ({ text: '', truncated: false }),
    editors: async () => [],
    defaultEditor: async () => '',
  }
})

const file: OpenFile = { path: 'src/deep/a.ts', against: 'worktree', mark: '', view: 'content' }
const sheet = (): HTMLElement | null => document.querySelector('[data-file-reader]')

describe('FileReaderSheet', () => {
  it('opens over the window on the file, its folder and name in its head, its lines numbered and never wrapped', async () => {
    render(<FileReaderSheet cwd="/d" file={file} onClose={() => undefined} />)
    await waitFor(() => expect(sheet()?.textContent).toContain('a very long line'))
    expect(sheet()?.textContent).toContain('src/deep/')
    expect(sheet()?.querySelector('[data-slot=diff-view]')).toBeTruthy()
    // Each line keeps its spaces and never breaks; the body scrolls sideways, as wide as its longest line.
    const code = [...(sheet()?.querySelectorAll('[data-at] > span:last-child') ?? [])]
    expect(code.length).toBe(2)
    expect(code.every((c) => c.className.includes('whitespace-pre') && !c.className.includes('whitespace-pre-wrap'))).toBe(true)
    expect(sheet()?.querySelector('.overflow-auto > .min-w-max')).toBeTruthy()
  })

  it('closes on Escape and on its ×', async () => {
    const onClose = vi.fn()
    const { rerender } = render(<FileReaderSheet cwd="/d" file={file} onClose={onClose} />)
    await waitFor(() => expect(sheet()).toBeTruthy())
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
    rerender(<FileReaderSheet cwd="/d" file={file} onClose={onClose} />)
    fireEvent.click(document.querySelector(`[aria-label="${t('common.close')}"]`)!)
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('shows nothing when no file is open', () => {
    render(<FileReaderSheet cwd="/d" file={null} onClose={() => undefined} />)
    expect(sheet()).toBeNull()
  })
})
