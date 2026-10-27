import { describe, expect, it } from 'vitest'
import { DEFAULT_APPEARANCE, appearanceClasses, appearanceOf, applyAppearance, mergeAppearance } from './appearance.js'

/** A classList as the DOM keeps it, enough for what applyAppearance does. */
function fakeRoot(initial: string[]): { classList: { add: (...t: string[]) => void; remove: (...t: string[]) => void }; classes: Set<string> } {
  const classes = new Set(initial)
  return {
    classes,
    classList: {
      add: (...t) => t.forEach((c) => classes.add(c)),
      remove: (...t) => t.forEach((c) => classes.delete(c)),
    },
  }
}

describe('appearance', () => {
  it('Cendre and the normal density when nothing is stored, or something unreadable', () => {
    expect(DEFAULT_APPEARANCE).toEqual({ theme: 'ash', density: 'default' })
    expect(appearanceOf('')).toEqual(DEFAULT_APPEARANCE)
    expect(appearanceOf('not json')).toEqual(DEFAULT_APPEARANCE)
    expect(appearanceOf('null')).toEqual(DEFAULT_APPEARANCE)
  })
  it('keeps a known theme and density, drops an unknown one alone', () => {
    expect(appearanceOf('{"theme":"onyx","density":"cozy"}')).toEqual({ theme: 'onyx', density: 'cozy' })
    expect(appearanceOf('{"theme":"xp","density":"compact"}')).toEqual({ theme: 'ash', density: 'compact' })
    expect(appearanceOf('{"theme":"dark"}')).toEqual({ theme: 'dark', density: 'default' })
  })
  it('a change merges into what is kept, and is checked like a stored value', () => {
    expect(mergeAppearance({ theme: 'dark', density: 'cozy' }, { density: 'compact' })).toEqual({ theme: 'dark', density: 'compact' })
    expect(mergeAppearance({ theme: 'dark', density: 'cozy' }, { theme: 'pink' as never })).toEqual({ theme: 'dark', density: 'cozy' })
  })
  it('one theme class and one density class on the root', () => {
    expect(appearanceClasses({ theme: 'onyx', density: 'compact' })).toEqual(['theme-onyx', 'density-compact'])
  })
  it('applying replaces the previous theme and density, and leaves the other classes', () => {
    const root = fakeRoot(['theme-dark', 'density-cozy', 'kept'])
    applyAppearance(root, { theme: 'ash', density: 'default' })
    expect([...root.classes].sort()).toEqual(['density-default', 'kept', 'theme-ash'])
    applyAppearance(root, { theme: 'onyx', density: 'compact' })
    expect([...root.classes].sort()).toEqual(['density-compact', 'kept', 'theme-onyx'])
  })
})
