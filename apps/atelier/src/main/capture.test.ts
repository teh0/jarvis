import { mkdtempSync, mkdirSync, writeFileSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { capturer, chercher, typeDe } from './capture.js'
import { versions } from './documents.js'

const ONGLETS = { plan: 'docs/superpowers/plans/*.md', journal: '.superpowers/sdd/*/progress.md' }
const FICHE = { onglets: ONGLETS, garder: ['docs/superpowers/specs/*.md', '.superpowers/sdd/*/task-*-report.md'] }

beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-')), 'atelier.db')
})

let wt = ''
beforeEach(() => {
  wt = mkdtempSync(join(tmpdir(), 'wt-'))
})

const poser = (rel: string, texte: string): string => {
  const p = join(wt, rel)
  mkdirSync(join(p, '..'), { recursive: true })
  writeFileSync(p, texte)
  return p
}

describe('chercher', () => {
  it('suit un motif « * » segment par segment, le plus récent d’abord', () => {
    const a = poser('docs/superpowers/plans/2026-10-01-a.md', 'a')
    const b = poser('docs/superpowers/plans/2026-10-02-b.md', 'b')
    poser('docs/superpowers/plans/notes.txt', 'x')
    utimesSync(a, new Date(2000, 1, 1), new Date(2000, 1, 1))
    expect(chercher(wt, ONGLETS.plan)).toEqual([b, a])
  })
  it('un dossier absent ne trouve rien', () => {
    expect(chercher(join(wt, 'nulle-part'), ONGLETS.plan)).toEqual([])
  })
})

describe('typeDe', () => {
  it('le type vient de l’onglet que le fichier remplit', () => {
    expect(typeDe('docs/superpowers/plans/x.md', ONGLETS)).toBe('plan')
    expect(typeDe('.superpowers/sdd/x/progress.md', ONGLETS)).toBe('journal')
    expect(typeDe('docs/superpowers/specs/x.md', ONGLETS)).toBe('autre')
  })
})

describe('capturer', () => {
  it('range en base ce que la fiche désigne, et rien d’autre', () => {
    poser('docs/superpowers/specs/s.md', 'la spec')
    poser('docs/superpowers/plans/p.md', 'le plan')
    poser('.superpowers/sdd/p/progress.md', 'Task 1: complete')
    poser('.superpowers/sdd/p/task-1-report.md', 'rapport')
    poser('.superpowers/sdd/p/task-1-brief.md', 'brief, pas gardé')
    expect(capturer('c1', wt, FICHE)).toBe(4)
    expect(versions('c1', 'docs/superpowers/specs/s.md')[0]).toMatchObject({ type: 'autre', contenu: 'la spec' })
    expect(versions('c1', '.superpowers/sdd/p/progress.md')[0].type).toBe('journal')
    expect(versions('c1', '.superpowers/sdd/p/task-1-brief.md')).toEqual([])
  })

  it('une nouvelle version à chaque changement, aucune sinon', () => {
    const p = poser('docs/superpowers/plans/p.md', 'v1')
    capturer('c2', wt, FICHE)
    expect(capturer('c2', wt, FICHE)).toBe(0)
    writeFileSync(p, 'v2, plus long')
    utimesSync(p, new Date(), new Date(Date.now() + 1000))
    expect(capturer('c2', wt, FICHE)).toBe(1)
    expect(versions('c2', 'docs/superpowers/plans/p.md').map((v) => v.contenu)).toEqual(['v1', 'v2, plus long'])
  })

  it('sans dossier de travail, rien', () => {
    expect(capturer('c3', '', FICHE)).toBe(0)
  })
})
