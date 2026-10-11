import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { lireWorkflow } from './journal.js'
import { versions } from './documents.js'

const ONGLETS = { plan: 'docs/superpowers/plans/*.md', journal: '.superpowers/sdd/*/progress.md' }
const GARDER = ['docs/superpowers/specs/*.md']
const PROGRESSION = { total: '^#{2,4}\\s+Task\\s+(\\d+)\\s*:', faite: '\\bTask\\s+(\\d+):\\s*complete\\b' }
const PLAN = '# Plan\n\n### Task 1: un\n\n### Task 2: deux\n'

beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-')), 'atelier.db')
})

let wt = ''
let n = 0
let ticket = ''
beforeEach(() => {
  wt = mkdtempSync(join(tmpdir(), 'wt-'))
  ticket = `j${(n += 1)}`
})

const poser = (rel: string, texte: string): string => {
  const p = join(wt, rel)
  mkdirSync(join(p, '..'), { recursive: true })
  writeFileSync(p, texte)
  return p
}

const lire = (terminee = false, worktree = wt) =>
  lireWorkflow({ ticket, worktree, onglets: ONGLETS, garder: GARDER, progression: PROGRESSION, terminee })

describe('lireWorkflow', () => {
  it('rien d’écrit : l’entretien', () => {
    const l = lire()
    expect(l.progression.libelle).toBe('entretien')
    expect(l.plan).toBeNull()
    expect(l.journal).toBeNull()
  })

  it('un plan : le plan, son texte pour l’onglet, et sa version en base', () => {
    poser('docs/superpowers/plans/2026-10-10-x.md', PLAN)
    const l = lire()
    expect(l.progression.libelle).toBe('plan')
    expect(l.plan).toEqual({ chemin: 'docs/superpowers/plans/2026-10-10-x.md', texte: PLAN, copie: false })
    expect(versions(ticket, 'docs/superpowers/plans/2026-10-10-x.md')).toHaveLength(1)
  })

  it('un journal : « code N/M », et la spec est gardée avec', () => {
    poser('docs/superpowers/specs/2026-10-10-x-design.md', 'la spec')
    poser('docs/superpowers/plans/2026-10-10-x.md', PLAN)
    poser('.superpowers/sdd/2026-10-10-x/progress.md', '# SDD ledger\nTask 1: complete (commits a..b, review clean)\n')
    const l = lire()
    expect(l.progression.libelle).toBe('code 1/2')
    expect(l.journal?.copie).toBe(false)
    expect(versions(ticket, 'docs/superpowers/specs/2026-10-10-x-design.md')[0].content).toBe('la spec')
  })

  it('le dossier de travail supprimé : le plan et le journal se lisent en base', () => {
    poser('docs/superpowers/plans/2026-10-10-x.md', PLAN)
    poser('.superpowers/sdd/2026-10-10-x/progress.md', 'Task 1: complete\n')
    lire()
    rmSync(wt, { recursive: true })
    const l = lire(true)
    expect(l.plan?.copie).toBe(true)
    expect(l.plan?.texte).toBe(PLAN)
    expect(l.journal?.copie).toBe(true)
    expect(l.progression.libelle).toBe('fini')
  })

  it('le journal effacé par superpowers : on lit sa dernière version', () => {
    poser('docs/superpowers/plans/2026-10-10-x.md', PLAN)
    poser('.superpowers/sdd/2026-10-10-x/progress.md', 'Task 1: complete\nTask 2: complete\n')
    lire()
    rmSync(join(wt, '.superpowers'), { recursive: true })
    const l = lire()
    expect(l.journal?.copie).toBe(true)
    expect(l.progression.libelle).toBe('code 2/2')
  })

  it('sans dossier de travail, la base suffit', () => {
    poser('.superpowers/sdd/p/progress.md', 'Task 1: complete\n')
    lire()
    const l = lire(false, '')
    expect(l.journal?.copie).toBe(true)
    expect(l.progression.libelle).toBe('code 1')
  })
})
