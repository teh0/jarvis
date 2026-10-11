import { open, dbPath, localTicket } from './db.js'
import type { EtatLivraison, LivraisonRow } from '../shared/livraison.js'
import { consigneGardeFous } from '../shared/demo.js'
import { methode } from './plugin.js'

/**
 * Les livraisons, en base : une ligne par livraison, et ses tickets. La
 * session qui la déroule est lancée par l'écran principal (index.ts).
 */

const base = () => open(dbPath())

export function creerLivraison(
  projet: string,
  tickets: string[],
): { ok: true; id: number } | { ok: false; raison: string } {
  if (tickets.length === 0) return { ok: false, raison: 'Coche au moins un ticket.' }
  if (tickets.some((t) => localTicket(t)?.project !== projet))
    return { ok: false, raison: 'Une livraison ne concerne qu’un projet.' }
  if (livraisonsEnCours().some((l) => l.project === projet))
    return { ok: false, raison: 'Une livraison de ce projet est déjà en cours.' }
  const d = base()
  const r = d
    .prepare("insert into releases (project, state, created_at) values (?, 'running', ?)")
    .run(projet, new Date().toISOString())
  const id = Number(r.lastInsertRowid)
  const lier = d.prepare('insert or ignore into release_tickets (release_id, ticket) values (?, ?)')
  for (const t of tickets) lier.run(id, t)
  return { ok: true, id }
}

export function livraison(id: number): LivraisonRow | null {
  return (base().prepare('select * from releases where id = ?').get(id) ?? null) as LivraisonRow | null
}

export function livraisonsEnCours(): LivraisonRow[] {
  return base().prepare("select * from releases where state = 'running' order by id").all() as LivraisonRow[]
}

export function ticketsDeLaLivraison(id: number): string[] {
  return (base().prepare('select ticket from release_tickets where release_id = ?').all(id) as { ticket: string }[]).map(
    (r) => r.ticket,
  )
}

/** Les tickets partis dans une livraison faite : ils sortent d'« À livrer ». */
export function ticketsLivres(): string[] {
  return (
    base()
      .prepare(
        "select distinct lt.ticket from release_tickets lt join releases l on l.id = lt.release_id where l.state = 'done'",
      )
      .all() as { ticket: string }[]
  ).map((r) => r.ticket)
}

export function lierSessionLivraison(id: number, session: string, dossier: string): void {
  base().prepare('update releases set session = ?, worktree = ? where id = ?').run(session, dossier, id)
}

/** Finir une livraison en cours ; une livraison finie ne change plus. */
export function finirLivraison(id: number, etat: Exclude<EtatLivraison, 'running'>, raison: string): void {
  base()
    .prepare("update releases set state = ?, reason = ?, ended_at = ? where id = ? and state = 'running'")
    .run(etat, raison, new Date().toISOString(), id)
}

/**
 * Ce que la session de livraison reçoit avant de commencer : son rôle, la
 * règle de l'atelier et les garde-fous du projet, puis sa méthode. Le champ
 * Livraison, elle le lit elle-même (`livraison_lire`) : il peut changer en route,
 * par une proposition acceptée.
 */
export function consigneLivraison(gardeFous: string): string {
  return [
    "Tu fais une LIVRAISON dans l'atelier, l'app de bureau du studio Les Ignobles : tu mets en prod un",
    "lot de tickets d'un projet. Tu tournes dans un dossier de travail créé pour elle : une copie du",
    'dépôt sur la branche principale, détachée.',
    '',
    "Les outils de l'atelier (serveur MCP « atelier ») :",
    '- `livraison_lire` : ta livraison — ses tickets, leurs PR, le champ Livraison et les garde-fous.',
    '- `fiche_projet_lire` / `fiche_projet_proposer` : la fiche du projet ; tu proposes, tu attends l’accord.',
    "- `demander` : poser des questions à l'utilisateur, en cartes dans son interface.",
    '- `livraison_finir` : déclarer la livraison faite, ou échouée. Une fois, à la fin.',
    '',
    ...consigneGardeFous(gardeFous),
    ...methode('livraison'),
  ].join('\n')
}

/** Ce que la session reçoit en démarrant. */
export function kickoffLivraison(id: number, nomProjet: string): string {
  return `Livre la livraison ${id} de ${nomProjet}. Commence par livraison_lire.`
}
