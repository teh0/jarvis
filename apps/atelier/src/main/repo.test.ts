import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { addExcludes, branchDiff, fileDiff, excludeLocally, mergeNumstat, removeWorktree, releaseWorktree } from './repo.js'

describe('ajouterExclusions', () => {
  it('ajoute ce qui manque, une seule fois', () => {
    const un = addExcludes('# git\n*.log', ['docs/superpowers/', '.superpowers/'])
    expect(un).toMatch(/^# git\n\*\.log\n# Ajouté par l'atelier.*\ndocs\/superpowers\/\n\.superpowers\/\n$/)
    expect(addExcludes(un, ['docs/superpowers/', '.superpowers/'])).toBe(un)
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
    return excludeLocally(wt, ['.superpowers/']).then(async () => {
      await excludeLocally(wt, ['.superpowers/'])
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
    await releaseWorktree(d, wt)
    expect(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: wt, encoding: 'utf8' }).trim()).toBe(g('rev-parse', 'HEAD'))
    expect(execFileSync('git', ['branch', '--show-current'], { cwd: wt, encoding: 'utf8' }).trim()).toBe('')
    await removeWorktree(d, wt, true)
    expect(existsSync(wt)).toBe(false)
  })
})

describe('fusionner', () => {
  it('joint les chiffres et la nature de chaque fichier ; un binaire compte zéro', () => {
    const f = mergeNumstat('3\t1\tsrc/a.ts\n-\t-\tlogo.png\n0\t9\tvieux.ts\n', 'M\tsrc/a.ts\nA\tlogo.png\nD\tvieux.ts\n')
    expect(f).toEqual([
      { path: 'src/a.ts', status: 'M', additions: 3, deletions: 1 },
      { path: 'logo.png', status: 'A', additions: 0, deletions: 0 },
      { path: 'vieux.ts', status: 'D', additions: 0, deletions: 9 },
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
    const r = await branchDiff(d)
    expect(r?.base).toBe('main')
    expect(r?.commits.map((c) => c.subject)).toEqual(['change a'])
    expect(r?.files).toEqual([{ path: 'a.txt', status: 'M', additions: 1, deletions: 1 }])
    expect(r?.uncommitted).toEqual([
      { path: 'a.txt', status: 'M', additions: 1, deletions: 0 },
      { path: 'neuf.txt', status: '?', additions: 2, deletions: 0 },
    ])
    const p = await fileDiff(d, 'a.txt', 'branche')
    expect(p.text.split('\n')).toEqual(['@@ -1,2 +1,2 @@', ' un', '-deux', '+trois'])
    const n = await fileDiff(d, 'neuf.txt', 'travail')
    expect(n.text).toContain('+x')
  })
})
