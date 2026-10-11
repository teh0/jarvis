import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { lirePR, ouvrirPR } from './pr.js'

/**
 * Un vrai dépôt git, un « origin » nu sur le disque, et un faux `gh` posé en
 * tête du PATH : rien ne part sur GitHub. Le faux `gh` note ses arguments et
 * répond selon la variable FAUX_GH.
 */
const FAUX_GH = `#!/bin/sh
echo "$@" >> "$FAUX_GH_LOG"
case "$1 $2" in
  "pr create")
    for a in "$@"; do :; done
    case "$FAUX_GH" in
      ok) echo "https://github.com/o/r/pull/7" ;;
      existe) echo 'a pull request for branch "b" into branch "main" already exists:' >&2; echo "https://github.com/o/r/pull/3" >&2; exit 1 ;;
      deconnecte) echo "To get started with GitHub CLI, please run:  gh auth login" >&2; exit 4 ;;
    esac ;;
  "pr view")
    case "$*" in
      *number*) echo '{"number":3,"url":"https://github.com/o/r/pull/3","state":"OPEN"}' ;;
      *statusCheckRollup*) echo '{"state":"OPEN","statusCheckRollup":[{"__typename":"CheckRun","status":"COMPLETED","conclusion":"FAILURE"}]}' ;;
      *) echo '{"state":"MERGED"}' ;;
    esac ;;
esac
`

let dossier: string
let wt: string
let log: string
const PATH = process.env.PATH

const g = (cwd: string, ...a: string[]): string =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8' })

beforeEach(() => {
  dossier = mkdtempSync(join(tmpdir(), 'pr-'))
  const bin = join(dossier, 'bin')
  execFileSync('mkdir', ['-p', bin])
  writeFileSync(join(bin, 'gh'), FAUX_GH)
  chmodSync(join(bin, 'gh'), 0o755)
  log = join(dossier, 'gh.log')
  process.env.PATH = `${bin}:${PATH}`
  process.env.FAUX_GH_LOG = log
  process.env.FAUX_GH = 'ok'

  const origin = join(dossier, 'origin.git')
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin])
  wt = join(dossier, 'wt')
  execFileSync('git', ['clone', '-q', origin, wt], { stdio: 'ignore' })
  g(wt, 'checkout', '-q', '-b', 'main')
  g(wt, 'commit', '-q', '--allow-empty', '-m', 'init')
  g(wt, 'push', '-q', 'origin', 'main')
  g(wt, 'checkout', '-q', '-b', 'b')
  writeFileSync(join(wt, 'a.txt'), 'a\n')
  g(wt, 'add', 'a.txt')
  g(wt, 'commit', '-q', '-m', 'fix: a')
})

afterEach(() => {
  process.env.PATH = PATH
})

const base = { branche: 'b', base: 'main', titre: 'fix: a', corps: '## Signalement\n\nx\n', ident: 'BAS-1' }

describe('ouvrirPR', () => {
  it('pousse la branche, crée la PR avec le corps en fichier, et rend son lien', async () => {
    const r = await ouvrirPR({ cwd: wt, ...base, lecon: null })
    expect(r).toEqual({ ok: true, url: 'https://github.com/o/r/pull/7', numero: 7, etat: 'OPEN', existait: false, lecon: false })
    expect(g(wt, 'ls-remote', 'origin', 'b')).toMatch(/refs\/heads\/b/)
    expect(g(wt, 'rev-parse', '--abbrev-ref', 'b@{u}').trim()).toBe('origin/b')
    expect(readFileSync(log, 'utf8')).toMatch(/pr create --base main --head b --title fix: a --body-file \S+corps\.md/)
  })

  it('committe la leçon dans CLAUDE.md AVANT de pousser', async () => {
    writeFileSync(join(wt, 'CLAUDE.md'), '# Règles\n')
    g(wt, 'add', 'CLAUDE.md')
    g(wt, 'commit', '-q', '-m', 'docs: claude')
    const r = await ouvrirPR({ cwd: wt, ...base, lecon: 'filtrer les quantités à 0' })
    expect(r.ok && r.lecon).toBe(true)
    expect(readFileSync(join(wt, 'CLAUDE.md'), 'utf8')).toBe('# Règles\n\n- filtrer les quantités à 0\n')
    // Le commit de la leçon est sur GitHub, pas seulement en local.
    expect(g(wt, 'log', '-1', '--format=%s', 'origin/b').trim()).toBe('docs: une leçon de BAS-1 dans CLAUDE.md')
  })

  it('retrouve la PR qui existe déjà', async () => {
    process.env.FAUX_GH = 'existe'
    const r = await ouvrirPR({ cwd: wt, ...base, lecon: null })
    expect(r).toMatchObject({ ok: true, numero: 3, existait: true })
  })

  it('dit en clair que gh n’est pas connecté, la branche restant poussée', async () => {
    process.env.FAUX_GH = 'deconnecte'
    const r = await ouvrirPR({ cwd: wt, ...base, lecon: null })
    expect(r.ok).toBe(false)
    expect(!r.ok && r.erreur).toMatch(/pas connecté/)
  })

  it('refuse sans origin, sans rien pousser ni créer', async () => {
    g(wt, 'remote', 'remove', 'origin')
    const r = await ouvrirPR({ cwd: wt, ...base, lecon: null })
    expect(!r.ok && r.erreur).toMatch(/origin/)
    expect(existsSync(log)).toBe(false)
  })

  it('refuse une branche qui a divergé sur GitHub, sans forcer', async () => {
    await ouvrirPR({ cwd: wt, ...base, lecon: null })
    g(wt, 'commit', '-q', '--amend', '-m', 'fix: a, réécrit')
    const r = await ouvrirPR({ cwd: wt, ...base, lecon: null })
    expect(!r.ok && r.erreur).toMatch(/Rien n’a été écrasé/)
  })
})

describe('lirePR', () => {
  it('relit l’état de la PR et de sa CI sur GitHub', async () => {
    expect(await lirePR(wt, 'https://github.com/o/r/pull/7')).toEqual({ etat: 'OPEN', ci: 'rouge' })
  })
})
