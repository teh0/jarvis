import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { chercher, lireWorkflow } from './journal.js'

const ONGLETS = { plan: 'docs/superpowers/plans/*.md', journal: '.superpowers/sdd/*/progress.md' }
const GARDER = ['docs/superpowers/specs/*.md', '.superpowers/sdd/*/task-*-report.md']
const PROGRESSION = { total: '^#{2,4}\\s+Task\\s+(\\d+)\\s*:', faite: '\\bTask\\s+(\\d+):\\s*complete\\b' }
const PLAN = '# Plan\n\n### Task 1: un\n\n### Task 2: deux\n'

let wt = ''
let donnees = ''
beforeEach(() => {
  wt = mkdtempSync(join(tmpdir(), 'wt-'))
  donnees = mkdtempSync(join(tmpdir(), 'ticket-'))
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

describe('lireWorkflow', () => {
  it('rien d’écrit : l’entretien', () => {
    const l = lireWorkflow({ worktree: wt, dossierTicket: donnees, onglets: ONGLETS, progression: PROGRESSION, terminee: false })
    expect(l.progression.libelle).toBe('entretien')
    expect(l.plan).toBeNull()
    expect(l.journal).toBeNull()
  })

  it('un plan : le plan, et son texte pour l’onglet', () => {
    poser('docs/superpowers/plans/2026-10-10-x.md', PLAN)
    const l = lireWorkflow({ worktree: wt, dossierTicket: donnees, onglets: ONGLETS, progression: PROGRESSION, terminee: false })
    expect(l.progression.libelle).toBe('plan')
    expect(l.plan?.texte).toBe(PLAN)
  })

  it('un journal : « code N/M », et l’atelier garde la spec, le plan, le journal et les rapports', () => {
    poser('docs/superpowers/specs/2026-10-10-x-design.md', 'la spec')
    poser('docs/superpowers/plans/2026-10-10-x.md', PLAN)
    poser('.superpowers/sdd/2026-10-10-x/progress.md', '# SDD ledger\nTask 1: complete (commits a..b, review clean)\n')
    poser('.superpowers/sdd/2026-10-10-x/task-1-report.md', 'rapport 1')
    poser('.superpowers/sdd/2026-10-10-x/task-1-brief.md', 'brief, pas gardé')
    const l = lireWorkflow({ worktree: wt, dossierTicket: donnees, onglets: ONGLETS, progression: PROGRESSION, garder: GARDER, terminee: false })
    expect(l.progression.libelle).toBe('code 1/2')
    expect(l.journal?.copie).toBe(false)
    const garde = join(donnees, 'garde')
    expect(readFileSync(join(garde, 'docs/superpowers/specs/2026-10-10-x-design.md'), 'utf8')).toBe('la spec')
    expect(readFileSync(join(garde, 'docs/superpowers/plans/2026-10-10-x.md'), 'utf8')).toBe(PLAN)
    const sdd = join(garde, '.superpowers/sdd/2026-10-10-x')
    expect(readFileSync(join(sdd, 'progress.md'), 'utf8')).toMatch(/Task 1: complete/)
    expect(readFileSync(join(sdd, 'task-1-report.md'), 'utf8')).toBe('rapport 1')
    expect(existsSync(join(sdd, 'task-1-brief.md'))).toBe(false)
  })

  it('le dossier de travail supprimé : le plan et le journal se lisent dans ce que l’atelier a gardé', () => {
    poser('docs/superpowers/plans/2026-10-10-x.md', PLAN)
    poser('.superpowers/sdd/2026-10-10-x/progress.md', 'Task 1: complete\n')
    lireWorkflow({ worktree: wt, dossierTicket: donnees, onglets: ONGLETS, progression: PROGRESSION, terminee: false })
    rmSync(wt, { recursive: true })
    const l = lireWorkflow({ worktree: wt, dossierTicket: donnees, onglets: ONGLETS, progression: PROGRESSION, terminee: true })
    expect(l.plan?.copie).toBe(true)
    expect(l.plan?.texte).toBe(PLAN)
    expect(l.journal?.copie).toBe(true)
  })

  it('le journal effacé par superpowers : on lit la copie', () => {
    poser('docs/superpowers/plans/2026-10-10-x.md', PLAN)
    poser('.superpowers/sdd/2026-10-10-x/progress.md', 'Task 1: complete\nTask 2: complete\n')
    lireWorkflow({ worktree: wt, dossierTicket: donnees, onglets: ONGLETS, progression: PROGRESSION, terminee: false })
    rmSync(join(wt, '.superpowers'), { recursive: true })
    const l = lireWorkflow({ worktree: wt, dossierTicket: donnees, onglets: ONGLETS, progression: PROGRESSION, terminee: false })
    expect(l.journal?.copie).toBe(true)
    expect(l.progression.libelle).toBe('code 2/2')
  })

  it('sans dossier de travail, la copie suffit ; une session close : fini', () => {
    mkdirSync(join(donnees, 'journal', 'p'), { recursive: true })
    writeFileSync(join(donnees, 'journal', 'p', 'progress.md'), 'Task 1: complete\n')
    const l = lireWorkflow({ worktree: '', dossierTicket: donnees, onglets: ONGLETS, progression: PROGRESSION, terminee: true })
    expect(l.journal?.copie).toBe(true)
    expect(l.progression.libelle).toBe('fini')
  })
})
