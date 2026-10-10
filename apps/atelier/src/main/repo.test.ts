import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ajouterExclusions, exclureLocalement } from './repo.js'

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
