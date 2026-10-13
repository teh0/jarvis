import { appendFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { makeScanner, transcriptFolderOf, transcriptsUnder } from './leaks'

describe('a project transcripts', () => {
  it('are found under its checkout and its working folders, not a neighbour', () => {
    const base = mkdtempSync(join(tmpdir(), 'transcripts-'))
    const mk = (cwd: string, session: string): void => {
      const d = join(base, transcriptFolderOf(cwd))
      mkdirSync(d, { recursive: true })
      writeFileSync(join(d, `${session}.jsonl`), '{}\n')
    }
    mk('/Users/t/Sites/basta', 'a')
    mk('/Users/t/.ignobles/worktrees/basta/jarvis-setup', 'b')
    mk('/Users/t/Sites/other', 'c')
    const files = transcriptsUnder(['/Users/t/Sites/basta', '/Users/t/.ignobles/worktrees/basta'], base)
    expect(files.map((f) => f.split('/').pop()).sort()).toEqual(['a.jsonl', 'b.jsonl'])
  })

  it('are read once, then only what they gained', () => {
    const d = mkdtempSync(join(tmpdir(), 'scan-'))
    const f = join(d, 'sess-1.jsonl')
    writeFileSync(f, '{"n":1}\n')
    const scan = makeScanner()
    const seen: string[] = []
    scan([f], (s, t) => seen.push(`${s}:${t}`))
    scan([f], (s, t) => seen.push(`${s}:${t}`))
    appendFileSync(f, '{"n":2}\n')
    scan([f], (s, t) => seen.push(`${s}:${t}`))
    expect(seen).toEqual(['sess-1:{"n":1}', 'sess-1:{"n":2}'])
  })

  it('stop once a call has read its budget, and go on at the next call', () => {
    const d = mkdtempSync(join(tmpdir(), 'scan-budget-'))
    const files = ['a', 'b'].map((n) => {
      const f = join(d, `${n}.jsonl`)
      writeFileSync(f, `${'x'.repeat(100)}\n`)
      return f
    })
    const scan = makeScanner(50)
    const seen: string[] = []
    scan(files, (s) => seen.push(s))
    expect(seen).toEqual(['a'])
    scan(files, (s) => seen.push(s))
    expect(seen).toEqual(['a', 'b'])
  })
})
