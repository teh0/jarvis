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
export type TypeDocument = 'plan' | 'journal' | 'autre'

export type Version = {
  id: number
  ticket: string
  /** relatif au dossier de travail du ticket */
  chemin: string
  type: TypeDocument
  contenu: string
  empreinte: string
  ecrit_le: string
}

export const empreinte = (contenu: string): string =>
  createHash('sha256').update(contenu).digest('hex')

/** Un segment de motif en expression régulière : seul `*` est spécial. */
export const segment = (s: string): RegExp =>
  new RegExp(`^${s.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`)

/** Un chemin relatif répond-il à un motif (`docs/plans/*.md`) ? `*` vaut dans un segment. */
export function correspond(motif: string, chemin: string): boolean {
  const m = motif.split('/').filter(Boolean)
  const c = chemin.split('/').filter(Boolean)
  return m.length === c.length && m.every((s, i) => segment(s).test(c[i]))
}

/**
 * Range une version d'un document, SI elle diffère de la dernière : le tableau
 * relit toutes les secondes et demie, et un fichier inchangé ne fait pas une
 * version. Rend vrai quand une ligne a été ajoutée.
 *
 * `quand` sert à la reprise des copies d'avant, qui portent leur propre date.
 */
export function garderVersion(
  ticket: string,
  chemin: string,
  type: TypeDocument,
  contenu: string,
  quand: string = new Date().toISOString(),
): boolean {
  const d = open(dbPath())
  const e = empreinte(contenu)
  const derniere = d
    .prepare(
      'select empreinte from document where ticket = ? and chemin = ? order by ecrit_le desc, id desc limit 1',
    )
    .get(ticket, chemin) as { empreinte: string } | undefined
  if (derniere?.empreinte === e) return false
  d.prepare(
    'insert into document (ticket, chemin, type, contenu, empreinte, ecrit_le) values (?, ?, ?, ?, ?, ?)',
  ).run(ticket, chemin, type, contenu, e, quand)
  return true
}

/**
 * La dernière version d'un document. `cible` est un chemin exact ou un motif :
 * avec un motif, c'est le document écrit le plus récemment qui l'emporte, comme
 * `chercher` rend le fichier le plus récent d'abord.
 */
export function derniereVersion(ticket: string, cible: string): Version | null {
  const d = open(dbPath())
  const chemins = (
    d.prepare('select distinct chemin from document where ticket = ?').all(ticket) as {
      chemin: string
    }[]
  )
    .map((r) => r.chemin)
    .filter((c) => c === cible || correspond(cible, c))
  if (chemins.length === 0) return null
  return (d
    .prepare(
      `select * from document where ticket = ? and chemin in (${chemins.map(() => '?').join(', ')})
       order by ecrit_le desc, id desc limit 1`,
    )
    .get(ticket, ...chemins) ?? null) as Version | null
}

/** Toutes les versions d'un document, de la plus ancienne à la plus récente. */
export function versions(ticket: string, chemin: string): Version[] {
  return open(dbPath())
    .prepare('select * from document where ticket = ? and chemin = ? order by ecrit_le, id')
    .all(ticket, chemin) as Version[]
}
