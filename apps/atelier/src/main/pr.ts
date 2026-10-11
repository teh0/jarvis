import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  addLesson,
  plainError,
  prUrlFromOutput,
  prNumberFromUrl,
  type PrState,
  type PrCi,
  ciOf,
} from '../shared/pr.js'

/**
 * Pousser la branche d'un ticket et ouvrir sa PR (décision 015).
 *
 * Tout passe par `git` et `gh`, comme le reste : l'atelier fait ce qu'on
 * ferait à la main, dans le dossier de travail du ticket. Jamais d'exception :
 * un échec est une donnée, qu'on dit en clair, et rien n'est forcé — pas de
 * `--force`, pas d'écrasement.
 */
type CommandResult = { ok: boolean; out: string; err: string }

function runCommand(cmd: string, args: string[], cwd: string, ms = 60_000): Promise<CommandResult> {
  return new Promise((resolve) => {
    execFile(cmd, args, { cwd, timeout: ms, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }, (e, out, err) =>
      resolve({ ok: !e, out: out ?? '', err: `${err ?? ''}${e && !err ? e.message : ''}` }),
    )
  })
}

export type PrResult =
  | { ok: true; url: string; number: number; state: PrState; existed: boolean; lesson: boolean }
  | { ok: false; error: string; lesson: boolean }

/**
 * Ajoute la leçon au bout du `CLAUDE.md` du dossier de travail, dans un commit
 * `docs: …` à elle. Rend vrai si un commit a été fait.
 */
export async function commitLesson(cwd: string, lesson: string, ident: string): Promise<CommandResult> {
  const p = join(cwd, 'CLAUDE.md')
  const before = existsSync(p) ? readFileSync(p, 'utf8') : ''
  const after = addLesson(before, lesson)
  if (after === before) return { ok: true, out: 'déjà là', err: '' }
  writeFileSync(p, after)
  const add = await runCommand('git', ['add', '--', 'CLAUDE.md'], cwd)
  if (!add.ok) return add
  return runCommand('git', ['commit', '-m', `docs: une leçon de ${ident} dans CLAUDE.md`, '--', 'CLAUDE.md'], cwd)
}

/** La PR déjà ouverte pour cette branche, s'il y en a une. */
async function prForBranch(cwd: string, branch: string): Promise<{ url: string; number: number; state: PrState } | null> {
  const r = await runCommand('gh', ['pr', 'view', branch, '--json', 'number,url,state'], cwd, 20_000)
  if (!r.ok) return null
  try {
    const d = JSON.parse(r.out) as { number: number; url: string; state: PrState }
    return { url: d.url, number: d.number, state: d.state }
  } catch {
    return null
  }
}

export async function openPr(d: {
  /** le dossier de travail du ticket */
  cwd: string
  branch: string
  base: string
  title: string
  body: string
  /** la leçon à committer dans CLAUDE.md avant de pousser, si cochée */
  lesson: string | null
  ident: string
}): Promise<PrResult> {
  let lessonCommitted = false
  if (d.lesson && d.lesson.trim()) {
    const c = await commitLesson(d.cwd, d.lesson, d.ident)
    if (!c.ok) return { ok: false, error: `La leçon n’a pas pu être committée : ${c.err.split('\n')[0]}`, lesson: lessonCommitted }
    lessonCommitted = c.out !== 'déjà là'
  }

  const remote = await runCommand('git', ['remote', 'get-url', 'origin'], d.cwd)
  if (!remote.ok) return { ok: false, error: plainError('remote', remote.err), lesson: lessonCommitted }

  // Une branche déjà poussée et à jour passe sans rien dire ; une branche qui a
  // divergé sur GitHub est refusée, et on le dit plutôt que d'écraser.
  const push = await runCommand('git', ['push', '-u', 'origin', d.branch], d.cwd, 120_000)
  if (!push.ok) return { ok: false, error: plainError('push', push.err), lesson: lessonCommitted }

  const tmpDir = mkdtempSync(join(tmpdir(), 'atelier-pr-'))
  const bodyFile = join(tmpDir, 'corps.md')
  writeFileSync(bodyFile, d.body)
  try {
    const created = await runCommand(
      'gh',
      ['pr', 'create', '--base', d.base, '--head', d.branch, '--title', d.title, '--body-file', bodyFile],
      d.cwd,
      60_000,
    )
    if (created.ok) {
      const url = prUrlFromOutput(created.out) ?? prUrlFromOutput(created.err)
      const number = url ? prNumberFromUrl(url) : null
      if (url && number) return { ok: true, url, number: number, state: 'OPEN', existed: false, lesson: lessonCommitted }
    }
    // Déjà une PR pour cette branche : on la retrouve, on ne la recrée pas.
    if (/already exists/i.test(created.err + created.out)) {
      const l = await prForBranch(d.cwd, d.branch)
      if (l) return { ok: true, ...l, existed: true, lesson: lessonCommitted }
    }
    return { ok: false, error: plainError('pr', created.err || created.out), lesson: lessonCommitted }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
}

/** L'état d'une PR et de sa CI sur GitHub, relus par `gh` ; nul si on ne peut pas le savoir. */
export async function readPr(cwd: string, url: string): Promise<{ state: PrState; ci: PrCi } | null> {
  const r = await runCommand(
    'gh',
    ['pr', 'view', url, '--json', 'state,statusCheckRollup'],
    existsSync(cwd) ? cwd : tmpdir(),
    15_000,
  )
  if (!r.ok) return null
  try {
    const j = JSON.parse(r.out) as { state: string; statusCheckRollup?: Parameters<typeof ciOf>[0] }
    const state = j.state
    if (state !== 'OPEN' && state !== 'MERGED' && state !== 'CLOSED') return null
    return { state: state, ci: ciOf(j.statusCheckRollup) }
  } catch {
    return null
  }
}
