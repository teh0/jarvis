import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { matches, latestVersion, keepVersion, versions } from './documents.js'

// A fresh test database for this file: `open` migrates it on first call.
beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-')), 'atelier.db')
})

describe('matches', () => {
  it('a `*` spans a single segment', () => {
    expect(matches('.superpowers/sdd/*/progress.md', '.superpowers/sdd/x/progress.md')).toBe(true)
    expect(matches('.superpowers/sdd/*/progress.md', '.superpowers/sdd/x/y/progress.md')).toBe(false)
    expect(matches('docs/plans/*.md', 'docs/plans/a.txt')).toBe(false)
  })
})

describe("a document's versions", () => {
  it('a version is kept only if it differs from the latest', () => {
    expect(keepVersion('t1', 'docs/plan.md', 'plan', 'v1')).toBe(true)
    expect(keepVersion('t1', 'docs/plan.md', 'plan', 'v1')).toBe(false)
    expect(keepVersion('t1', 'docs/plan.md', 'plan', 'v2')).toBe(true)
    // Going back to an earlier text makes a version: that is what happened.
    expect(keepVersion('t1', 'docs/plan.md', 'plan', 'v1')).toBe(true)
    expect(versions('t1', 'docs/plan.md').map((v) => v.content)).toEqual(['v1', 'v2', 'v1'])
  })

  it('the latest version, by path or by pattern', () => {
    keepVersion('t2', 'docs/plans/a.md', 'plan', 'a', '2026-10-01T00:00:00.000Z')
    keepVersion('t2', 'docs/plans/b.md', 'plan', 'b', '2026-10-02T00:00:00.000Z')
    keepVersion('t2', 'docs/plans/a.md', 'plan', 'a2', '2026-10-01T12:00:00.000Z')
    expect(latestVersion('t2', 'docs/plans/a.md')?.content).toBe('a2')
    expect(latestVersion('t2', 'docs/plans/*.md')?.content).toBe('b')
    expect(latestVersion('t2', 'docs/specs/*.md')).toBeNull()
    // Another ticket sees nothing.
    expect(latestVersion('t3', 'docs/plans/*.md')).toBeNull()
  })

  it('each version carries its type and its hash', () => {
    keepVersion('t4', '.sdd/p/progress.md', 'journal', 'Task 1: complete')
    const [v] = versions('t4', '.sdd/p/progress.md')
    expect(v.type).toBe('journal')
    expect(v.hash).toMatch(/^[0-9a-f]{64}$/)
  })
})
