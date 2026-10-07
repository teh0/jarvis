import { mkdirSync, readFileSync, writeFileSync, existsSync, watch, type FSWatcher } from 'node:fs'
import { join } from 'node:path'
import { modele, type TypeTicket } from '../partage/modeles.js'

/**
 * Le brouillon d'un ticket est un FICHIER, pas une ligne de base ni un état de
 * l'interface. C'est ce qui permet à l'agent de l'écrire avec `Write` et `Edit`
 * — ses outils natifs — pendant que l'atelier le regarde changer. Aucun
 * protocole, aucun serveur MCP, une seule vérité.
 */
let racine = ''

export function installe(dossier: string): void {
  racine = join(dossier, 'tickets')
  mkdirSync(racine, { recursive: true })
}

export const dossierDe = (id: string): string => join(racine, id)
export const cheminDe = (id: string): string => join(racine, id, 'ticket.md')

/** Un identifiant court, trié par naissance, qui ne ressemble pas à un numéro GitHub. */
export const neuf = (): string => `t${Date.now().toString(36)}`

export function cree(id: string, type: TypeTicket): string {
  mkdirSync(dossierDe(id), { recursive: true })
  const chemin = cheminDe(id)
  if (!existsSync(chemin)) writeFileSync(chemin, modele(type).corps, 'utf8')
  return chemin
}

export const lis = (id: string): string => {
  try {
    return readFileSync(cheminDe(id), 'utf8')
  } catch {
    return ''
  }
}

export const ecris = (id: string, texte: string): void => {
  mkdirSync(dossierDe(id), { recursive: true })
  writeFileSync(cheminDe(id), texte, 'utf8')
}

/**
 * Surveille le fichier. `fs.watch` tire plusieurs fois pour une seule écriture
 * — un éditeur écrit souvent en deux temps — donc on temporise avant de prévenir.
 */
export function surveille(id: string, prevenir: (texte: string) => void): FSWatcher | null {
  try {
    let minuteur: NodeJS.Timeout | null = null
    const w = watch(dossierDe(id), () => {
      if (minuteur) clearTimeout(minuteur)
      minuteur = setTimeout(() => prevenir(lis(id)), 60)
    })
    return w
  } catch {
    return null
  }
}

/**
 * Les réglages passés à la session : elle ne peut écrire que le brouillon.
 * La règle de refus tient même avec --dangerously-skip-permissions — vérifié le
 * 2026-10-07 — donc on peut supprimer toutes les demandes de permission sans
 * ouvrir le dépôt à l'écriture.
 */
export function reglages(id: string): string {
  const chemin = join(dossierDe(id), 'reglages.json')
  writeFileSync(
    chemin,
    JSON.stringify({ permissions: { deny: ['Write(./**)', 'Edit(./**)', 'NotebookEdit(./**)'] } }),
    'utf8',
  )
  return chemin
}
