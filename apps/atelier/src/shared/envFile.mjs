import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { parse } from 'dotenv'

/**
 * Where an app variable the person gives goes: one of the repo's own `.env` files, the one the app reads it from —
 * any folder, any `.env*` name the project uses. Only general guards: inside the repo, a `.env*` name, and ignored
 * by git, so a secret never lands in a tracked file. Shared by the MCP server (refused at the request) and the
 * main process (checked again as it writes).
 */
export function envFileTarget(repo, file) {
  const rel = String(file ?? '').trim()
  if (!rel) return { ok: false, reason: 'a path from the repo, e.g. apps/api/.env' }
  const path = resolve(repo, rel)
  const inside = (root, p) => {
    const r = relative(root, p)
    return r !== '' && !r.startsWith('..') && !isAbsolute(r)
  }
  if (!inside(repo, path)) return { ok: false, reason: `${rel} is outside the repo` }
  if (!basename(path).startsWith('.env')) return { ok: false, reason: `${rel} isn't a .env file (its name starts with .env)` }
  // A link or a folder link may lead out: what exists of the path is followed to where it really is.
  let probe = path
  while (!existsSync(probe)) probe = dirname(probe)
  try {
    const real = realpathSync(probe)
    const root = realpathSync(repo)
    if (real !== root && !inside(root, real)) return { ok: false, reason: `${rel} leads outside the repo` }
  } catch {
    return { ok: false, reason: `${rel} can't be checked` }
  }
  const relPath = relative(repo, path)
  try {
    execFileSync('git', ['-C', repo, 'check-ignore', '-q', '--', relPath], { stdio: 'ignore' })
  } catch {
    return { ok: false, reason: `${relPath} isn't ignored by git: a secret would end up committed. Add it to the repo's .gitignore first` }
  }
  return { ok: true, path, rel: relPath, reason: '' }
}

/** The value written so that dotenv reads it back the same (and `sh` too, when it sources the file): bare, else quoted. */
export function envLine(name, value) {
  const candidates = [/^[A-Za-z0-9_\-./:@+,]*$/.test(value) ? value : null, `'${value}'`, `"${value}"`, `\`${value}\``]
  for (const c of candidates) if (c !== null && parse(`${name}=${c}\n`)[name] === value) return `${name}=${c}`
  return null
}

/**
 * Set `name` in a `.env` file: its line replaced if it has one, else added at the end; the file (and its folder)
 * created if missing, owner only. Refused rather than written when the result wouldn't read back exactly: the
 * value, and every other variable of the file, as they were.
 */
export function writeEnvValue(path, name, value) {
  const line = envLine(name, value)
  if (line === null) return { ok: false, reason: 'quoting' }
  const before = existsSync(path) ? readFileSync(path, 'utf8') : ''
  const own = new RegExp(`^\\s*(export\\s+)?${name}\\s*=`)
  const lines = before === '' ? [] : before.replace(/\n$/, '').split('\n')
  let placed = false
  const next = []
  for (const l of lines) {
    if (!own.test(l)) next.push(l)
    else if (!placed) {
      next.push(line)
      placed = true
    }
  }
  if (!placed) next.push(line)
  const text = `${next.join('\n')}\n`
  const was = parse(before)
  const now = parse(text)
  delete was[name]
  const kept = Object.keys(was).every((k) => now[k] === was[k]) && Object.keys(now).length === Object.keys(was).length + 1
  if (now[name] !== value || !kept) return { ok: false, reason: 'unsafe' }
  mkdirSync(dirname(path), { recursive: true })
  const fresh = !existsSync(path)
  writeFileSync(path, text, fresh ? { mode: 0o600 } : {})
  if (fresh) chmodSync(path, 0o600)
  return { ok: true, reason: '' }
}

/** The `.env` names that hold names only, made to be read and committed. */
const EXAMPLES = ['.env.example', '.env.sample', '.env.template']

/**
 * Whether a file's name is one of a `.env`'s that may hold values: `.env` itself or any `.env.<something>` (`.env.test`,
 * `.env.staging`, `.env.production.local`…), the examples aside. A session never reads one (main/envGuard.ts).
 */
export function isSecretEnvName(name) {
  return (name === '.env' || name.startsWith('.env.')) && !EXAMPLES.includes(name)
}

/**
 * The project's own `.env` files that may hold values, as paths from the project ("apps/api/.env.local"): its root and
 * two folders down, `node_modules` and hidden folders aside, and only those git ignores — one git tracks is no place
 * for a secret. Not a git repo: none.
 */
export function projectEnvFiles(project) {
  const list = (d) => {
    try {
      return existsSync(d) ? readdirSync(d, { withFileTypes: true }) : []
    } catch {
      return []
    }
  }
  const found = []
  const walk = (rel, depth) => {
    for (const e of list(join(project, rel))) {
      const path = rel ? `${rel}/${e.name}` : e.name
      if (e.isFile() && isSecretEnvName(e.name)) found.push(path)
      else if (e.isDirectory() && depth < 2 && !e.name.startsWith('.') && e.name !== 'node_modules') walk(path, depth + 1)
    }
  }
  walk('', 0)
  if (found.length === 0) return []
  let out = ''
  try {
    out = execFileSync('git', ['-C', project, 'check-ignore', '--', ...found], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch (e) {
    // 1: none of them ignored; 128: not a repo. What it printed before is still what it found.
    out = String(e?.stdout ?? '')
  }
  const ignored = new Set(out.split('\n').filter(Boolean))
  return found.filter((f) => ignored.has(f)).sort()
}

/** A `.env` file read as dotenv reads it (quotes, inline comments, `export`, multi-line values); {} when unreadable. */
export function readEnvFile(path) {
  try {
    return parse(readFileSync(path, 'utf8'))
  } catch {
    return {}
  }
}
