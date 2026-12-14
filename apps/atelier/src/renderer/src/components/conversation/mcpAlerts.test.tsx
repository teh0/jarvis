// @vitest-environment happy-dom
// A server in trouble the person said to stop showing stays hidden in every conversation (Theo, 2026-12-09: « ça
// revient assez fréquemment et ça pollue le feed »).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { t } from '../../../../shared/i18n'
import { McpAlerts } from './mcpAlerts'

afterEach(cleanup)
let alerts: { server: string; cause: string }[]
beforeEach(() => {
  localStorage.clear()
  alerts = [
    { server: 'ovh-domain', cause: 'needs_login' },
    { server: 'paywallscreens', cause: 'failed' },
  ]
  ;(window as unknown as { atelier: unknown }).atelier = { mcpAlerts: vi.fn(() => Promise.resolve(alerts)), onMcpAlerts: () => () => undefined }
})

describe('a server in trouble', () => {
  it('once « Ne plus afficher », stays hidden in another conversation — the same server for another cause still says so', async () => {
    const first = render(<McpAlerts chatKey="a" project="/p" />)
    await waitFor(() => expect(first.container.textContent).toContain('ovh-domain'))
    fireEvent.click(first.getAllByRole('button', { name: t('mcpAlerts.ignore') })[0])
    expect(first.container.textContent).not.toContain('ovh-domain')
    cleanup()
    alerts = [...alerts, { server: 'ovh-domain', cause: 'refused' }].filter((a) => a.cause !== 'needs_login')
    alerts.push({ server: 'ovh-domain', cause: 'needs_login' })
    const second = render(<McpAlerts chatKey="b" project="/p" />)
    await waitFor(() => expect(second.container.textContent).toContain('paywallscreens'))
    expect(second.container.textContent).toContain(t('mcpAlerts.cause.refused'))
    expect(second.container.textContent).not.toContain(t('mcpAlerts.cause.needs_login'))
  })
})
