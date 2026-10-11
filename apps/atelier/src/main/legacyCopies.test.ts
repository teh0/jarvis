import { existsSync, mkdtempSync, mkdirSync, writeFileSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { importOldCopies } from './legacyCopies.js'
import { latestVersion, versions } from './documents.js'

const WORKFLOW_SHEET = {
  tabs: { plan: 'docs/superpowers/plans/*.md', journal: '.superpowers/sdd/*/progress.md' },
  keep: ['docs/superpowers/specs/*.md'],
}

beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-')), 'atelier.db')
})

const writeAt = (p: string, text: string, modifiedAt: Date): void => {
  mkdirSync(join(p, '..'), { recursive: true })
  writeFileSync(p, text)
  utimesSync(p, modifiedAt, modifiedAt)
}

describe('importOldCopies', () => {
  it('imports garde/ and the old journal/ in order, then deletes them', () => {
    const root = mkdtempSync(join(tmpdir(), 'tickets-'))
    const t = join(root, 'r1')
    writeAt(join(t, 'journal', '2026-10-10-x', 'progress.md'), 'Task 1: complete\n', new Date(2026, 9, 10, 10))
    writeAt(join(t, 'garde', '.superpowers/sdd/2026-10-10-x/progress.md'), 'Task 1: complete\nTask 2: complete\n', new Date(2026, 9, 10, 12))
    writeAt(join(t, 'garde', 'docs/superpowers/plans/x.md'), 'le plan', new Date(2026, 9, 10, 9))
    writeAt(join(t, 'garde', 'docs/superpowers/specs/x.md'), 'la spec', new Date(2026, 9, 10, 8))
    writeFileSync(join(t, 'ticket.md'), '# reste')

    expect(importOldCopies(root, () => WORKFLOW_SHEET)).toBe(4)

    const journal = versions('r1', '.superpowers/sdd/2026-10-10-x/progress.md')
    expect(journal.map((v) => v.content)).toEqual(['Task 1: complete\n', 'Task 1: complete\nTask 2: complete\n'])
    expect(journal.every((v) => v.type === 'journal')).toBe(true)
    expect(latestVersion('r1', WORKFLOW_SHEET.tabs.plan)).toMatchObject({ type: 'plan', content: 'le plan' })
    expect(latestVersion('r1', 'docs/superpowers/specs/x.md')?.type).toBe('other')
    expect(existsSync(join(t, 'garde'))).toBe(false)
    expect(existsSync(join(t, 'journal'))).toBe(false)
    expect(existsSync(join(t, 'ticket.md'))).toBe(true)
  })

  it('replays without duplicating anything', () => {
    const root = mkdtempSync(join(tmpdir(), 'tickets-'))
    const writeCopy = (): void =>
      writeAt(join(root, 'r2', 'garde', 'docs/superpowers/plans/x.md'), 'le plan', new Date(2026, 9, 10))
    writeCopy()
    importOldCopies(root, () => WORKFLOW_SHEET)
    writeCopy()
    expect(importOldCopies(root, () => WORKFLOW_SHEET)).toBe(0)
    expect(versions('r2', 'docs/superpowers/plans/x.md')).toHaveLength(1)
  })

  it('nothing to import: nothing moves', () => {
    expect(importOldCopies(join(tmpdir(), 'absent-xyz'), () => WORKFLOW_SHEET)).toBe(0)
  })
})
