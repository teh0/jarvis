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
  if (livraisonsEnCours().some((l) => l.projet === projet))
    return { ok: false, raison: 'Une livraison de ce projet est déjà en cours.' }
  const d = base()
  const r = d
    .prepare("insert into livraison (projet, etat, cree_le) values (?, 'en_cours', ?)")
    .run(projet, new Date().toISOString())
  const id = Number(r.lastInsertRowid)
  const lier = d.prepare('insert or ignore into livraison_ticket (livraison, ticket) values (?, ?)')
  for (const t of tickets) lier.run(id, t)
  return { ok: true, id }
}

export function livraison(id: number): LivraisonRow | null {
  return (base().prepare('select * from livraison where id = ?').get(id) ?? null) as LivraisonRow | null
}

export function livraisonsEnCours(): LivraisonRow[] {
  return base().prepare("select * from livraison where etat = 'en_cours' order by id").all() as LivraisonRow[]
}

export function ticketsDeLaLivraison(id: number): string[] {
  return (base().prepare('select ticket from livraison_ticket where livraison = ?').all(id) as { ticket: string }[]).map(
    (r) => r.ticket,
  )
}

/** Les tickets partis dans une livraison faite : ils sortent d'« À livrer ». */
export function ticketsLivres(): string[] {
  return (
    base()
      .prepare(
        "select distinct lt.ticket from livraison_ticket lt join livraison l on l.id = lt.livraison where l.etat = 'faite'",
      )
      .all() as { ticket: string }[]
  ).map((r) => r.ticket)
}

export function lierSessionLivraison(id: number, session: string, dossier: string): void {
  base().prepare('update livraison set session = ?, dossier = ? where id = ?').run(session, dossier, id)
}

/** Finir une livraison en cours ; une livraison finie ne change plus. */
export function finirLivraison(id: number, etat: Exclude<EtatLivraison, 'en_cours'>, raison: string): void {
  base()
    .prepare("update livraison set etat = ?, raison = ?, fini_le = ? where id = ? and etat = 'en_cours'")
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
