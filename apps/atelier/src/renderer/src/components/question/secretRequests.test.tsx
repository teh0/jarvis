// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { t } from '../../../../shared/i18n'
import { SecretForm } from './secretRequests'

afterEach(cleanup)

const request = { name: 'STRIPE_SECRET_KEY', why: 'Pour tester le paiement en local.', inEnv: ['.env.local'] }

describe('SecretForm', () => {
  it('stores the pasted value, never before one is typed', () => {
    const onAnswer = vi.fn()
    const { getByPlaceholderText, getByRole } = render(<SecretForm request={request} onAnswer={onAnswer} onFromEnv={vi.fn()} />)
    const store = getByRole('button', { name: t('secretRequest.store') })
    expect((store as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(getByPlaceholderText(t('secretRequest.paste')), { target: { value: 'sk_test_123' } })
    fireEvent.click(store)
    expect(onAnswer).toHaveBeenCalledWith('sk_test_123')
  })

  it('stores on Enter, refuses with « Ne pas donner », takes it from a .env on a click', () => {
    const onAnswer = vi.fn()
    const onFromEnv = vi.fn()
    const { getByPlaceholderText, getByRole } = render(<SecretForm request={request} onAnswer={onAnswer} onFromEnv={onFromEnv} />)
    const field = getByPlaceholderText(t('secretRequest.paste'))
    fireEvent.change(field, { target: { value: 'sk_test_456' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(onAnswer).toHaveBeenLastCalledWith('sk_test_456')
    fireEvent.click(getByRole('button', { name: t('secretRequest.refuse') }))
    expect(onAnswer).toHaveBeenLastCalledWith(null)
    fireEvent.click(getByRole('button', { name: t('secretRequest.fromEnv', { file: '.env.local' }) }))
    expect(onFromEnv).toHaveBeenCalledWith('.env.local')
  })

  it('says the .env it writes to, and keeps the card with its reason when the write fails', async () => {
    const onAnswer = vi.fn().mockResolvedValue({ ok: false, reason: 'file' })
    const { getByPlaceholderText, getByRole, findByText, getByText } = render(<SecretForm request={{ ...request, file: 'apps/api/.env' }} onAnswer={onAnswer} onFromEnv={vi.fn()} />)
    expect(getByText(t('secretRequest.to.file', { file: 'apps/api/.env' }))).not.toBeNull()
    fireEvent.change(getByPlaceholderText(t('secretRequest.paste')), { target: { value: 'x' } })
    fireEvent.click(getByRole('button', { name: t('secretRequest.store') }))
    expect(await findByText(t('secretRequest.failed', { reason: t('secretRequest.reason.file') }))).not.toBeNull()
  })

  it('says where the value goes before it is pasted: this project, every project, or a file', () => {
    const where = (extra: object): string => {
      const { container, unmount } = render(<SecretForm request={{ ...request, ...extra }} onAnswer={vi.fn()} onFromEnv={vi.fn()} />)
      const text = container.querySelector('[data-secret-to]')?.textContent ?? ''
      unmount()
      return text
    }
    expect(where({ project: '/Users/x/Sites/aso-trendy' })).toContain(t('secretRequest.to.projectReach', { project: 'aso-trendy' }))
    expect(where({ project: '/Users/x/Sites/aso-trendy' })).toContain(t('secretRequest.to.vault'))
    expect(where({ scope: 'global' })).toContain(t('secretRequest.to.globalReach'))
    expect(where({ file: 'apps/api/.env' })).toContain(t('secretRequest.to.file', { file: 'apps/api/.env' }))
  })

  it('is a card in the stream, never a window over the screen', () => {
    render(<SecretForm request={request} onAnswer={vi.fn()} onFromEnv={vi.fn()} />)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.querySelector('[data-question]')).not.toBeNull()
    expect(document.body.textContent).toContain('STRIPE_SECRET_KEY')
  })
})
