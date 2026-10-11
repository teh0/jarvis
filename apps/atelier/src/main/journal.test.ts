import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { readWorkflow } from './journal.js'
import { versions } from './documents.js'

const TABS = { plan: 'docs/superpowers/plans/*.md', journal: '.superpowers/sdd/*/progress.md' }
const KEEP = ['docs/superpowers/specs/*.md']
const PROGRESS = { total: '^#{2,4}\\s+Task\\s+(\\d+)\\s*:', done: '\\bTask\\s+(\\d+):\\s*complete\\b' }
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

const writeAt = (rel: string, text: string): string => {
  const p = join(wt, rel)
  mkdirSync(join(p, '..'), { recursive: true })
  writeFileSync(p, text)
  return p
}

const readAt = (finished = false, worktree = wt) =>
  readWorkflow({ ticket, worktree, tabs: TABS, keep: KEEP, progress: PROGRESS, finished: finished })

describe('lireWorkflow', () => {
  it('rien d’écrit : l’entretien', () => {
    const l = readAt()
    expect(l.progress.label).toBe('entretien')
    expect(l.plan).toBeNull()
    expect(l.journal).toBeNull()
  })

  it('un plan : le plan, son texte pour l’onglet, et sa version en base', () => {
    writeAt('docs/superpowers/plans/2026-10-10-x.md', PLAN)
    const l = readAt()
    expect(l.progress.label).toBe('plan')
    expect(l.plan).toEqual({ path: 'docs/superpowers/plans/2026-10-10-x.md', text: PLAN, isCopy: false })
    expect(versions(ticket, 'docs/superpowers/plans/2026-10-10-x.md')).toHaveLength(1)
  })

  it('un journal : « code N/M », et la spec est gardée avec', () => {
    writeAt('docs/superpowers/specs/2026-10-10-x-design.md', 'la spec')
    writeAt('docs/superpowers/plans/2026-10-10-x.md', PLAN)
    writeAt('.superpowers/sdd/2026-10-10-x/progress.md', '# SDD ledger\nTask 1: complete (commits a..b, review clean)\n')
    const l = readAt()
    expect(l.progress.label).toBe('code 1/2')
    expect(l.journal?.isCopy).toBe(false)
    expect(versions(ticket, 'docs/superpowers/specs/2026-10-10-x-design.md')[0].content).toBe('la spec')
  })

  it('le dossier de travail supprimé : le plan et le journal se lisent en base', () => {
    writeAt('docs/superpowers/plans/2026-10-10-x.md', PLAN)
    writeAt('.superpowers/sdd/2026-10-10-x/progress.md', 'Task 1: complete\n')
    readAt()
    rmSync(wt, { recursive: true })
    const l = readAt(true)
    expect(l.plan?.isCopy).toBe(true)
    expect(l.plan?.text).toBe(PLAN)
    expect(l.journal?.isCopy).toBe(true)
    expect(l.progress.label).toBe('fini')
  })

  it('le journal effacé par superpowers : on lit sa dernière version', () => {
    writeAt('docs/superpowers/plans/2026-10-10-x.md', PLAN)
    writeAt('.superpowers/sdd/2026-10-10-x/progress.md', 'Task 1: complete\nTask 2: complete\n')
    readAt()
    rmSync(join(wt, '.superpowers'), { recursive: true })
    const l = readAt()
    expect(l.journal?.isCopy).toBe(true)
    expect(l.progress.label).toBe('code 2/2')
  })

  it('sans dossier de travail, la base suffit', () => {
    writeAt('.superpowers/sdd/p/progress.md', 'Task 1: complete\n')
    readAt()
    const l = readAt(false, '')
    expect(l.journal?.isCopy).toBe(true)
    expect(l.progress.label).toBe('code 1')
  })
})
