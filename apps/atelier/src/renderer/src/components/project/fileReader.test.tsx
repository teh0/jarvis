// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import type { FileContent } from '../../../../shared/types'
import { FileReader } from './fileReader'

afterEach(cleanup)

let content: FileContent
const repoFileDiff = vi.fn(async () => ({ text: '@@ -1,2 +1,2 @@\n un\n-deux\n+DEUX', truncated: false }))
const repoFileContent = vi.fn(async () => content)
beforeEach(() => {
  repoFileDiff.mockClear()
  repoFileContent.mockClear()
  ;(window as unknown as { atelier: unknown }).atelier = { repoFileDiff, repoFileContent, editors: async () => [], defaultEditor: async () => '' }
})

const switchOf = (c: HTMLElement): HTMLElement | null => c.querySelector('[role=radiogroup]')

describe('FileReader', () => {
  it('opened from the files, reads an unchanged file as it is, with no switch', async () => {
    content = { kind: 'text', text: 'un\ndeux\n', truncated: false, added: [], modified: [] }
    const { container, findByText } = render(<FileReader cwd="/d" path="a.ts" view="content" mark="" />)
    expect(await findByText('deux')).toBeTruthy()
    expect(switchOf(container)).toBeNull()
    expect(repoFileDiff).not.toHaveBeenCalled()
  })

  it('opened from the files, reads a changed file as it is first, and its changes behind « Modifs »', async () => {
    content = { kind: 'text', text: 'un\nDEUX\n', truncated: false, added: [], modified: [2] }
    const { container, findByText, getByRole } = render(<FileReader cwd="/d" path="a.ts" view="content" mark="M" />)
    expect(await findByText('DEUX')).toBeTruthy()
    expect(container.querySelector('[data-kind="-"]')).toBeNull()
    expect(getByRole('radio', { name: 'Contenu' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(getByRole('radio', { name: 'Modifs' }))
    await waitFor(() => expect(container.querySelector('[data-kind="-"]')?.textContent).toContain('deux'))
  })

  it('opened from the changes, reads the diff first, the file as it is behind « Contenu »', async () => {
    content = { kind: 'text', text: 'un\nDEUX\n', truncated: false, added: [], modified: [2] }
    const { container, getByRole } = render(<FileReader cwd="/d" path="a.ts" />)
    await waitFor(() => expect(container.querySelector('[data-kind="-"]')).toBeTruthy())
    expect(getByRole('radio', { name: 'Modifs' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(getByRole('radio', { name: 'Contenu' }))
    await waitFor(() => expect(container.querySelector('[data-kind="-"]')).toBeNull())
    expect(container.querySelector('[data-bar="modified"]')).toBeTruthy()
  })

  it('shows an image as itself, and says a binary', async () => {
    content = { kind: 'image', src: 'data:image/png;base64,AAAA' }
    const { container, findByRole, rerender, findByText } = render(<FileReader cwd="/d" path="logo.png" view="content" mark="" />)
    expect(((await findByRole('img')) as HTMLImageElement).src).toBe('data:image/png;base64,AAAA')
    expect(switchOf(container)).toBeNull()
    content = { kind: 'binary' }
    rerender(<FileReader key="b" cwd="/d" path="font.woff" view="content" mark="" />)
    expect(await findByText(/Fichier binaire/)).toBeTruthy()
  })
})
