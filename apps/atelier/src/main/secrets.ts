import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { open, dbPath } from './db.js'
import type { Cipher } from './figmaAccounts.js'
import { leaksIn } from '../shared/redact.js'

/**
 * A project's secrets (« Les secrets d'un projet »): what Jarvis itself needs to
 * work on the project — a tool's token (Figma, Supabase…), the test account's
 * password. The app's own variables stay in its `.env` files, never copied here.
 * A name and a value,
 * encrypted the moment it arrives (Electron's safeStorage, the macOS keychain),
 * decrypted only to go into a session's environment or a command Jarvis runs.
 * Never in a file of the repo, never in an argument, never sent back to the
 * screen. Two scopes: the project's own, and the studio's, which reaches a
 * project only once linked to it.
 */
export type SecretScope = 'project' | 'studio'
export type SecretInfo = {
  name: string
  scope: SecretScope
  linked: boolean
  updated_at: string
  /** when its value was last seen in clear in a session's transcript; cleared once the value changes */
  leaked_at: string | null
}

const NAME = /^[A-Z][A-Z0-9_]{1,63}$/
export const validName = (n: string): boolean => NAME.test(n)

const db = () => open(dbPath())
const fingerprint = (v: string): string => createHash('sha256').update(v).digest('hex').slice(0, 12)

export function setSecret(cipher: Cipher, scope: SecretScope, project: string, name: string, value: string): { ok: boolean; reason: string } {
  if (!validName(name)) return { ok: false, reason: 'name' }
  if (!value) return { ok: false, reason: 'empty' }
  if (!cipher.available()) return { ok: false, reason: 'encryption' }
  db()
    .prepare(
      `insert into secret (scope, project, name, value, fingerprint, updated_at) values (?, ?, ?, ?, ?, ?)
       on conflict(scope, project, name) do update set value = excluded.value, fingerprint = excluded.fingerprint, updated_at = excluded.updated_at`,
    )
    .run(scope, scope === 'studio' ? '' : project, name, cipher.encrypt(value), fingerprint(value), new Date().toISOString())
  // A new value: the old one may have leaked, this one hasn't.
  forgetLeaks(scope, project, name)
  return { ok: true, reason: '' }
}

export function removeSecret(scope: SecretScope, project: string, name: string): void {
  db().prepare('delete from secret where scope = ? and project = ? and name = ?').run(scope, scope === 'studio' ? '' : project, name)
  forgetLeaks(scope, project, name)
}

const forgetLeaks = (scope: SecretScope, project: string, name: string): void => {
  db().prepare('delete from secret_leak where scope = ? and project = ? and name = ?').run(scope, scope === 'studio' ? '' : project, name)
}

export function linkStudioSecret(project: string, name: string, on: boolean): void {
  if (on) db().prepare('insert or ignore into secret_link (project, name) values (?, ?)').run(project, name)
  else db().prepare('delete from secret_link where project = ? and name = ?').run(project, name)
}

/** What the screen sees: names, scope, whether a studio secret is linked here. Never a value. */
export function secretsOf(project: string): SecretInfo[] {
  const links = new Set((db().prepare('select name from secret_link where project = ?').all(project) as { name: string }[]).map((r) => r.name))
  const rows = db()
    .prepare(
      `select s.scope, s.name, s.updated_at,
         (select max(found_at) from secret_leak l where l.scope = s.scope and l.project = s.project and l.name = s.name) as leaked_at
       from secret s where (s.scope = 'project' and s.project = ?) or s.scope = 'studio' order by s.scope, s.name`,
    )
    .all(project) as { scope: SecretScope; name: string; updated_at: string; leaked_at: string | null }[]
  return rows.map((r) => ({ ...r, linked: r.scope === 'project' || links.has(r.name) }))
}

/** The environment a project's sessions and commands receive: the linked studio secrets, then the project's (which win). */
export function envFor(cipher: Cipher, project: string): Record<string, string> {
  if (!project || !cipher.available()) return {}
  const env: Record<string, string> = {}
  const rows = db()
    .prepare(
      `select scope, name, value from secret
       where (scope = 'studio' and name in (select name from secret_link where project = ?)) or (scope = 'project' and project = ?)
       order by case scope when 'studio' then 0 else 1 end`,
    )
    .all(project, project) as { scope: string; name: string; value: Uint8Array }[]
  for (const r of rows) {
    try {
      env[r.name] = cipher.decrypt(Buffer.from(r.value))
    } catch {
      /* a value encrypted by another machine: left out, the screen shows it missing */
    }
  }
  return env
}

// ── Leaks: a value seen in clear in a session's transcript ──

/**
 * Note the project's secrets whose value appears in this text, read from a
 * session's transcript. The transcript stays on disk in clear (Claude Code
 * writes it): the only remedy is a new value, so the screen says "to change".
 */
export function recordLeaks(cipher: Cipher, project: string, session: string, text: string): string[] {
  const env = envFor(cipher, project)
  const found = leaksIn(text, env)
  if (found.length === 0) return []
  const own = new Set(
    (db().prepare("select name from secret where scope = 'project' and project = ?").all(project) as { name: string }[]).map((r) => r.name),
  )
  const insert = db().prepare('insert or ignore into secret_leak (scope, project, name, session, found_at) values (?, ?, ?, ?, ?)')
  const now = new Date().toISOString()
  for (const name of found) insert.run(own.has(name) ? 'project' : 'studio', own.has(name) ? project : '', name, session, now)
  return found
}

// ── Requests: a session asks, the person pastes, the value goes to the store ──

export type SecretRequest = { id: number; project: string; folder: string; session: string; name: string; why: string; created_at: string }

export function pendingRequests(): SecretRequest[] {
  return db().prepare('select id, project, folder, session, name, why, created_at from secret_request where answered_at is null order by id').all() as SecretRequest[]
}

/** Answer a request: the value stored (never returned to the session), or refused. */
export function answerRequest(cipher: Cipher, id: number, value: string | null): { ok: boolean; reason: string } {
  const r = db().prepare('select project, name from secret_request where id = ? and answered_at is null').get(id) as { project: string; name: string } | undefined
  if (!r) return { ok: false, reason: 'gone' }
  if (value !== null) {
    const s = setSecret(cipher, 'project', r.project, r.name, value)
    if (!s.ok) return s
  }
  db().prepare('update secret_request set answered_at = ?, answer = ? where id = ?').run(new Date().toISOString(), value === null ? 'refused' : 'stored', id)
  return { ok: true, reason: '' }
}

// ── A project's own `.env` files ──


/** The real `.env` files of a project (root and one level down), examples left out. */
function envFiles(project: string): string[] {
  const out: string[] = []
  const dirs = [project, ...readdirSafe(project).filter((d) => !d.startsWith('.') && d !== 'node_modules').map((d) => join(project, d))]
  for (const dir of dirs)
    for (const f of readdirSafe(dir))
      if (/^\.env(\..+)?$/.test(f) && !/(example|exemple|sample|template|dist)$/i.test(f)) out.push(join(dir, f))
  return out
}
function readdirSafe(d: string): string[] {
  try {
    return existsSync(d) ? readdirSync(d) : []
  } catch {
    return []
  }
}
function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of text.split('\n')) {
    const m = /^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*)\s*$/.exec(line)
    if (!m) continue
    out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return out
}

/**
 * The project's own `.env` file that holds `name` with a value, as a path from the project (« .env », « api/.env.local »),
 * or null. The value stays in the main process: the screen only learns where it is.
 */
export function envFileHolding(project: string, name: string): string | null {
  for (const f of envFiles(project)) {
    try {
      if (parseEnv(readFileSync(f, 'utf8'))[name]) return relative(project, f)
    } catch {
      /* unreadable: not there */
    }
  }
  return null
}

/** Answer a request with the value the project's `.env` already holds, read here and nowhere else. */
export function answerFromEnv(cipher: Cipher, id: number): { ok: boolean; reason: string } {
  const r = pendingRequests().find((x) => x.id === id)
  if (!r) return { ok: false, reason: 'gone' }
  const file = envFileHolding(r.project, r.name)
  if (!file) return { ok: false, reason: 'not-in-env' }
  return answerRequest(cipher, id, parseEnv(readFileSync(join(r.project, file), 'utf8'))[r.name])
}

/**
 * The values of a project's own `.env` files. They stay where they are — the
 * app reads them, Jarvis never copies them into its store — and are read here
 * only so the screen can mask them like the store's.
 */
export function envFileValues(project: string): string[] {
  const out: string[] = []
  for (const f of envFiles(project)) {
    try {
      out.push(...Object.values(parseEnv(readFileSync(f, 'utf8'))).filter(Boolean))
    } catch {
      /* unreadable: nothing to mask */
    }
  }
  return out
}
