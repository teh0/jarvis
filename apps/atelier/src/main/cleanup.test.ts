import { describe, expect, it, vi } from 'vitest'
import { cleanupRole } from './cleanup.js'

// The method is read from the plugin, which only Electron can locate.
vi.mock('./plugin.js', () => ({ method: () => [] }))

describe('the cleanup role', () => {
  it('carries the guardrails of the sheet, and only them', () => {
    const c = cleanupRole('bug', { guardrails: 'Aucun paiement réel.' })
    expect(c).toMatch(/GARDE-FOUS/)
    expect(c).toMatch(/ceux qui l'utilisent déjà/)
    expect(c).toContain('Aucun paiement réel.')
    expect(c).not.toContain('FICHE DU PROJET')
    expect(cleanupRole('bug', null)).toMatch(/pas encore écrit de garde-fous/)
  })
})
