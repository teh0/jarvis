import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { changedSince, parseMemory, readMemories, removeMemory, writeMemory } from './memory.js'

const remark = (name: string, type: string, body: string): string =>
  `---\nname: ${name}\ndescription: "about ${name}"\nmetadata:\n  type: ${type}\n---\n\n${body}\n`

function folder(): string {
  const dir = mkdtempSync(join(tmpdir(), 'memory-'))
  writeFileSync(join(dir, 'b.md'), remark('b', 'feedback', 'Ask before committing.'))
  writeFileSync(join(dir, 'a.md'), remark('a', 'project', 'Prod is the only environment.'))
  writeFileSync(join(dir, 'MEMORY.md'), '- [B](b.md) — ask first\n- [A](a.md) — prod only\n')
  return dir
}

describe("a project's memory", () => {
  it('reads a remark: its front matter, type under metadata, and its body', () => {
    const m = parseMemory('a.md', remark('a', 'project', 'Prod only.'))
    expect(m).toMatchObject({ name: 'a', description: 'about a', type: 'project', body: 'Prod only.' })
  })

  it('lists the remarks in the index order, never the index itself', () => {
    expect(readMemories(folder()).map((m) => m.file)).toEqual(['b.md', 'a.md'])
  })

  it('corrects a remark in place, and refuses a path outside the folder', () => {
    const dir = folder()
    expect(writeMemory(dir, 'a.md', 'new')).toBe(true)
    expect(readFileSync(join(dir, 'a.md'), 'utf8')).toBe('new\n')
    expect(writeMemory(dir, '../x.md', 'no')).toBe(false)
    expect(writeMemory(dir, 'MEMORY.md', 'no')).toBe(false)
  })

  it('removes a remark and its line in the index', () => {
    const dir = folder()
    expect(removeMemory(dir, 'b.md')).toBe(true)
    expect(existsSync(join(dir, 'b.md'))).toBe(false)
    expect(readFileSync(join(dir, 'MEMORY.md'), 'utf8')).toBe('- [A](a.md) — prod only\n')
  })
})

describe('what changed in a memory', () => {
  it('a new remark, or one changed; never one seen as it was', () => {
    const before = new Map([['a.md', 1], ['b.md', 2]])
    const now = new Map([['a.md', 1], ['b.md', 3], ['c.md', 4]])
    expect(changedSince(before, now)).toEqual(['b.md', 'c.md'])
  })
})
