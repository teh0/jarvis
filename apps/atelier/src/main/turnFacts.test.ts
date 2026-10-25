import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { keepTurnFacts, turnFactsOf } from './db.js'

/** What a turn changed by git's count: kept by the message that began it, read back oldest first, an unreadable row without files. */
describe("a turn's facts in the base", () => {
  it('keeps each turn once, by its message, and reads them back in order', () => {
    process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-turns-')), 'atelier.db')
    keepTurnFacts({ uuid: 'u2', session: 's1', at: '2026-10-25T10:05:00Z', head: 'bbb', files: [] })
    keepTurnFacts({ uuid: 'u1', session: 's1', at: '2026-10-25T10:00:00Z', head: 'aaa', files: [{ path: 'src/a.ts', additions: 7, deletions: 3 }] })
    keepTurnFacts({ uuid: 'u1', session: 's1', at: '2026-10-25T10:00:00Z', head: 'aaa', files: [{ path: 'src/a.ts', additions: 8, deletions: 3 }] })
    keepTurnFacts({ uuid: 'x', session: 'other', at: '2026-10-25T09:00:00Z', head: '', files: [] })
    expect(turnFactsOf('s1')).toEqual([
      { uuid: 'u1', session: 's1', at: '2026-10-25T10:00:00Z', head: 'aaa', files: [{ path: 'src/a.ts', additions: 8, deletions: 3 }] },
      { uuid: 'u2', session: 's1', at: '2026-10-25T10:05:00Z', head: 'bbb', files: [] },
    ])
    expect(turnFactsOf('none')).toEqual([])
  })
})
