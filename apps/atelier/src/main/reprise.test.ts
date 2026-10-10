import { existsSync, mkdtempSync, mkdirSync, writeFileSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { verserLesCopies } from './reprise.js'
import { derniereVersion, versions } from './documents.js'

const FICHE = {
  onglets: { plan: 'docs/superpowers/plans/*.md', journal: '.superpowers/sdd/*/progress.md' },
  garder: ['docs/superpowers/specs/*.md'],
}

beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-')), 'atelier.db')
})

const poser = (p: string, texte: string, quand: Date): void => {
  mkdirSync(join(p, '..'), { recursive: true })
  writeFileSync(p, texte)
  utimesSync(p, quand, quand)
}

describe('verserLesCopies', () => {
  it('verse garde/ et l’ancien journal/ en base, dans l’ordre, puis les efface', () => {
    const racine = mkdtempSync(join(tmpdir(), 'tickets-'))
    const t = join(racine, 'r1')
    poser(join(t, 'journal', '2026-10-10-x', 'progress.md'), 'Task 1: complete\n', new Date(2026, 9, 10, 10))
    poser(join(t, 'garde', '.superpowers/sdd/2026-10-10-x/progress.md'), 'Task 1: complete\nTask 2: complete\n', new Date(2026, 9, 10, 12))
    poser(join(t, 'garde', 'docs/superpowers/plans/x.md'), 'le plan', new Date(2026, 9, 10, 9))
    poser(join(t, 'garde', 'docs/superpowers/specs/x.md'), 'la spec', new Date(2026, 9, 10, 8))
    writeFileSync(join(t, 'ticket.md'), '# reste')

    expect(verserLesCopies(racine, () => FICHE)).toBe(4)

    const journal = versions('r1', '.superpowers/sdd/2026-10-10-x/progress.md')
    expect(journal.map((v) => v.contenu)).toEqual(['Task 1: complete\n', 'Task 1: complete\nTask 2: complete\n'])
    expect(journal.every((v) => v.type === 'journal')).toBe(true)
    expect(derniereVersion('r1', FICHE.onglets.plan)).toMatchObject({ type: 'plan', contenu: 'le plan' })
    expect(derniereVersion('r1', 'docs/superpowers/specs/x.md')?.type).toBe('autre')
    expect(existsSync(join(t, 'garde'))).toBe(false)
    expect(existsSync(join(t, 'journal'))).toBe(false)
    expect(existsSync(join(t, 'ticket.md'))).toBe(true)
  })

  it('se rejoue sans rien doubler', () => {
    const racine = mkdtempSync(join(tmpdir(), 'tickets-'))
    const copie = (): void =>
      poser(join(racine, 'r2', 'garde', 'docs/superpowers/plans/x.md'), 'le plan', new Date(2026, 9, 10))
    copie()
    verserLesCopies(racine, () => FICHE)
    copie()
    expect(verserLesCopies(racine, () => FICHE)).toBe(0)
    expect(versions('r2', 'docs/superpowers/plans/x.md')).toHaveLength(1)
  })

  it('rien à reprendre : rien ne bouge', () => {
    expect(verserLesCopies(join(tmpdir(), 'absent-xyz'), () => FICHE)).toBe(0)
  })
})
