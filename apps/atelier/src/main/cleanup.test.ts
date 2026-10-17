import { describe, expect, it, vi } from 'vitest'
import { cleanupRole } from './cleanup.js'

// The skill is read from the plugin, which only Electron can locate.
vi.mock('./plugin.js', () => ({ skillBody: () => [] }))

describe('the cleanup role', () => {
  it('carries the guardrails, the foundation\'s when the project has one', () => {
    const c = cleanupRole('bug', true)
    expect(c).toMatch(/GARDE-FOUS/)
    expect(c).toMatch(/ceux qui l'utilisent déjà/)
    expect(c).toContain('.jarvis/guardrails.md')
    expect(cleanupRole('bug')).toMatch(/pas encore écrit de garde-fous/)
  })
})
