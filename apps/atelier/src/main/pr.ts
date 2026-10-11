import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ajouterLecon,
  erreurEnClair,
  lienDansSortie,
  numeroDeLien,
  type EtatPR,
  type CiPR,
  ciDe,
} from '../shared/pr.js'

/**
 * Pousser la branche d'un ticket et ouvrir sa PR (décision 015).
 *
 * Tout passe par `git` et `gh`, comme le reste : l'atelier fait ce qu'on
 * ferait à la main, dans le dossier de travail du ticket. Jamais d'exception :
 * un échec est une donnée, qu'on dit en clair, et rien n'est forcé — pas de
 * `--force`, pas d'écrasement.
 */
type Sortie = { ok: boolean; out: string; err: string }

function lancer(cmd: string, args: string[], cwd: string, ms = 60_000): Promise<Sortie> {
  return new Promise((resoudre) => {
    execFile(cmd, args, { cwd, timeout: ms, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }, (e, out, err) =>
      resoudre({ ok: !e, out: out ?? '', err: `${err ?? ''}${e && !err ? e.message : ''}` }),
    )
  })
}

export type ResultatPR =
  | { ok: true; url: string; numero: number; etat: EtatPR; existait: boolean; lecon: boolean }
  | { ok: false; erreur: string; lecon: boolean }

/**
 * Ajoute la leçon au bout du `CLAUDE.md` du dossier de travail, dans un commit
 * `docs: …` à elle. Rend vrai si un commit a été fait.
 */
export async function committerLecon(cwd: string, lecon: string, ident: string): Promise<Sortie> {
  const p = join(cwd, 'CLAUDE.md')
  const avant = existsSync(p) ? readFileSync(p, 'utf8') : ''
  const apres = ajouterLecon(avant, lecon)
  if (apres === avant) return { ok: true, out: 'déjà là', err: '' }
  writeFileSync(p, apres)
  const add = await lancer('git', ['add', '--', 'CLAUDE.md'], cwd)
  if (!add.ok) return add
  return lancer('git', ['commit', '-m', `docs: une leçon de ${ident} dans CLAUDE.md`, '--', 'CLAUDE.md'], cwd)
}

/** La PR déjà ouverte pour cette branche, s'il y en a une. */
async function prDeLaBranche(cwd: string, branche: string): Promise<{ url: string; numero: number; etat: EtatPR } | null> {
  const r = await lancer('gh', ['pr', 'view', branche, '--json', 'number,url,state'], cwd, 20_000)
  if (!r.ok) return null
  try {
    const d = JSON.parse(r.out) as { number: number; url: string; state: EtatPR }
    return { url: d.url, numero: d.number, etat: d.state }
  } catch {
    return null
  }
}

export async function ouvrirPR(d: {
  /** le dossier de travail du ticket */
  cwd: string
  branche: string
  base: string
  titre: string
  corps: string
  /** la leçon à committer dans CLAUDE.md avant de pousser, si cochée */
  lecon: string | null
  ident: string
}): Promise<ResultatPR> {
  let lecon = false
  if (d.lecon && d.lecon.trim()) {
    const c = await committerLecon(d.cwd, d.lecon, d.ident)
    if (!c.ok) return { ok: false, erreur: `La leçon n’a pas pu être committée : ${c.err.split('\n')[0]}`, lecon }
    lecon = c.out !== 'déjà là'
  }

  const remote = await lancer('git', ['remote', 'get-url', 'origin'], d.cwd)
  if (!remote.ok) return { ok: false, erreur: erreurEnClair('remote', remote.err), lecon }

  // Une branche déjà poussée et à jour passe sans rien dire ; une branche qui a
  // divergé sur GitHub est refusée, et on le dit plutôt que d'écraser.
  const push = await lancer('git', ['push', '-u', 'origin', d.branche], d.cwd, 120_000)
  if (!push.ok) return { ok: false, erreur: erreurEnClair('push', push.err), lecon }

  const dossier = mkdtempSync(join(tmpdir(), 'atelier-pr-'))
  const fichier = join(dossier, 'corps.md')
  writeFileSync(fichier, d.corps)
  try {
    const cree = await lancer(
      'gh',
      ['pr', 'create', '--base', d.base, '--head', d.branche, '--title', d.titre, '--body-file', fichier],
      d.cwd,
      60_000,
    )
    if (cree.ok) {
      const url = lienDansSortie(cree.out) ?? lienDansSortie(cree.err)
      const numero = url ? numeroDeLien(url) : null
      if (url && numero) return { ok: true, url, numero, etat: 'OPEN', existait: false, lecon }
    }
    // Déjà une PR pour cette branche : on la retrouve, on ne la recrée pas.
    if (/already exists/i.test(cree.err + cree.out)) {
      const l = await prDeLaBranche(d.cwd, d.branche)
      if (l) return { ok: true, ...l, existait: true, lecon }
    }
    return { ok: false, erreur: erreurEnClair('pr', cree.err || cree.out), lecon }
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}

/** L'état d'une PR et de sa CI sur GitHub, relus par `gh` ; nul si on ne peut pas le savoir. */
export async function lirePR(cwd: string, url: string): Promise<{ etat: EtatPR; ci: CiPR } | null> {
  const r = await lancer(
    'gh',
    ['pr', 'view', url, '--json', 'state,statusCheckRollup'],
    existsSync(cwd) ? cwd : tmpdir(),
    15_000,
  )
  if (!r.ok) return null
  try {
    const j = JSON.parse(r.out) as { state: string; statusCheckRollup?: Parameters<typeof ciDe>[0] }
    const etat = j.state
    if (etat !== 'OPEN' && etat !== 'MERGED' && etat !== 'CLOSED') return null
    return { etat, ci: ciDe(j.statusCheckRollup) }
  } catch {
    return null
  }
}
