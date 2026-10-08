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
