import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

const run = promisify(execFile)

/**
 * L'état d'un dépôt, lu à la demande.
 *
 * Tout passe par la commande `git`, jamais par une bibliothèque : c'est la même
 * vérité que celle que l'agent voit dans son terminal, et elle ne peut pas
 * diverger. On lit, on n'écrit jamais — cet écran sert à vérifier ce que l'agent
 * raconte, pas à committer à sa place.
 */
export type Change = {
  path: string
  /** le code à deux lettres de `git status --porcelain` : « M », « A », « ?? »… */
  code: string
  added: number
  removed: number
}

export type RepoState = {
  branch: string
  ahead: number
  behind: number
  upstream: string | null
  changes: Change[]
}

const git = async (cwd: string, args: string[]): Promise<string> => {
  const { stdout } = await run('git', args, { cwd, maxBuffer: 8 * 1024 * 1024 })
  return stdout
}

export async function state(cwd: string): Promise<RepoState | null> {
  try {
    const branch = (await git(cwd, ['rev-parse', '--abbrev-ref', 'HEAD'])).trim()

    let upstream: string | null = null
    let ahead = 0
    let behind = 0
    try {
      upstream = (
        await git(cwd, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'])
      ).trim()
      const counts = (await git(cwd, ['rev-list', '--left-right', '--count', '@{u}...HEAD'])).trim()
      const [b, a] = counts.split(/\s+/).map(Number)
      behind = b || 0
      ahead = a || 0
    } catch {
      // pas de branche distante : ce n'est pas une erreur, c'est une branche neuve
    }

    // Les lignes ajoutées et retirées, pour ce qui est suivi. Un fichier non
    // suivi n'a pas de diff : il compte zéro, et son code le dit déjà.
    const lignes = new Map<string, { added: number; removed: number }>()
    for (const l of (await git(cwd, ['diff', '--numstat', 'HEAD'])).split('\n')) {
      const [a, r, p] = l.split('\t')
      if (!p) continue
      lignes.set(p, { added: Number(a) || 0, removed: Number(r) || 0 })
    }

    const changes: Change[] = []
    for (const l of (await git(cwd, ['status', '--porcelain'])).split('\n')) {
      if (l.trim() === '') continue
      const code = l.slice(0, 2).trim()
      const path = l.slice(3).trim()
      const n = lignes.get(path) ?? { added: 0, removed: 0 }
      changes.push({ path, code, ...n })
    }

    return { branch, ahead, behind, upstream, changes }
  } catch {
    // pas un dépôt, ou git absent : l'écran le dira, il ne plantera pas
    return null
  }
}

export type Entry = { name: string; dir: boolean }

/** Le contenu d'un dossier du dépôt, trié dossiers d'abord. */
export function tree(cwd: string, sub: string): Entry[] {
  try {
    return readdirSync(join(cwd, sub), { withFileTypes: true })
      .filter((e) => e.name !== '.git' && e.name !== 'node_modules')
      .map((e) => ({ name: e.name, dir: e.isDirectory() }))
      .sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1))
  } catch {
    return []
  }
}

// ── Le worktree d'un ticket ─────────────────────────────────────────────────
//
// Un ticket = une branche = un worktree = une PR. Le worktree est créé au
// passage au PLAN, et pas à l'implémentation : l'agent du plan LIT le dépôt, donc
// il voit tout ce qui traîne sur la branche courante. Un chantier sans rapport,
// en cours sur `main`, se retrouvait dans son analyse.
//
// Le dossier vit hors du dépôt, dans les données de l'atelier : un worktree
// dans le dépôt se retrouverait dans les recherches, les builds et les .gitignore
// de tout le monde.

/** La branche par défaut du dépôt, celle d'où partent les tickets. */
export async function defaultBranch(cwd: string): Promise<string> {
  for (const essai of [
    ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'],
    ['rev-parse', '--abbrev-ref', 'HEAD'],
  ]) {
    try {
      const out = (await git(cwd, essai)).trim()
      if (out) return out.replace(/^origin\//, '')
    } catch {
      /* on essaie le suivant */
    }
  }
  return 'main'
}

/** Un nom de branche lisible, tiré du titre du ticket. */
export function branchName(type: string, title: string, id: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')
  // L'identifiant du ticket ferme le nom : deux tickets au titre voisin ne se
  // disputent pas la même branche, et on remonte au ticket depuis la PR.
  return `${type === 'bug' ? 'fix' : 'feat'}/${base || 'ticket'}-${id}`
}

export type Worktree = { path: string; branch: string }

/**
 * Crée le worktree d'un ticket, ou rend celui qui existe déjà.
 *
 * La branche part de la branche par défaut À JOUR si une distante existe, pas
 * de l'endroit où le dépôt se trouve en ce moment : un ticket ne doit pas hériter
 * du chantier en cours de quelqu'un d'autre.
 */
export async function worktree(cwd: string, path: string, branch: string): Promise<Worktree> {
  try {
    // Déjà là : on le rend tel quel, sans rien recréer.
    const liste = await git(cwd, ['worktree', 'list', '--porcelain'])
    if (liste.includes(`worktree ${path}\n`)) return { path, branch }
  } catch {
    /* pas encore de worktree du tout */
  }

  const base = await defaultBranch(cwd)
  let depart = base
  try {
    await git(cwd, ['fetch', '--quiet', 'origin', base])
    depart = `origin/${base}`
  } catch {
    // Pas de distante, ou pas de réseau : on part du local, et c'est dit.
  }

  try {
    await git(cwd, ['worktree', 'add', '-b', branch, path, depart])
  } catch (e) {
    // La branche existe déjà : on s'y rattache au lieu d'échouer.
    const msg = e instanceof Error ? e.message : String(e)
    if (!/already exists/i.test(msg)) throw e
    await git(cwd, ['worktree', 'add', path, branch])
  }
  return { path, branch }
}

/** Retire le worktree d'un ticket. La branche, elle, reste. */
export async function removeWorktree(cwd: string, path: string): Promise<void> {
  try {
    await git(cwd, ['worktree', 'remove', '--force', path])
  } catch {
    /* déjà parti */
  }
}
