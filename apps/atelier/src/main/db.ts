import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import type { Inventory } from '../shared/types.js'
import type {
  ProjectRow,
  TicketRow,
  TicketInput,
} from '../shared/entities.js'

/**
 * Ce que la base garde : ce que l'app OBSERVE, et depuis le 2026-10-07 ce qu'elle
 * POSSÈDE — la vie d'un ticket avant qu'il n'arrive sur GitHub.
 *
 * Ce qu'elle ne garde pas : ce que le monde possède déjà — la config MCP dans les
 * dépôts, les secrets dans le trousseau, et le contenu d'un ticket, qui vit dans
 * son file. La base tient l'identité et l'état ; le text est sur le disque,
 * là où un agent l'écrit avec ses propres outils.
 */
let db: DatabaseSync | null = null

/**
 * Le schéma avance par pas numérotés, et SQLite retient où il en est dans
 * `pragma user_version`. Chaque pas ne isRunning qu'une fois, dans une
 * transaction : une base à moitié migrée n'existe pas.
 *
 * Pour addProject une column demain : un pas de plus au bout de la list. Jamais
 * de modification d'un pas déjà livré — les bases qui l'ont passé ne le
 * repasseront pas.
 */
const STEPS: { name: string; run: (d: DatabaseSync) => void }[] = [
  {
    name: 'le socle — relevés, réglages, projects, tickets',
    run: (d) => {
      d.exec(`
        create table if not exists survey (
          id        integer primary key,
          fait_le   text    not null,
          projects   integer not null,
          servers  integer not null,
          en_clair  integer not null
        );

        create table if not exists releve_serveur (
          releve_id integer not null references survey(id) on delete cascade,
          project    text    not null,
          path    text    not null,
          server   text    not null,
          portee    text    not null,
          commite   integer,
          secret    text    not null
        );

        create index if not exists idx_releve_serveur on releve_serveur(releve_id);

        -- Les réglages de l'app. Clé/value : on ne fige pas un schéma pour des
        -- préférences qui bougeront.
        create table if not exists setting (
          key    text primary key,
          value text not null
        );

        -- Ce que l'user a DÉCLARÉ. Juste l'identité : l'état git et les
        -- périmètres sont relus sur le disque à chaque fois, pour ne jamais mentir.
        create table if not exists project (
          path    text primary key,
          slug      text not null,
          name       text not null,
          ajoute_le text not null
        );

        -- Un ticket naît ici et n'arrive sur GitHub qu'à la onExit, comme trace.
        -- La base ne children que son identité et son état : son text vit dans
        -- son file, là où un agent l'écrit avec ses propres outils.
        create table if not exists ticket (
          id      text primary key,
          project  text not null,
          slug    text not null,
          type    text not null,
          title   text not null default '',
          state    text not null default 'draft',
          cree_le text not null,
          maj_le  text not null
        );
      `)
    },
  },
  {
    name: "l'identifiant de session, gardé sur le ticket",
    run: (d) => addColumn(d, 'ticket', 'session', "text not null default ''"),
  },
]

/** Ajoute une column si elle manque. Vérifié, pas tenté puis rattrapé. */
function addColumn(d: DatabaseSync, table: string, column: string, type: string): void {
  const existing = d.prepare(`pragma table_info(${table})`).all() as { name: string }[]
  if (existing.some((c) => c.name === column)) return
  d.exec(`alter table ${table} add column ${column} ${type}`)
}

function migrate(d: DatabaseSync): void {
  const [{ user_version: depuis }] = d.prepare('pragma user_version').all() as {
    user_version: number
  }[]
  for (let i = depuis; i < STEPS.length; i += 1) {
    d.exec('begin')
    try {
      STEPS[i].run(d)
      d.exec(`pragma user_version = ${i + 1}`)
      d.exec('commit')
    } catch (e) {
      d.exec('rollback')
      throw new Error(`Migration ${i + 1} (${STEPS[i].name}) a échoué : ${(e as Error).message}`)
    }
  }
}

export function open(path: string): DatabaseSync {
  if (db) return db
  mkdirSync(dirname(path), { recursive: true })
  db = new DatabaseSync(path)
  db.exec('pragma journal_mode = wal')
  migrate(db)
  return db
}

const isExposed = (s: string): boolean => s === 'en-dur' || s === 'argv'

/** Range un relevé et rend ce qui a changé depuis le précédent. */
export function record(inv: Inventory): { avant: number | null; apres: number } {
  const d = open(dbPath())
  const servers = inv.projects.flatMap((p) => p.servers)
  const apres = servers.filter((s) => isExposed(s.secret)).length

  const previous = d
    .prepare('select en_clair from survey order by id desc limit 1')
    .get() as { en_clair: number } | undefined

  const { lastInsertRowid } = d
    .prepare('insert into survey (fait_le, projects, servers, en_clair) values (?, ?, ?, ?)')
    .run(inv.releveLe, inv.projects.length, servers.length, apres)

  const row = d.prepare(
    'insert into releve_serveur (releve_id, project, path, server, portee, commite, secret) values (?, ?, ?, ?, ?, ?, ?)',
  )
  for (const p of inv.projects)
    for (const s of p.servers)
      row.run(
        lastInsertRowid as number,
        p.name,
        p.path,
        s.name,
        s.portee,
        s.commite === null ? null : s.commite ? 1 : 0,
        s.secret,
      )

  return { avant: previous?.en_clair ?? null, apres }
}

export function dbPath(): string {
  // posé par le processus principal au démarrage (app.getPath('userData'))
  return process.env['ATELIER_BASE'] ?? join(process.cwd(), 'atelier.db')
}

export function declaredProjects(): Pick<ProjectRow, 'path' | 'slug' | 'name'>[] {
  return open(dbPath())
    .prepare('select path, slug, name from project order by name')
    .all() as Pick<ProjectRow, 'path' | 'slug' | 'name'>[]
}

export function declareProject(path: string, slug: string, name: string): void {
  open(dbPath())
    .prepare('insert or replace into project (path, slug, name, ajoute_le) values (?, ?, ?, ?)')
    .run(path, slug, name, new Date().toISOString())
}

export function forgetProject(path: string): void {
  open(dbPath()).prepare('delete from project where path = ?').run(path)
}

export function setting(key: string, defaut: string): string {
  const r = open(dbPath()).prepare('select value from setting where key = ?').get(key) as
    | { value: string }
    | undefined
  return r?.value ?? defaut
}

export function setSetting(key: string, value: string): void {
  open(dbPath())
    .prepare('insert or replace into setting (key, value) values (?, ?)')
    .run(key, value)
}

export function putTicket(t: TicketInput): void {
  const maintenant = new Date().toISOString()
  open(dbPath())
    .prepare(
      `insert into ticket (id, project, slug, type, title, state, cree_le, maj_le)
       values (?, ?, ?, ?, ?, ?, ?, ?)
       on conflict(id) do update set project=excluded.project, slug=excluded.slug,
         type=excluded.type, title=excluded.title, state=excluded.state, maj_le=excluded.maj_le`,
    )
    .run(t.id, t.project, t.slug, t.type, t.title, t.state, maintenant, maintenant)
}

/** La session rattachée à un ticket. Posée au lancement, gardée après coup. */
export function setTicketSession(id: string, session: string): void {
  open(dbPath())
    .prepare('update ticket set session = ?, maj_le = ? where id = ?')
    .run(session, new Date().toISOString(), id)
}

export function localTickets(): TicketRow[] {
  return open(dbPath())
    .prepare('select * from ticket order by maj_le desc')
    .all() as TicketRow[]
}

export function deleteTicket(id: string): void {
  open(dbPath()).prepare('delete from ticket where id = ?').run(id)
}
