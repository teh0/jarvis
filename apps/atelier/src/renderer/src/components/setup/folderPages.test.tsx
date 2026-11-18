// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { t } from '../../../../shared/i18n'
import type { GithubListed } from '../../../../shared/githubRepos'
import { ClonePage, type Frame } from './folderPages'

afterEach(cleanup)

const repo: GithubListed = { slug: 'teh0/snake', owner: 'teh0', name: 'snake', description: '', language: '', pushedAt: '', private: false, fork: false, archived: false, local: null, inJarvis: null }
const frame: Frame = { label: 'Importer', trail: { steps: ['source', 'clone', 'others', 'reading'], at: 'clone' }, motion: 'still', onEscape: () => undefined }

let tunnel: Record<string, ReturnType<typeof vi.fn>>
beforeEach(() => {
  tunnel = {
    cloneTarget: vi.fn().mockResolvedValue('/Users/me/Sites/snake'),
    place: vi.fn().mockResolvedValue('free'),
    clone: vi.fn(),
    cancelClone: vi.fn(),
    pickEmpty: vi.fn(),
    onCloneProgress: vi.fn(() => () => undefined),
  }
  ;(window as unknown as { atelier: unknown }).atelier = { tunnel }
})

const page = (): { onCloned: ReturnType<typeof vi.fn> } => {
  const onCloned = vi.fn()
  render(<ClonePage frame={frame} repo={repo} onBack={() => undefined} onClose={() => undefined} onCloned={onCloned} />)
  return { onCloned }
}
const go = (): HTMLElement => screen.getByRole('button', { name: new RegExp(t('tunnel.clone.go')) })

describe('where to clone', () => {
  it('prefills the folder under the roots, in the ~ form, and clones there, then goes on with it', async () => {
    tunnel.clone.mockResolvedValue({ ok: true, path: '/Users/me/Sites/snake' })
    const { onCloned } = page()
    const field = (await screen.findByDisplayValue('~/Sites/snake')) as HTMLInputElement
    await waitFor(() => expect((go() as HTMLButtonElement).disabled).toBe(false))
    fireEvent.keyDown(field, { key: 'Enter' })
    await waitFor(() => expect(onCloned).toHaveBeenCalledWith('/Users/me/Sites/snake'))
    expect(tunnel.clone).toHaveBeenCalledWith('teh0/snake', '~/Sites/snake')
  })

  it('never clones into a folder that is not empty', async () => {
    tunnel.place.mockResolvedValue('taken')
    page()
    await screen.findByText(t('tunnel.clone.taken'))
    expect((go() as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(go())
    expect(tunnel.clone).not.toHaveBeenCalled()
  })

  it('says a failure plainly, and lets one try again', async () => {
    tunnel.clone.mockResolvedValue({ ok: false, failure: 'auth', detail: '' })
    page()
    await waitFor(() => expect((go() as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(go())
    expect((await screen.findByRole('alert')).textContent).toContain(t('tunnel.clone.failed.auth'))
    expect((go() as HTMLButtonElement).disabled).toBe(false)
  })
})
