import { createHash } from 'node:crypto'
import { renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { open, dbPath, setSetting } from './db.js'
import type { Cipher } from './figmaAccounts.js'
import { leaksIn, MIN_SECRET_LENGTH } from '../shared/redact.js'
import { envFileTarget, projectEnvFiles, readEnvFile, writeEnvValue } from '../shared/envFile.mjs'
import { GLOBAL, PROJECT, scopeOf, valueKindOf, type ValueKind, type VaultScope } from '../shared/vault.mjs'
import { SEAL_KEY_SETTING, sealKeys, unseal } from '../shared/sealed.mjs'

/**
 * Jarvis's vault (« Coffre de Jarvis » on screen): what Jarvis and its tools need — a tool's token (Figma, Supabase…),
 * the test account's password. The person's app reads its own variables from the repo's `.env` files, which Jarvis
 * writes and never copies here (shared/vault.mjs has the rule). A name and a value, encrypted the moment it arrives
 * (Electron's safeStorage, the macOS keychain), decrypted only to go into a session's environment or a command Jarvis
 * runs. Never in a file of the repo, never in an argument, never sent back to the screen.
 *
 * Two scopes: `project`, this project's only; `global`, every project's — the ones added later too — but those that
 * switched it off (`secret_off`). Precedence: a session's environment takes the global secrets first, then the
 * project's, so a name in both is the project's.
 */
export type SecretScope = VaultScope
export type SecretInfo = {
  name: string
  scope: SecretScope
  /** a global secret this project switched off: it doesn't reach the project's sessions */
  off: boolean
  updated_at: string
  /** when its value was last seen in clear in a session's transcript; cleared once the value changes */
  leaked_at: string | null
}

const NAME = /^[A-Z][A-Z0-9_]{1,63}$/
export const validName = (n: string): boolean => NAME.test(n)

const db = () => open(dbPath())
const fingerprint = (v: string): string => createHash('sha256').update(v).digest('hex').slice(0, 12)
/** The `project` column of a row: a global secret belongs to none. */
const ownerOf = (scope: SecretScope, project: string): string => (scope === GLOBAL ? '' : project)

export function setSecret(cipher: Cipher, scope: SecretScope, project: string, name: string, value: string): { ok: boolean; reason: string } {
  if (!validName(name)) return { ok: false, reason: 'name' }
  if (!value) return { ok: false, reason: 'empty' }
  if (!cipher.available()) return { ok: false, reason: 'encryption' }
  db()
    .prepare(
      `insert into secret (scope, project, name, value, fingerprint, updated_at) values (?, ?, ?, ?, ?, ?)
       on conflict(scope, project, name) do update set value = excluded.value, fingerprint = excluded.fingerprint, updated_at = excluded.updated_at`,
    )
    .run(scope, ownerOf(scope, project), name, cipher.encrypt(value), fingerprint(value), new Date().toISOString())
  // A new value: the old one may have leaked, this one hasn't.
  forgetLeaks(scope, project, name)
  return { ok: true, reason: '' }
}

export function removeSecret(scope: SecretScope, project: string, name: string): void {
  db().prepare('delete from secret where scope = ? and project = ? and name = ?').run(scope, ownerOf(scope, project), name)
  if (scope === GLOBAL) db().prepare('delete from secret_off where name = ?').run(name)
  forgetLeaks(scope, project, name)
}

const forgetLeaks = (scope: SecretScope, project: string, name: string): void => {
  db().prepare('delete from secret_leak where scope = ? and project = ? and name = ?').run(scope, ownerOf(scope, project), name)
}

/** A global secret switched off for one project (its sessions don't get it), or on again. */
export function setGlobalOff(project: string, name: string, off: boolean): void {
  if (off) db().prepare('insert or ignore into secret_off (project, name) values (?, ?)').run(project, name)
  else db().prepare('delete from secret_off where project = ? and name = ?').run(project, name)
}

/**
 * What the screen sees: names and scope, never a value. A project: its own, then every global one, `off` when it
 * switched it off. No project (the Coffre in the settings): the global ones.
 */
export function secretsOf(project: string): SecretInfo[] {
  const off = new Set((db().prepare('select name from secret_off where project = ?').all(project) as { name: string }[]).map((r) => r.name))
  const rows = db()
    .prepare(
      `select s.scope, s.name, s.updated_at,
         (select max(found_at) from secret_leak l where l.scope = s.scope and l.project = s.project and l.name = s.name) as leaked_at
       from secret s where (s.scope = ? and s.project = ? and ? != '') or s.scope = ? order by s.scope desc, s.name`,
    )
    .all(PROJECT, project, project, GLOBAL) as { scope: SecretScope; name: string; updated_at: string; leaked_at: string | null }[]
  return rows.map((r) => ({ ...r, off: r.scope === GLOBAL && off.has(r.name) }))
}

/** One secret's clear value, for the clipboard on a click (never the screen); null when missing or unreadable here. */
export function secretValue(cipher: Cipher, scope: SecretScope, project: string, name: string): string | null {
  if (!cipher.available()) return null
  const r = db().prepare('select value from secret where scope = ? and project = ? and name = ?').get(scope, ownerOf(scope, project), name) as
    | { value: Uint8Array }
    | undefined
  if (!r) return null
  try {
    return cipher.decrypt(Buffer.from(r.value))
  } catch {
    return null
  }
}

/**
 * The environment a project's sessions and commands receive: the global secrets it didn't switch off, then the
 * project's — which win on a same name. No project: the global ones.
 */
export function envFor(cipher: Cipher, project: string): Record<string, string> {
  if (!cipher.available()) return {}
  const env: Record<string, string> = {}
  const rows = db()
    .prepare(
      `select scope, name, value from secret
       where (scope = ? and name not in (select name from secret_off where project = ?)) or (scope = ? and project = ? and ? != '')
       order by case scope when ? then 0 else 1 end`,
    )
    .all(GLOBAL, project, PROJECT, project, project, GLOBAL) as { scope: string; name: string; value: Uint8Array }[]
  for (const r of rows) {
    try {
      env[r.name] = cipher.decrypt(Buffer.from(r.value))
    } catch {
      /* a value encrypted by another machine: left out, the screen shows it missing */
    }
  }
  return env
}

// ── A live session's `secrets.env` ──

/**
 * What a command sources to get the project's secrets: every one of them, quoted for `sh`. The session's own
 * environment is fixed when it starts — a mission's brain and its subagents live long — so a secret given since
 * reaches it only through this file.
 */
export const secretsFileText = (env: Record<string, string>): string =>
  Object.entries(env)
    .map(([name, value]) => `${name}='${value.replace(/'/g, `'\\''`)}'\n`)
    .join('')

/**
 * The `secrets.env` of every live session, kept current: written as a session starts, rewritten for each live
 * session of a project whenever one of its secrets changes — every live session's for a global one —, deleted as
 * the session ends. Outside the repo, owner only; the session's Read tool is denied on it (draft.SECRET_DENY).
 */
export function liveSecretsFiles(cipher: Cipher, pathOf: (folder: string) => string) {
  /** folder → the session that holds it now (one token per start: a conversation resumed is a new one), and its project */
  const live = new Map<string, { token: symbol; project: string }>()
  const write = (folder: string, project: string): void => {
    const file = pathOf(folder)
    try {
      // Whole or not at all: a command may be sourcing it at that instant.
      writeFileSync(`${file}.tmp`, secretsFileText(envFor(cipher, project)), { mode: 0o600 })
      renameSync(`${file}.tmp`, file)
    } catch (e) {
      console.log('[atelier] secrets.env :', e instanceof Error ? e.message : String(e))
    }
  }
  return {
    /** A session starts in this folder; what it returns, called as it ends, deletes the file — unless a newer session holds the folder by then. */
    open(folder: string, project: string): () => void {
      const token = Symbol(folder)
      live.set(folder, { token, project })
      write(folder, project)
      return () => {
        if (live.get(folder)?.token !== token) return
        live.delete(folder)
        rmSync(pathOf(folder), { force: true })
      }
    },
    /** A secret changed: the files of the live sessions it reaches — that project's, or every one for a global secret. */
    refresh(scope: SecretScope, project: string): void {
      for (const [folder, s] of live) if (scope === GLOBAL || s.project === project) write(folder, s.project)
    },
  }
}

// ── A value a session created (secret_set) ──

/**
 * The values sessions create reach the vault sealed (shared/sealed.mjs): this run's key pair is made here, its
 * public half published for the MCP server, its private half kept in this closure only. What an earlier run left
 * waiting can't be opened any more: dropped.
 */
export function sealedInbox() {
  const { publicKey, privateKey } = sealKeys()
  db().exec('delete from secret_pending')
  setSetting(SEAL_KEY_SETTING, publicKey)
  return {
    /** Each value waiting, opened and deleted; one that can't be opened is dropped, said without its value. */
    take(): { scope: SecretScope; project: string; name: string; value: string }[] {
      const rows = db().prepare('select id, scope, project, name, value from secret_pending order by id').all() as {
        id: number
        scope: string
        project: string
        name: string
        value: string
      }[]
      const out: { scope: SecretScope; project: string; name: string; value: string }[] = []
      for (const r of rows) {
        db().prepare('delete from secret_pending where id = ?').run(r.id)
        const value = unseal(privateKey, r.value)
        if (value === null) console.log(`[atelier] secret_set : ${r.name} could not be opened, dropped`)
        else out.push({ scope: scopeOf(r.scope), project: r.project, name: r.name, value })
      }
      return out
    },
  }
}

// ── Leaks: a value seen in clear in a session's transcript ──

/**
 * A `.env` value worth looking for in a transcript: as long as a vault value must be (shared/redact.ts), and not one
 * of the ordinary settings a `.env` also holds — a port, a flag, an environment's name, an address with no
 * credentials —, which a session writes in clear for good reasons.
 */
const secretLike = (v: string): boolean =>
  v.length >= MIN_SECRET_LENGTH &&
  !/^\d+(\.\d+)*$/.test(v) &&
  !/^(true|false|yes|no|on|off|null|none|development|production|staging|test|preview|local)$/i.test(v) &&
  !/^[a-z][a-z0-9+.-]*:\/\/[^@?#\s]*$/i.test(v)

/** A `.env` leak's row name: the variable and its value's fingerprint, so a new value clears it. */
const envLeakName = (name: string, value: string): string => `${name}:${fingerprint(value)}`

/**
 * Note the secrets whose value appears in this text, read from a session's transcript: the vault's that reach the
 * project, and the values of its git-ignored `.env` files — read here, sent nowhere. The transcript stays on disk in
 * clear (Claude Code writes it): the only remedy is a new value, so the screen says "to change".
 */
export function recordLeaks(cipher: Cipher, project: string, session: string, text: string): string[] {
  const env = envFor(cipher, project)
  const own = new Set(
    (db().prepare('select name from secret where scope = ? and project = ?').all(PROJECT, project) as { name: string }[]).map((r) => r.name),
  )
  const insert = db().prepare('insert or ignore into secret_leak (scope, project, name, session, found_at) values (?, ?, ?, ?, ?)')
  const now = new Date().toISOString()
  const found = leaksIn(text, env)
  for (const name of found) insert.run(own.has(name) ? PROJECT : GLOBAL, own.has(name) ? project : '', name, session, now)
  const seen = new Set(found)
  for (const file of projectEnvFiles(project))
    for (const [name, value] of Object.entries(readEnvFile(join(project, file)))) {
      if (!secretLike(value) || !leaksIn(text, { [name]: value }).length) continue
      insert.run('env', project, envLeakName(name, value), session, now)
      if (!seen.has(name)) found.push(name), seen.add(name)
    }
  return found
}

// ── A project's own `.env` files ──

/**
 * The names the project's git-ignored `.env` files hold, by file, for the screen — never a value; `leaked_at` when
 * the value it holds now was seen in a session's transcript.
 */
export function envSecretsOf(project: string): { file: string; names: { name: string; leaked_at: string | null }[] }[] {
  const leaks = new Map(
    (db().prepare("select name, max(found_at) as at from secret_leak where scope = 'env' and project = ? group by name").all(project) as { name: string; at: string }[]).map(
      (r) => [r.name, r.at],
    ),
  )
  return projectEnvFiles(project).map((file) => ({
    file,
    names: Object.entries(readEnvFile(join(project, file))).map(([name, value]) => ({ name, leaked_at: leaks.get(envLeakName(name, value)) ?? null })),
  }))
}

/**
 * The project's own `.env` files that hold `name` with a value, as paths from the project (".env", "api/.env.local").
 * Several may: the person picks one, Jarvis never guesses which environment is meant. The values stay in the main
 * process: the screen only learns where they are.
 */
export function envFilesHolding(project: string, name: string): string[] {
  return projectEnvFiles(project).filter((f) => readEnvFile(join(project, f))[name])
}

/**
 * The values of a project's own `.env` files. They stay where they are — the app reads them, Jarvis never copies
 * them into its vault — and are read here only so the screen can mask them like the vault's.
 */
export function envFileValues(project: string): string[] {
  return projectEnvFiles(project).flatMap((f) => Object.values(readEnvFile(join(project, f))).filter(Boolean))
}

// ── Requests: a session asks, the person pastes, the value goes where it belongs ──

export type SecretRequest = {
  id: number
  project: string
  folder: string
  session: string
  name: string
  why: string
  /** an app variable: the repo's `.env` file it goes to, from the project; '' for a secret of Jarvis's (the vault) */
  file: string
  /** a secret of Jarvis's: `project` for this project only, `global` for every project (a global MCP server's token) */
  scope: SecretScope
  /** what the value is, as the session said: pasted text, or a file the person picks (its path, or its text) */
  kind: ValueKind
  created_at: string
}

export function pendingRequests(): SecretRequest[] {
  return (db().prepare('select id, project, folder, session, name, why, file, scope, kind, created_at from secret_request where answered_at is null order by id').all() as SecretRequest[]).map(
    (r) => ({ ...r, scope: scopeOf(r.scope), kind: valueKindOf(r.kind) }),
  )
}

/**
 * Close the requests nobody can receive any more (Theo, 2026-11-03: a dead session's request stayed on screen): every
 * one at Jarvis's start — no session outlives it, the tool call that waited is gone —, or, as a session starts in a
 * folder, those its earlier sessions left there.
 */
export function dropOrphanRequests(folder?: string, keep?: string): void {
  const now = new Date().toISOString()
  if (folder === undefined) db().prepare("update secret_request set answered_at = ?, answer = 'gone' where answered_at is null").run(now)
  else db().prepare("update secret_request set answered_at = ?, answer = 'gone' where answered_at is null and folder = ? and session != ?").run(now, folder, keep ?? '')
}

/**
 * Answer a request: the value stored (never returned to the session), or refused. An app variable goes to the `.env`
 * file the request names, and only there: the app and the person's own commands read it where it already belongs.
 * A secret of Jarvis's goes to the vault, global (every project) or this project's.
 */
export function answerRequest(cipher: Cipher, id: number, value: string | null): { ok: boolean; reason: string } {
  const r = db().prepare('select project, name, file, scope from secret_request where id = ? and answered_at is null').get(id) as
    | { project: string; name: string; file: string; scope: string }
    | undefined
  if (!r) return { ok: false, reason: 'gone' }
  if (value !== null && r.file) {
    if (!value) return { ok: false, reason: 'empty' }
    const target = envFileTarget(r.project, r.file)
    if (!target.ok) return { ok: false, reason: 'file' }
    const w = writeEnvValue(target.path, r.name, value)
    if (!w.ok) return w
  } else if (value !== null) {
    const s = setSecret(cipher, scopeOf(r.scope), r.project, r.name, value)
    if (!s.ok) return s
  }
  const answer = value === null ? 'refused' : r.file ? 'written' : 'stored'
  db().prepare('update secret_request set answered_at = ?, answer = ? where id = ?').run(new Date().toISOString(), answer, id)
  return { ok: true, reason: '' }
}

/**
 * Answer a request with a `.env` file of the project that already holds the name: one value, one place — nothing is
 * copied, into the vault or another `.env`. The request closes as `in-env` with that file, and the session is told
 * to load it in the command that needs it.
 */
export function answerFromEnv(id: number, file: string): { ok: boolean; reason: string } {
  const r = pendingRequests().find((x) => x.id === id)
  if (!r) return { ok: false, reason: 'gone' }
  if (!envFilesHolding(r.project, r.name).includes(file)) return { ok: false, reason: 'not-in-env' }
  db().prepare("update secret_request set answered_at = ?, answer = 'in-env', file = ? where id = ?").run(new Date().toISOString(), file, id)
  return { ok: true, reason: '' }
}
