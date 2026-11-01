// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { t } from '../../../../shared/i18n'
import { SecretWindow } from './secretRequests'

afterEach(cleanup)

const request = { name: 'STRIPE_SECRET_KEY', why: 'Pour tester le paiement en local.', inEnv: ['.env.local'] }

describe('SecretWindow', () => {
  it('stores the pasted value, never before one is typed', () => {
    const onAnswer = vi.fn()
    const { getByPlaceholderText, getByRole } = render(<SecretWindow request={request} project="appwin-v2" onAnswer={onAnswer} onFromEnv={vi.fn()} />)
    const store = getByRole('button', { name: t('secretRequest.store') })
    expect((store as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(getByPlaceholderText(t('secretRequest.paste')), { target: { value: 'sk_test_123' } })
    fireEvent.click(store)
    expect(onAnswer).toHaveBeenCalledWith('sk_test_123')
  })

  it('stores on Enter, refuses with « Ne pas donner », takes it from a .env on a click', () => {
    const onAnswer = vi.fn()
    const onFromEnv = vi.fn()
    const { getByPlaceholderText, getByRole, getAllByRole } = render(<SecretWindow request={request} project="appwin-v2" onAnswer={onAnswer} onFromEnv={onFromEnv} />)
    const field = getByPlaceholderText(t('secretRequest.paste'))
    fireEvent.change(field, { target: { value: 'sk_test_456' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(onAnswer).toHaveBeenLastCalledWith('sk_test_456')
    // The foot's « Ne pas donner » (the × says the same, as Esc does).
    fireEvent.click(getAllByRole('button', { name: t('secretRequest.refuse') }).at(-1) as HTMLElement)
    expect(onAnswer).toHaveBeenLastCalledWith(null)
    fireEvent.click(getByRole('button', { name: t('secretRequest.fromEnv', { file: '.env.local' }) }))
    expect(onFromEnv).toHaveBeenCalledWith('.env.local')
  })

  it('opens with Jarvis keeping watch over it, dark glasses on', () => {
    render(<SecretWindow request={request} project="appwin-v2" onAnswer={vi.fn()} onFromEnv={vi.fn()} />)
    expect(document.querySelector('[data-peek="secret"] .peek-shades')).not.toBeNull()
    expect(document.body.textContent).toContain('STRIPE_SECRET_KEY')
  })
})
