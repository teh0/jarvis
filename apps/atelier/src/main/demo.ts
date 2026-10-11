import { open, dbPath } from './db.js'
import { methode } from './plugin.js'
import {
  VOIR,
  type DemoRow,
  type EtapeRow,
  type FicheProjet,
  type Voir,
  REGLE_DE_L_ATELIER,
  CHAMPS_MODIFIABLES,
  type ModificationFiche,
} from '../shared/demo.js'

/**
 * La fiche projet et la démo, en base (décisions 012 et 015). Tout est ici,
 * captures comprises : la base se déplace d'un bloc, un dossier d'images non.
 *
 * Les sessions écrivent par le serveur MCP (`src/mcp/server.mjs`), qui parle à
 * la même base : ce module ne fait que lire, mettre en file et clore.
 */

// ── La fiche projet ─────────────────────────────────────────────────────────

export function ficheProjet(projet: string): FicheProjet | null {
  return (open(dbPath()).prepare('select * from fiche_projet where projet = ?').get(projet) ??
    null) as FicheProjet | null
}

/**
 * Écrire la fiche à la main, depuis les réglages du projet. Ce qui est écrit à
 * la main a été vu par quelqu'un : l'essai de l'IA, lui, reste tel quel.
 * Chaque champ qui change entre dans l'historique, au nom de Theo.
 */
export function ecrireFicheProjet(
  projet: string,
  f: Pick<FicheProjet, 'voir' | 'lancer' | 'url' | 'entrer' | 'verifier' | 'garde_fous' | 'livraison'>,
): FicheProjet {
  const voir: Voir | '' = (VOIR as readonly string[]).includes(f.voir) ? f.voir : ''
  const avant = ficheProjet(projet)
  const apres = {
    voir,
    lancer: f.lancer.trim(),
    url: f.url.trim(),
    entrer: f.entrer.trim(),
    verifier: f.verifier.trim(),
    garde_fous: f.garde_fous.trim(),
    livraison: f.livraison.trim(),
  }
  const d = open(dbPath())
  d.prepare(
    `insert into fiche_projet (projet, voir, lancer, url, entrer, verifier, garde_fous, livraison, maj_le)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict(projet) do update set voir = excluded.voir, lancer = excluded.lancer,
       url = excluded.url, entrer = excluded.entrer, verifier = excluded.verifier,
       garde_fous = excluded.garde_fous, livraison = excluded.livraison, maj_le = excluded.maj_le`,
  ).run(projet, ...Object.values(apres), new Date().toISOString())
  for (const champ of CHAMPS_MODIFIABLES) {
    const a = String(avant?.[champ] ?? '')
    if (a !== apres[champ]) noterModification(projet, champ, a, apres[champ], 'main', '', '')
  }
  return ficheProjet(projet)!
}

function noterModification(
  projet: string,
  champ: string,
  avant: string,
  apres: string,
  source: string,
  ticket: string,
  pourquoi: string,
): void {
  open(dbPath())
    .prepare(
      `insert into fiche_historique (projet, champ, avant, apres, source, ticket, pourquoi, le)
       values (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(projet, champ, avant, apres, source, ticket, pourquoi, new Date().toISOString())
}

/** L'historique d'une fiche, le plus récent d'abord. */
export function historiqueFiche(projet: string): ModificationFiche[] {
  return open(dbPath())
    .prepare('select * from fiche_historique where projet = ? order by id desc')
    .all(projet) as ModificationFiche[]
}

/**
 * Revenir à ce qu'un champ valait avant une modification : une ligne de plus
 * dans l'historique, au nom de Theo. L'historique ne se réécrit pas.
 */
export function revenirAvant(id: number): void {
  const d = open(dbPath())
  const m = d.prepare('select * from fiche_historique where id = ?').get(id) as ModificationFiche | undefined
  if (!m || !(CHAMPS_MODIFIABLES as readonly string[]).includes(m.champ)) return
  const actuel = String((ficheProjet(m.projet) as Record<string, unknown> | null)?.[m.champ] ?? '')
  d.prepare(`update fiche_projet set ${m.champ} = ?, maj_le = ? where projet = ?`).run(
    m.avant,
    new Date().toISOString(),
    m.projet,
  )
  noterModification(m.projet, m.champ, actuel, m.avant, 'main', '', `Retour avant la modification du ${m.le.slice(0, 10)}`)
}

// ── Les démos ───────────────────────────────────────────────────────────────

const lireDemo = (r: unknown): DemoRow => r as DemoRow

/** Les démos d'un ticket, de la plus ancienne à la plus récente. */
export function demosDe(ticket: string): DemoRow[] {
  return (open(dbPath()).prepare('select * from demo where ticket = ? order by id').all(ticket) as unknown[]).map(
    lireDemo,
  )
}

/** Les démos qui comptent pour la file : en file, ou en cours. */
export function demosActives(): DemoRow[] {
  return (
    open(dbPath())
      .prepare("select * from demo where etat in ('en_file', 'en_cours') order by id")
      .all() as unknown[]
  ).map(lireDemo)
}

export function demo(id: number): DemoRow | null {
  const r = open(dbPath()).prepare('select * from demo where id = ?').get(id)
  return r ? lireDemo(r) : null
}

/** Les étapes d'une démo, sans les captures (elles se lisent une à une). */
export function etapesDe(demoId: number): EtapeRow[] {
  return (
    open(dbPath())
      .prepare(
        `select id, demo, n, action, attendu, statut, note, fin, capture_chemin,
                (capture is not null) as capture
         from demo_etape where demo = ? order by n`,
      )
      .all(demoId) as (Omit<EtapeRow, 'capture'> & { capture: number })[]
  ).map((e) => ({ ...e, capture: e.capture === 1 }))
}

/** La capture d'une étape, en octets. */
export function captureDe(etapeId: number): Uint8Array | null {
  const r = open(dbPath()).prepare('select capture from demo_etape where id = ?').get(etapeId) as
    | { capture: Uint8Array | null }
    | undefined
  return r?.capture ?? null
}

/** Mettre une démo en file. `priorite` > 0 la fait passer devant. */
export function mettreEnFile(ticket: string, tentative: number, priorite = 0): number {
  const r = open(dbPath())
    .prepare('insert into demo (ticket, tentative, etat, priorite, en_file_le) values (?, ?, ?, ?, ?)')
    .run(ticket, tentative, 'en_file', priorite, new Date().toISOString())
  return Number(r.lastInsertRowid)
}

/**
 * « Lancer la démo maintenant » : la démo du ticket passe devant toutes les
 * autres. Celle qui tourne déjà n'est pas coupée. Rend faux si le ticket a déjà
 * sa démo en cours.
 */
export function passerDevant(ticket: string): boolean {
  const d = open(dbPath())
  const actives = demosActives()
  if (actives.some((x) => x.ticket === ticket && x.etat === 'en_cours')) return false
  const tete = Math.max(0, ...actives.map((x) => x.priorite)) + 1
  const enFile = actives.find((x) => x.ticket === ticket && x.etat === 'en_file')
  if (enFile) {
    d.prepare('update demo set priorite = ? where id = ?').run(tete, enFile.id)
    return true
  }
  const derniere = demosDe(ticket).at(-1)
  mettreEnFile(ticket, (derniere?.tentative ?? 0) + 1, tete)
  return true
}

/** La démo démarre : sa session est née. */
export function demarrer(id: number, session = ''): void {
  open(dbPath())
    .prepare("update demo set etat = 'en_cours', debut = ?, session = ? where id = ?")
    .run(new Date().toISOString(), session, id)
}

export function lierSession(id: number, session: string): void {
  open(dbPath()).prepare('update demo set session = ? where id = ?').run(session, id)
}

/** Clore une démo : son issue, et pourquoi quand aucune étape ne le dit. */
export function clore(id: number, etat: DemoRow['etat'], raison = ''): void {
  open(dbPath())
    .prepare('update demo set etat = ?, fin = ?, raison = ? where id = ?')
    .run(etat, new Date().toISOString(), raison, id)
}

export function poserRetour(id: number, retour: DemoRow['retour']): void {
  open(dbPath()).prepare('update demo set retour = ? where id = ?').run(retour, id)
}

/**
 * Au démarrage de l'atelier, une démo « en cours » ne l'est plus : sa session
 * est morte avec l'atelier d'avant. Elle repart en tête de file, à zéro — un
 * plan à moitié déroulé sur un appareil qu'on a peut-être éteint ne prouve
 * rien.
 */
export function reprendreLesInterrompues(): number {
  const d = open(dbPath())
  const l = d.prepare("select id from demo where etat = 'en_cours'").all() as { id: number }[]
  for (const { id } of l) {
    d.prepare('delete from demo_etape where demo = ?').run(id)
    d.prepare(
      "update demo set etat = 'en_file', priorite = priorite + 1000, debut = null, plan_le = null, session = '' where id = ?",
    ).run(id)
  }
  return l.length
}

// ── La session de démo ──────────────────────────────────────────────────────

/**
 * Le prompt système de la session de démo : un socle court, puis NOTRE méthode
 * (`methodes/demo.md`), posée d'office plutôt qu'invocable — la session la
 * reçoit toujours, elle n'a pas à décider de la lire.
 */
export function consigneDemo(): string {
  return [
    "Tu fais la DÉMO d'un ticket de l'atelier, l'app de bureau du studio Les Ignobles. Une autre",
    "session a écrit le code ; toi, tu ne l'as pas vu s'écrire, et c'est ta qualité. Tu tournes",
    "dans le dossier de travail du ticket : un worktree git sur sa branche.",
    '',
    'TU NE MODIFIES JAMAIS LE CODE. Ni fichier, ni commit, ni branche. Tu lances, tu regardes, tu',
    'rapportes. Ce qui ne va pas, tu le dis dans le rapport de l’étape : le workflow corrigera.',
    '',
    "Les outils de l'atelier (serveur MCP « atelier ») :",
    '- `ticket_read` : le ticket, et le chemin de ses pièces jointes.',
    "- `workflow_lire` : ce que le workflow a écrit — la spec, le plan, le journal et ses décisions.",
    '- `fiche_projet_lire` / `fiche_projet_ecrire` : la fiche du projet — lancer, voir, entrer, vérifier,',
    '  et ses garde-fous, que tu respectes. `fiche_projet_ecrire` seulement pour une fiche qui n’existe pas.',
    '- `fiche_projet_proposer` : proposer de corriger un champ de la fiche ; tu attends l’accord.',
    "- `demander` : poser des questions à l'utilisateur, en cartes dans son interface.",
    "- `appareil` : démarrer un simulateur iOS ou un émulateur Android et le montrer dans l'atelier.",
    "- `apercu` : montrer une page web locale en onglet dans l'atelier.",
    '- `demo_plan` : écrire ton plan de vérification, 3 à 6 étapes.',
    '- `demo_etape` : rapporter une étape, avec sa capture.',
    '',
    `Pour tous les projets : ${REGLE_DE_L_ATELIER}`,
    ...methode('demo'),
  ].join('\n')
}

/** Ce que la session de démo reçoit en démarrant. */
export function kickoffDemo(d: { tentative: number; captures: string }): string {
  return [
    `Fais la démo de ce ticket${d.tentative > 1 ? ` (tentative ${d.tentative} : la précédente a échoué, le workflow a corrigé)` : ''}.`,
    '',
    `Range tes captures dans ${d.captures} — un fichier PNG par étape.`,
    "Commence par ticket_read, puis écris ton plan avec demo_plan AVANT de lire le workflow ; ensuite workflow_lire et fiche_projet_lire.",
  ].join('\n')
}
