import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import type { Inventaire } from '../partage/types.js'
import type {
  LigneProjet,
  LigneTicket,
  TicketAPoser,
} from '../partage/entites.js'

/**
 * Ce que la base garde : ce que l'app OBSERVE, et depuis le 2026-10-07 ce qu'elle
 * POSSÈDE — la vie d'un ticket avant qu'il n'arrive sur GitHub.
 *
 * Ce qu'elle ne garde pas : ce que le monde possède déjà — la config MCP dans les
 * dépôts, les secrets dans le trousseau, et le contenu d'un ticket, qui vit dans
 * son fichier. La base tient l'identité et l'état ; le texte est sur le disque,
 * là où un agent l'écrit avec ses propres outils.
 */
let db: DatabaseSync | null = null

/**
 * Le schéma avance par pas numérotés, et SQLite retient où il en est dans
 * `pragma user_version`. Chaque pas ne tourne qu'une fois, dans une
 * transaction : une base à moitié migrée n'existe pas.
 *
 * Pour ajouter une colonne demain : un pas de plus au bout de la liste. Jamais
 * de modification d'un pas déjà livré — les bases qui l'ont passé ne le
 * repasseront pas.
 */
const PAS: { nom: string; applique: (d: DatabaseSync) => void }[] = [
  {
    nom: 'le socle — relevés, réglages, projets, tickets',
    applique: (d) => {
      d.exec(`
        create table if not exists releve (
          id        integer primary key,
          fait_le   text    not null,
          projets   integer not null,
          serveurs  integer not null,
          en_clair  integer not null
        );

        create table if not exists releve_serveur (
          releve_id integer not null references releve(id) on delete cascade,
          projet    text    not null,
          chemin    text    not null,
          serveur   text    not null,
          portee    text    not null,
          commite   integer,
          secret    text    not null
        );

        create index if not exists idx_releve_serveur on releve_serveur(releve_id);

        -- Les réglages de l'app. Clé/valeur : on ne fige pas un schéma pour des
        -- préférences qui bougeront.
        create table if not exists reglage (
          cle    text primary key,
          valeur text not null
        );

        -- Ce que l'utilisateur a DÉCLARÉ. Juste l'identité : l'état git et les
        -- périmètres sont relus sur le disque à chaque fois, pour ne jamais mentir.
        create table if not exists projet (
          chemin    text primary key,
          slug      text not null,
          nom       text not null,
          ajoute_le text not null
        );

        -- Un ticket naît ici et n'arrive sur GitHub qu'à la fin, comme trace.
        -- La base ne porte que son identité et son état : son texte vit dans
        -- son fichier, là où un agent l'écrit avec ses propres outils.
        create table if not exists ticket (
          id      text primary key,
          projet  text not null,
          slug    text not null,
          type    text not null,
          titre   text not null default '',
          etat    text not null default 'brouillon',
          cree_le text not null,
          maj_le  text not null
        );
      `)
    },
  },
  {
    nom: "l'identifiant de session, gardé sur le ticket",
    applique: (d) => ajouteColonne(d, 'ticket', 'session', "text not null default ''"),
  },
]

/** Ajoute une colonne si elle manque. Vérifié, pas tenté puis rattrapé. */
function ajouteColonne(d: DatabaseSync, table: string, colonne: string, type: string): void {
  const colonnes = d.prepare(`pragma table_info(${table})`).all() as { name: string }[]
  if (colonnes.some((c) => c.name === colonne)) return
  d.exec(`alter table ${table} add column ${colonne} ${type}`)
}

function migre(d: DatabaseSync): void {
  const [{ user_version: depuis }] = d.prepare('pragma user_version').all() as {
    user_version: number
  }[]
  for (let i = depuis; i < PAS.length; i += 1) {
    d.exec('begin')
    try {
      PAS[i].applique(d)
      d.exec(`pragma user_version = ${i + 1}`)
      d.exec('commit')
    } catch (e) {
      d.exec('rollback')
      throw new Error(`Migration ${i + 1} (${PAS[i].nom}) a échoué : ${(e as Error).message}`)
    }
  }
}

export function ouvre(chemin: string): DatabaseSync {
  if (db) return db
  mkdirSync(dirname(chemin), { recursive: true })
  db = new DatabaseSync(chemin)
  db.exec('pragma journal_mode = wal')
  migre(db)
  return db
}

const enClair = (s: string): boolean => s === 'en-dur' || s === 'argv'

/** Range un relevé et rend ce qui a changé depuis le précédent. */
export function enregistre(inv: Inventaire): { avant: number | null; apres: number } {
  const d = ouvre(cheminBase())
  const serveurs = inv.projets.flatMap((p) => p.serveurs)
  const apres = serveurs.filter((s) => enClair(s.secret)).length

  const precedent = d
    .prepare('select en_clair from releve order by id desc limit 1')
    .get() as { en_clair: number } | undefined

  const { lastInsertRowid } = d
    .prepare('insert into releve (fait_le, projets, serveurs, en_clair) values (?, ?, ?, ?)')
    .run(inv.releveLe, inv.projets.length, serveurs.length, apres)

  const ligne = d.prepare(
    'insert into releve_serveur (releve_id, projet, chemin, serveur, portee, commite, secret) values (?, ?, ?, ?, ?, ?, ?)',
  )
  for (const p of inv.projets)
    for (const s of p.serveurs)
      ligne.run(
        lastInsertRowid as number,
        p.nom,
        p.chemin,
        s.nom,
        s.portee,
        s.commite === null ? null : s.commite ? 1 : 0,
        s.secret,
      )

  return { avant: precedent?.en_clair ?? null, apres }
}

export function cheminBase(): string {
  // posé par le processus principal au démarrage (app.getPath('userData'))
  return process.env['ATELIER_BASE'] ?? join(process.cwd(), 'atelier.db')
}

export function projetsDeclares(): Pick<LigneProjet, 'chemin' | 'slug' | 'nom'>[] {
  return ouvre(cheminBase())
    .prepare('select chemin, slug, nom from projet order by nom')
    .all() as Pick<LigneProjet, 'chemin' | 'slug' | 'nom'>[]
}

export function declare(chemin: string, slug: string, nom: string): void {
  ouvre(cheminBase())
    .prepare('insert or replace into projet (chemin, slug, nom, ajoute_le) values (?, ?, ?, ?)')
    .run(chemin, slug, nom, new Date().toISOString())
}

export function retire(chemin: string): void {
  ouvre(cheminBase()).prepare('delete from projet where chemin = ?').run(chemin)
}

export function reglage(cle: string, defaut: string): string {
  const r = ouvre(cheminBase()).prepare('select valeur from reglage where cle = ?').get(cle) as
    | { valeur: string }
    | undefined
  return r?.valeur ?? defaut
}

export function poseReglage(cle: string, valeur: string): void {
  ouvre(cheminBase())
    .prepare('insert or replace into reglage (cle, valeur) values (?, ?)')
    .run(cle, valeur)
}

export function poseTicket(t: TicketAPoser): void {
  const maintenant = new Date().toISOString()
  ouvre(cheminBase())
    .prepare(
      `insert into ticket (id, projet, slug, type, titre, etat, cree_le, maj_le)
       values (?, ?, ?, ?, ?, ?, ?, ?)
       on conflict(id) do update set projet=excluded.projet, slug=excluded.slug,
         type=excluded.type, titre=excluded.titre, etat=excluded.etat, maj_le=excluded.maj_le`,
    )
    .run(t.id, t.projet, t.slug, t.type, t.titre, t.etat, maintenant, maintenant)
}

/** La session rattachée à un ticket. Posée au lancement, gardée après coup. */
export function poseSession(id: string, session: string): void {
  ouvre(cheminBase())
    .prepare('update ticket set session = ?, maj_le = ? where id = ?')
    .run(session, new Date().toISOString(), id)
}

export function ticketsLocaux(): LigneTicket[] {
  return ouvre(cheminBase())
    .prepare('select * from ticket order by maj_le desc')
    .all() as LigneTicket[]
}

export function oublieTicket(id: string): void {
  ouvre(cheminBase()).prepare('delete from ticket where id = ?').run(id)
}
