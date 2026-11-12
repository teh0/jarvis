import { describe, expect, it } from 'vitest'
import { checkTools, versionOf } from './tools'

describe('the tools on this Mac', () => {
  it('reads the version each tool prints', () => {
    expect(versionOf('2.1.3 (Claude Code)\n')).toBe('2.1.3')
    expect(versionOf('gh version 2.63.0 (2024-11-27)\nhttps://github.com/cli/cli/releases/tag/v2.63.0\n')).toBe('2.63.0')
    expect(versionOf('git version 2.39.5 (Apple Git-154)')).toBe('2.39.5')
    expect(versionOf('v22.11.0')).toBe('22.11.0')
    expect(versionOf('nothing here')).toBeNull()
  })

  it('checks the four tools, a missing one with its install command', async () => {
    const l = await checkTools()
    expect(l.map((x) => x.name)).toEqual(['claude', 'gh', 'git', 'node'])
    for (const x of l) {
      expect(x.install).toMatch(/^brew install /)
      if (!x.path) expect(x.version).toBeNull()
    }
    // The test runs under Node: it is found, with a version.
    expect(l.find((x) => x.name === 'node')?.version).toMatch(/^\d+\.\d+/)
  })
})
