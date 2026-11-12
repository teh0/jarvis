import { describe, expect, it } from 'vitest'
import { ONBOARDING_STEPS, canSkip, shouldShowOnboarding, stepAfter, stepBefore } from './onboarding'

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
