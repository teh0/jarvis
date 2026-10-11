import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { ajouterExclusions, diffBranche, diffFichier, exclureLocalement, fusionner, removeWorktree, worktreeDeLivraison } from './repo.js'

describe('ajouterExclusions', () => {
  it('ajoute ce qui manque, une seule fois', () => {
    const un = ajouterExclusions('# git\n*.log', ['docs/superpowers/', '.superpowers/'])
    expect(un).toMatch(/^# git\n\*\.log\n# Ajouté par l'atelier.*\ndocs\/superpowers\/\n\.superpowers\/\n$/)
    expect(ajouterExclusions(un, ['docs/superpowers/', '.superpowers/'])).toBe(un)
  })
})

describe('exclureLocalement', () => {
  it('écrit dans le dossier git commun, même depuis un worktree', () => {
    const d = mkdtempSync(join(tmpdir(), 'depot-'))
    const g = (...a: string[]): string => execFileSync('git', a, { cwd: d, encoding: 'utf8' })
    g('init', '-q')
    g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x')
    const wt = join(d, '..', `${d.split('/').pop()}-wt`)
    g('worktree', 'add', '-q', '-b', 'b', wt)
    return exclureLocalement(wt, ['.superpowers/']).then(async () => {
      await exclureLocalement(wt, ['.superpowers/'])
      const t = readFileSync(join(d, '.git', 'info', 'exclude'), 'utf8')
      expect(t.split('\n').filter((l) => l === '.superpowers/')).toHaveLength(1)
    })
  })
})

describe('worktreeDeLivraison', () => {
  it('pose une copie détachée sur la branche principale, même quand le dépôt y est déjà', async () => {
    const d = mkdtempSync(join(tmpdir(), 'depot-'))
    const g = (...a: string[]): string => execFileSync('git', a, { cwd: d, encoding: 'utf8' }).trim()
    g('init', '-q', '-b', 'main')
    g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x')
    const wt = join(d, '..', `${d.split('/').pop()}-livraison-1`)
    await worktreeDeLivraison(d, wt)
    expect(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: wt, encoding: 'utf8' }).trim()).toBe(g('rev-parse', 'HEAD'))
    expect(execFileSync('git', ['branch', '--show-current'], { cwd: wt, encoding: 'utf8' }).trim()).toBe('')
    await removeWorktree(d, wt, true)
    expect(existsSync(wt)).toBe(false)
  })
})

describe('fusionner', () => {
  it('joint les chiffres et la nature de chaque fichier ; un binaire compte zéro', () => {
    const f = fusionner('3\t1\tsrc/a.ts\n-\t-\tlogo.png\n0\t9\tvieux.ts\n', 'M\tsrc/a.ts\nA\tlogo.png\nD\tvieux.ts\n')
    expect(f).toEqual([
      { chemin: 'src/a.ts', statut: 'M', ajouts: 3, retraits: 1 },
      { chemin: 'logo.png', statut: 'A', ajouts: 0, retraits: 0 },
      { chemin: 'vieux.ts', statut: 'D', ajouts: 0, retraits: 9 },
    ])
  })
})

describe('diffBranche', () => {
  it('rend les commits depuis la base, leurs fichiers, et le non-commité à part', async () => {
    const d = mkdtempSync(join(tmpdir(), 'depot-'))
    const g = (...a: string[]): string =>
      execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8' })
    g('init', '-q', '-b', 'main')
    writeFileSync(join(d, 'a.txt'), 'un\ndeux\n')
    g('add', '.')
    g('commit', '-q', '-m', 'base')
    g('checkout', '-q', '-b', 'feat/x')
    writeFileSync(join(d, 'a.txt'), 'un\ntrois\n')
    g('commit', '-q', '-am', 'change a')
    writeFileSync(join(d, 'a.txt'), 'un\ntrois\nquatre\n')
    writeFileSync(join(d, 'neuf.txt'), 'x\ny\n')
    // La branche par défaut se lit sur origin/HEAD, absent ici : on la nomme.
    g('symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main')
    g('update-ref', 'refs/remotes/origin/main', 'main')
    const r = await diffBranche(d)
    expect(r?.base).toBe('main')
    expect(r?.commits.map((c) => c.sujet)).toEqual(['change a'])
    expect(r?.fichiers).toEqual([{ chemin: 'a.txt', statut: 'M', ajouts: 1, retraits: 1 }])
    expect(r?.nonCommite).toEqual([
      { chemin: 'a.txt', statut: 'M', ajouts: 1, retraits: 0 },
      { chemin: 'neuf.txt', statut: '?', ajouts: 2, retraits: 0 },
    ])
    const p = await diffFichier(d, 'a.txt', 'branche')
    expect(p.texte.split('\n')).toEqual(['@@ -1,2 +1,2 @@', ' un', '-deux', '+trois'])
    const n = await diffFichier(d, 'neuf.txt', 'travail')
    expect(n.texte).toContain('+x')
  })
})
