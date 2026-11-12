import { describe, expect, it } from 'vitest'
import { ONBOARDING_STEPS, RECOMMENDED_MCP, canSkip, figmaReady, shouldShowOnboarding, stepAfter, stepBefore } from './onboarding'
import { CATALOGUE } from './mcp'

describe('the welcome', () => {
  it('shows on its own only with no project and never gone through', () => {
    expect(shouldShowOnboarding(0, false)).toBe(true)
    expect(shouldShowOnboarding(0, true)).toBe(false)
    expect(shouldShowOnboarding(2, false)).toBe(false)
  })

  it('goes from the welcome to the end, in the order agreed', () => {
    expect(ONBOARDING_STEPS).toEqual(['welcome', 'tools', 'claude', 'github', 'figma', 'mcp', 'projects', 'ready'])
    expect(stepAfter('welcome')).toBe('tools')
    expect(stepAfter('mcp')).toBe('projects')
    expect(stepAfter('ready')).toBe('ready')
    expect(stepBefore('tools')).toBe('welcome')
    expect(stepBefore('welcome')).toBe('welcome')
  })

  it('lets every step but the welcome wait for later', () => {
    expect(canSkip('welcome')).toBe(false)
    expect(ONBOARDING_STEPS.filter(canSkip)).toHaveLength(ONBOARDING_STEPS.length - 1)
  })
})

describe('the Figma step', () => {
  const now = new Date('2026-11-12T10:00:00Z')
  const token = (expiresAt: string, state: 'ok' | 'redo' = 'ok') => ({ token: { handle: 'theo', addedAt: '', expiresAt, state } })
  it('is in place once an account has a token Figma took, not run out', () => {
    expect(figmaReady([], now)).toBe(false)
    expect(figmaReady([{ token: null }], now)).toBe(false)
    expect(figmaReady([{ token: null }, token('2027-01-01T00:00:00Z')], now)).toBe(true)
  })
  it('is not with a token to redo or expired', () => {
    expect(figmaReady([token('2027-01-01T00:00:00Z', 'redo')], now)).toBe(false)
    expect(figmaReady([token('2026-11-01T00:00:00Z')], now)).toBe(false)
  })
})

describe('the MCP step', () => {
  it('recommends a catalogue server that needs no value', () => {
    expect(CATALOGUE.find((c) => c.id === RECOMMENDED_MCP)?.vars).toEqual([])
  })
})
