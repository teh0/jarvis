import { describe, expect, it, vi } from 'vitest'
import { cleanupRole } from './cleanup.js'

// The skill is read from the plugin, which only Electron can locate.
vi.mock('./plugin.js', () => ({ skillBody: () => [] }))

describe('the cleanup role', () => {
  it('carries the guardrails, the foundation\'s when the project has one', () => {
    const c = cleanupRole('bug', true)
    expect(c).toMatch(/GUARDRAILS/)
    expect(c).toMatch(/already using it|Those who haven't updated/)
    expect(c).toContain('.jarvis/guardrails.md')
    expect(cleanupRole('bug')).toMatch(/hasn't written its guardrails yet/)
  })
})
