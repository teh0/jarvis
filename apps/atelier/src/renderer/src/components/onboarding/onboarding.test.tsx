// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ToolCheck } from '../../../../shared/onboarding'
import { t } from '../../../../shared/i18n'
import { Onboarding } from './onboarding'
import { AccountCard } from './marks'
import { toolsStep } from './tools'

const TOOLS: ToolCheck[] = [
  { name: 'claude', path: '/opt/homebrew/bin/claude', version: '2.1.0', install: 'npm i -g @anthropic-ai/claude-code' },
  { name: 'gh', path: null, version: null, install: 'brew install gh' },
  { name: 'git', path: '/usr/bin/git', version: '2.50.1', install: 'xcode-select --install' },
  { name: 'node', path: '/usr/local/bin/node', version: '22.0.0', install: 'brew install node' },
]

// What the welcome reads at start, every step answering 'not yet'.
const atelier = {
  onboarding: { tools: vi.fn(async () => TOOLS), finish: vi.fn(async () => undefined) },
  claude: { accounts: vi.fn(async () => ({ accounts: [], lost: null })) },
  gh: vi.fn(async () => ({ installed: true, connected: false, missing: [] })),
  figmaAccounts: vi.fn(async () => []),
  mcpGlobals: vi.fn(async () => ({ servers: {} })),
  roots: vi.fn(async () => []),
  tunnel: { repos: vi.fn(async () => []) },
}
beforeEach(() => void Object.assign(window, { atelier }))
afterEach(cleanup)

const current = (): string | null => document.querySelector('[aria-current="step"] [title]')?.getAttribute('title') ?? null

describe('the welcome', () => {
  it('opens on the welcome; Esc does not leave it, ↩ goes to the tools', async () => {
    render(<Onboarding onClose={vi.fn()} onAddProject={vi.fn()} />)
    expect(screen.getByRole('heading', { name: t('onboarding.welcome.title') })).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    await new Promise((r) => setTimeout(r, 200))
    expect(current()).toBe(t('onboarding.step.welcome'))
    fireEvent.keyDown(window, { key: 'Enter' })
    await waitFor(() => expect(current()).toBe(t('onboarding.step.tools')))
    expect(screen.getByRole('heading', { name: t('onboarding.tools.title') })).toBeTruthy()
  })

  it('leaves a step for later with Esc, and from the end goes home remembered', async () => {
    const onClose = vi.fn()
    render(<Onboarding onClose={onClose} onAddProject={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: t('onboarding.step.ready') }))
    await waitFor(() => expect(current()).toBe(t('onboarding.step.ready')))
    fireEvent.click(screen.getByRole('button', { name: t('onboarding.later') }))
    expect(atelier.onboarding.finish).toHaveBeenCalled()
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })
})

describe('the tools step', () => {
  it('lights each tool found with its version, and gives a missing one the command that installs it', async () => {
    const report = vi.fn()
    render(<toolsStep.Body report={report} />)
    await waitFor(() => expect(report).toHaveBeenCalledWith(false), { timeout: 2000 })
    expect(screen.getByText('2.1.0')).toBeTruthy()
    expect(screen.getByText('brew install gh')).toBeTruthy()
    expect(screen.getByRole('button', { name: new RegExp(t('onboarding.tools.copy')) })).toBeTruthy()
    expect(document.querySelectorAll('.onboarding-tool[data-state="found"]').length).toBe(3)
    expect(document.querySelector('.onboarding-tool[data-state="missing"]')).toBeTruthy()
  })
})

describe('an account card', () => {
  it('turns its face over when what it shows changes, and only then', () => {
    const card = (face: string, state: 'checking' | 'on'): React.JSX.Element => <AccountCard face={face} before={null} name="Claude" state={state} />
    const { rerender } = render(card('checking', 'checking'))
    const first = document.querySelector('.onboarding-flip')
    rerender(card('checking', 'checking'))
    expect(document.querySelector('.onboarding-flip')).toBe(first)
    rerender(card('me:true', 'on'))
    expect(document.querySelector('.onboarding-flip')).not.toBe(first)
    expect(screen.getByText(t('gitHubAccount.connected'))).toBeTruthy()
  })
})
