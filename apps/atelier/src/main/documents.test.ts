import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { correspond, derniereVersion, garderVersion, versions } from './documents.js'

// Une base de test, neuve pour ce fichier : `open` la migre au premier appel.
beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-')), 'atelier.db')
})

describe('correspond', () => {
  it('un `*` vaut dans un seul segment', () => {
    expect(correspond('.superpowers/sdd/*/progress.md', '.superpowers/sdd/x/progress.md')).toBe(true)
    expect(correspond('.superpowers/sdd/*/progress.md', '.superpowers/sdd/x/y/progress.md')).toBe(false)
    expect(correspond('docs/plans/*.md', 'docs/plans/a.txt')).toBe(false)
  })
})

describe('les versions d’un document', () => {
  it('une version n’est gardée que si elle diffère de la dernière', () => {
    expect(garderVersion('t1', 'docs/plan.md', 'plan', 'v1')).toBe(true)
    expect(garderVersion('t1', 'docs/plan.md', 'plan', 'v1')).toBe(false)
    expect(garderVersion('t1', 'docs/plan.md', 'plan', 'v2')).toBe(true)
    // Revenir à un texte d'avant fait une version : c'est ce qui s'est passé.
    expect(garderVersion('t1', 'docs/plan.md', 'plan', 'v1')).toBe(true)
    expect(versions('t1', 'docs/plan.md').map((v) => v.contenu)).toEqual(['v1', 'v2', 'v1'])
  })

  it('la dernière version, par chemin ou par motif', () => {
    garderVersion('t2', 'docs/plans/a.md', 'plan', 'a', '2026-10-01T00:00:00.000Z')
    garderVersion('t2', 'docs/plans/b.md', 'plan', 'b', '2026-10-02T00:00:00.000Z')
    garderVersion('t2', 'docs/plans/a.md', 'plan', 'a2', '2026-10-01T12:00:00.000Z')
    expect(derniereVersion('t2', 'docs/plans/a.md')?.contenu).toBe('a2')
    expect(derniereVersion('t2', 'docs/plans/*.md')?.contenu).toBe('b')
    expect(derniereVersion('t2', 'docs/specs/*.md')).toBeNull()
    // Un autre ticket ne voit rien.
    expect(derniereVersion('t3', 'docs/plans/*.md')).toBeNull()
  })

  it('chaque version porte son type et son empreinte', () => {
    garderVersion('t4', '.sdd/p/progress.md', 'journal', 'Task 1: complete')
    const [v] = versions('t4', '.sdd/p/progress.md')
    expect(v.type).toBe('journal')
    expect(v.empreinte).toMatch(/^[0-9a-f]{64}$/)
  })
})
