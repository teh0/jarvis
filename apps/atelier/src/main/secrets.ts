import { createHash } from 'node:crypto'
import { open, dbPath } from './db.js'
import type { Cipher } from './figmaAccounts.js'

/**
 * A project's secrets (« Les secrets d'un projet »): a name and a value,
 * encrypted the moment it arrives (Electron's safeStorage, the macOS keychain),
 * decrypted only to go into a session's environment or a command Jarvis runs.
 * Never in a file of the repo, never in an argument, never sent back to the
 * screen. Two scopes: the project's own, and the studio's, which reaches a
 * project only once linked to it.
 */
export type SecretScope = 'project' | 'studio'
export type SecretInfo = { name: string; scope: SecretScope; linked: boolean; updated_at: string }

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
  return { ok: true, reason: '' }
}

export function removeSecret(scope: SecretScope, project: string, name: string): void {
  db().prepare('delete from secret where scope = ? and project = ? and name = ?').run(scope, scope === 'studio' ? '' : project, name)
}

export function linkStudioSecret(project: string, name: string, on: boolean): void {
  if (on) db().prepare('insert or ignore into secret_link (project, name) values (?, ?)').run(project, name)
  else db().prepare('delete from secret_link where project = ? and name = ?').run(project, name)
}

/** What the screen sees: names, scope, whether a studio secret is linked here. Never a value. */
export function secretsOf(project: string): SecretInfo[] {
  const links = new Set((db().prepare('select name from secret_link where project = ?').all(project) as { name: string }[]).map((r) => r.name))
  const rows = db()
    .prepare("select scope, name, updated_at from secret where (scope = 'project' and project = ?) or scope = 'studio' order by scope, name")
    .all(project) as { scope: SecretScope; name: string; updated_at: string }[]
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
