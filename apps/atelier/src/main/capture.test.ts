import { mkdtempSync, mkdirSync, writeFileSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { captureDocuments, findFiles, documentKindOf } from './capture.js'
import { versions } from './documents.js'

const TABS = { plan: 'docs/superpowers/plans/*.md', journal: '.superpowers/sdd/*/progress.md' }
const WORKFLOW_SHEET = { tabs: TABS, keep: ['docs/superpowers/specs/*.md', '.superpowers/sdd/*/task-*-report.md'] }

beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-')), 'atelier.db')
})

let wt = ''
beforeEach(() => {
  wt = mkdtempSync(join(tmpdir(), 'wt-'))
})

const writeAt = (rel: string, text: string): string => {
  const p = join(wt, rel)
  mkdirSync(join(p, '..'), { recursive: true })
  writeFileSync(p, text)
  return p
}

describe('chercher', () => {
  it('suit un motif « * » segment par segment, le plus récent d’abord', () => {
    const a = writeAt('docs/superpowers/plans/2026-10-01-a.md', 'a')
    const b = writeAt('docs/superpowers/plans/2026-10-02-b.md', 'b')
    writeAt('docs/superpowers/plans/notes.txt', 'x')
    utimesSync(a, new Date(2000, 1, 1), new Date(2000, 1, 1))
    expect(findFiles(wt, TABS.plan)).toEqual([b, a])
  })
  it('un dossier absent ne trouve rien', () => {
    expect(findFiles(join(wt, 'nulle-part'), TABS.plan)).toEqual([])
  })
})

describe('typeDe', () => {
  it('le type vient de l’onglet que le fichier remplit', () => {
    expect(documentKindOf('docs/superpowers/plans/x.md', TABS)).toBe('plan')
    expect(documentKindOf('.superpowers/sdd/x/progress.md', TABS)).toBe('journal')
    expect(documentKindOf('docs/superpowers/specs/x.md', TABS)).toBe('autre')
  })
})

describe('capturer', () => {
  it('range en base ce que la fiche désigne, et rien d’autre', () => {
    writeAt('docs/superpowers/specs/s.md', 'la spec')
    writeAt('docs/superpowers/plans/p.md', 'le plan')
    writeAt('.superpowers/sdd/p/progress.md', 'Task 1: complete')
    writeAt('.superpowers/sdd/p/task-1-report.md', 'rapport')
    writeAt('.superpowers/sdd/p/task-1-brief.md', 'brief, pas gardé')
    expect(captureDocuments('c1', wt, WORKFLOW_SHEET)).toBe(4)
    expect(versions('c1', 'docs/superpowers/specs/s.md')[0]).toMatchObject({ type: 'autre', content: 'la spec' })
    expect(versions('c1', '.superpowers/sdd/p/progress.md')[0].type).toBe('journal')
    expect(versions('c1', '.superpowers/sdd/p/task-1-brief.md')).toEqual([])
  })

  it('une nouvelle version à chaque changement, aucune sinon', () => {
    const p = writeAt('docs/superpowers/plans/p.md', 'v1')
    captureDocuments('c2', wt, WORKFLOW_SHEET)
    expect(captureDocuments('c2', wt, WORKFLOW_SHEET)).toBe(0)
    writeFileSync(p, 'v2, plus long')
    utimesSync(p, new Date(), new Date(Date.now() + 1000))
    expect(captureDocuments('c2', wt, WORKFLOW_SHEET)).toBe(1)
    expect(versions('c2', 'docs/superpowers/plans/p.md').map((v) => v.content)).toEqual(['v1', 'v2, plus long'])
  })

  it('sans dossier de travail, rien', () => {
    expect(captureDocuments('c3', '', WORKFLOW_SHEET)).toBe(0)
  })
})
