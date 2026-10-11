import { createHash } from 'node:crypto'
import { open, dbPath } from './db.js'

/**
 * Ce que l'atelier garde des documents d'un workflow : une ligne par VERSION,
 * en base (décision 011, section finale).
 *
 * Le workflow écrit ses fichiers comme il l'entend, dans le dossier de travail ;
 * il ne sait rien de cette table. L'atelier les attrape (voir `capture.ts`) et
 * les range ici, parce que le dossier de travail disparaîtra et que superpowers
 * efface lui-même son journal. Toutes les versions restent : on veut voir le
 * plan évoluer.
 */
export type DocumentKind = 'plan' | 'journal' | 'autre'

export type Version = {
  id: number
  ticket: string
  /** relatif au dossier de travail du ticket */
  path: string
  type: DocumentKind
  content: string
  hash: string
  written_at: string
}

export const contentHash = (content: string): string =>
  createHash('sha256').update(content).digest('hex')

/** Un segment de motif en expression régulière : seul `*` est spécial. */
export const segment = (s: string): RegExp =>
  new RegExp(`^${s.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`)

/** Un chemin relatif répond-il à un motif (`docs/plans/*.md`) ? `*` vaut dans un segment. */
export function matches(pattern: string, path: string): boolean {
  const m = pattern.split('/').filter(Boolean)
  const c = path.split('/').filter(Boolean)
  return m.length === c.length && m.every((s, i) => segment(s).test(c[i]))
}

/**
 * Range une version d'un document, SI elle diffère de la dernière : le tableau
 * relit toutes les secondes et demie, et un fichier inchangé ne fait pas une
 * version. Rend vrai quand une ligne a été ajoutée.
 *
 * `quand` sert à la reprise des copies d'avant, qui portent leur propre date.
 */
export function keepVersion(
  ticket: string,
  path: string,
  type: DocumentKind,
  content: string,
  writtenAt: string = new Date().toISOString(),
): boolean {
  const d = open(dbPath())
  const e = contentHash(content)
  const latest = d
    .prepare(
      'select hash from document where ticket = ? and path = ? order by written_at desc, id desc limit 1',
    )
    .get(ticket, path) as { hash: string } | undefined
  if (latest?.hash === e) return false
  d.prepare(
    'insert into document (ticket, path, type, content, hash, written_at) values (?, ?, ?, ?, ?, ?)',
  ).run(ticket, path, type, content, e, writtenAt)
  return true
}

/**
 * La dernière version d'un document. `cible` est un chemin exact ou un motif :
 * avec un motif, c'est le document écrit le plus récemment qui l'emporte, comme
 * `chercher` rend le fichier le plus récent d'abord.
 */
export function latestVersion(ticket: string, target: string): Version | null {
  const d = open(dbPath())
  const paths = (
    d.prepare('select distinct path from document where ticket = ?').all(ticket) as {
      path: string
    }[]
  )
    .map((r) => r.path)
    .filter((c) => c === target || matches(target, c))
  if (paths.length === 0) return null
  return (d
    .prepare(
      `select * from document where ticket = ? and path in (${paths.map(() => '?').join(', ')})
       order by written_at desc, id desc limit 1`,
    )
    .get(ticket, ...paths) ?? null) as Version | null
}

/** Toutes les versions d'un document, de la plus ancienne à la plus récente. */
export function versions(ticket: string, path: string): Version[] {
  return open(dbPath())
    .prepare('select * from document where ticket = ? and path = ? order by written_at, id')
    .all(ticket, path) as Version[]
}
