import { describe, expect, it } from 'vitest'
import { buildFolder, dataFolder, worktreesFolder } from './dataFolder.js'

describe('where Jarvis writes on the Mac', () => {
  it('under a folder that carries its name, the dev Jarvis apart', () => {
    expect(dataFolder('/h')).toBe('/h/.jarvis/data')
    expect(worktreesFolder('/h')).toBe('/h/.jarvis/worktrees')
    expect(buildFolder('/h')).toBe('/h/.jarvis/build')
    expect(dataFolder('/h', true)).toBe('/h/.jarvis-dev/data')
    expect(worktreesFolder('/h', true)).toBe('/h/.jarvis-dev/worktrees')
  })
})
