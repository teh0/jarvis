import { describe, expect, it } from 'vitest'
import { sketchOf, skeletonLaying } from './sketch.js'

describe("the project's sketch", () => {
  it("reads a tree line's state, planned when none or unknown", () => {
    const s = sketchOf(JSON.stringify({ tree: [{ path: 'app/' }, { path: '  lib/', state: 'building' }, { path: 'x', state: 'weird' }] }))
    expect(s.tree.map((l) => l.state)).toEqual(['planned', 'building', 'planned'])
  })

  it('sees the skeleton being laid while a line is under way, or some laid and some not yet', () => {
    const tree = (...states: string[]): string => JSON.stringify({ tree: states.map((state, i) => ({ path: `p${i}`, state })) })
    expect(skeletonLaying(sketchOf(tree('planned', 'planned')))).toBe(false)
    expect(skeletonLaying(sketchOf(tree('done', 'building', 'planned')))).toBe(true)
    expect(skeletonLaying(sketchOf(tree('done', 'planned')))).toBe(true)
    expect(skeletonLaying(sketchOf(tree('done', 'done')))).toBe(false)
  })
})
