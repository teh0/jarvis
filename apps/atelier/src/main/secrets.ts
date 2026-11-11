import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { open, dbPath } from './db.js'
import type { Cipher } from './figmaAccounts.js'
import { parse } from 'dotenv'
import { leaksIn } from '../shared/redact.js'
import { envFileTarget, writeEnvValue } from '../shared/envFile.mjs'

/**
 * A project's secrets (a project's secrets): what Jarvis itself needs to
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
  /** a studio secret given to every project (`EVERYWHERE`): a global MCP server's token, say */
  everywhere: boolean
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

/**
 * The link that gives a studio secret to every project, the ones added later too: what a server of Jarvis's list for
 * every project reads (main/mcp.ts globalFile).
 */
export const EVERYWHERE = '*'

export function linkStudioSecret(project: string, name: string, on: boolean): void {
  if (on) db().prepare('insert or ignore into secret_link (project, name) values (?, ?)').run(project, name)
  else db().prepare('delete from secret_link where project = ? and name = ?').run(project, name)
}

/** What the screen sees: names, scope, whether a studio secret is linked here. Never a value. */
export function secretsOf(project: string): SecretInfo[] {
  const linkRows = db().prepare('select project, name from secret_link where project = ? or project = ?').all(project, EVERYWHERE) as { project: string; name: string }[]
  const links = new Set(linkRows.map((r) => r.name))
  const everywhere = new Set(linkRows.filter((r) => r.project === EVERYWHERE).map((r) => r.name))
  const rows = db()
    .prepare(
      `select s.scope, s.name, s.updated_at,
         (select max(found_at) from secret_leak l where l.scope = s.scope and l.project = s.project and l.name = s.name) as leaked_at
       from secret s where (s.scope = 'project' and s.project = ?) or s.scope = 'studio' order by s.scope, s.name`,
    )
    .all(project) as { scope: SecretScope; name: string; updated_at: string; leaked_at: string | null }[]
  return rows.map((r) => ({ ...r, linked: r.scope === 'project' || links.has(r.name), everywhere: r.scope === 'studio' && everywhere.has(r.name) }))
}

/** One secret's clear value, for the clipboard on a click (never the screen); null when missing or unreadable here. */
export function secretValue(cipher: Cipher, scope: SecretScope, project: string, name: string): string | null {
  if (!cipher.available()) return null
  const r = db()
    .prepare('select value from secret where scope = ? and name = ? and (? = \'studio\' or project = ?)')
    .get(scope, name, scope, project) as { value: Uint8Array } | undefined
  if (!r) return null
  try {
    return cipher.decrypt(Buffer.from(r.value))
  } catch {
    return null
  }
}

/**
 * The environment a project's sessions and commands receive: the linked studio secrets, then the project's (which
 * win). No project: those given to every project only.
 */
export function envFor(cipher: Cipher, project: string): Record<string, string> {
  if (!cipher.available()) return {}
  const env: Record<string, string> = {}
  const rows = db()
    .prepare(
      `select scope, name, value from secret
       where (scope = 'studio' and name in (select name from secret_link where project = ? or project = ?)) or (scope = 'project' and project = ?)
       order by case scope when 'studio' then 0 else 1 end`,
    )
    .all(project, EVERYWHERE, project) as { scope: string; name: string; value: Uint8Array }[]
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
 * session of a project whenever one of its secrets (or a studio secret linked to it) changes, deleted as the
 * session ends. Outside the repo, owner only; the session's Read tool is denied on it (draft.SECRET_DENY).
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
    /** A secret changed: the files of that project's live sessions; every project's for a studio secret (no project). */
    refresh(project?: string): void {
      for (const [folder, s] of live) if (project === undefined || s.project === project) write(folder, s.project)
    },
  }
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

export type SecretRequest = {
  id: number
  project: string
  folder: string
  session: string
  name: string
  why: string
  /** an app variable: the repo's `.env` file it goes to, from the project; '' for a secret of Jarvis's (the store) */
  file: string
  /** a secret of Jarvis's: `project` for this project only, `all` for every project (a global MCP server's token) */
  scope: 'project' | 'all'
  created_at: string
}

export function pendingRequests(): SecretRequest[] {
  return db().prepare('select id, project, folder, session, name, why, file, scope, created_at from secret_request where answered_at is null order by id').all() as SecretRequest[]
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
  } else if (value !== null && r.scope === 'all') {
    // For every project: a studio secret, linked everywhere.
    const s = setSecret(cipher, 'studio', '', r.name, value)
    if (!s.ok) return s
    linkStudioSecret(EVERYWHERE, r.name, true)
  } else if (value !== null) {
    const s = setSecret(cipher, 'project', r.project, r.name, value)
    if (!s.ok) return s
  }
  const answer = value === null ? 'refused' : r.file ? 'written' : 'stored'
  db().prepare('update secret_request set answered_at = ?, answer = ? where id = ?').run(new Date().toISOString(), answer, id)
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
/** A `.env` file read as dotenv reads it (quotes, inline comments, `export`, multi-line values): one parser, the app's. */
function readEnv(file: string): Record<string, string> {
  try {
    return parse(readFileSync(file, 'utf8'))
  } catch {
    return {}
  }
}

/**
 * The project's own `.env` files that hold `name` with a value, as paths from the project (".env", "api/.env.local").
 * Several may: the person picks one, Jarvis never guesses which environment is meant. The values stay in the main
 * process: the screen only learns where they are.
 */
export function envFilesHolding(project: string, name: string): string[] {
  return envFiles(project).filter((f) => readEnv(f)[name]).map((f) => relative(project, f))
}

/** Answer a request with the value one of the project's `.env` files holds (one `envFilesHolding` named), read here only. */
export function answerFromEnv(cipher: Cipher, id: number, file: string): { ok: boolean; reason: string } {
  const r = pendingRequests().find((x) => x.id === id)
  if (!r) return { ok: false, reason: 'gone' }
  if (!envFilesHolding(r.project, r.name).includes(file)) return { ok: false, reason: 'not-in-env' }
  return answerRequest(cipher, id, readEnv(join(r.project, file))[r.name])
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
      out.push(...Object.values(readEnv(f)).filter(Boolean))
    } catch {
      /* unreadable: nothing to mask */
    }
  }
  return out
}
