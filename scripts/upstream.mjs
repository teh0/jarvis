#!/usr/bin/env node
// What changed upstream since we read it (skills/upstream.yaml):
//   node scripts/upstream.mjs [--only <id>] [--cache <dir>]
//   node scripts/upstream.mjs --bump <id>
// For each entry, a blobless clone of the repository kept under the OS temp dir, then the diff `read_at..HEAD`
// restricted to the files we read: new commits, files added/changed/removed, rules added/changed/removed in a JSON
// rule file, and for each changed file what cites it (the entry's skills, the rows of a skill's upstream.md).
// It never edits anything, except `--bump`, which moves one entry's `read_at`/`read_on` to HEAD: only once what
// changed was adopted or set aside.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bumpUpstream, citing, commitsTouching, diffRules, filesChanged, parseMapping, parseUpstream } from './upstream-lib.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const REGISTRY = join(ROOT, 'skills', 'upstream.yaml')
const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? null : args[i + 1]
}
const only = flag('only')
const bump = flag('bump')
const cache = flag('cache') ?? join(tmpdir(), 'jarvis-upstream')

const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })

/** The entry's clone, fetched to the remote's HEAD; returns the clone and that HEAD's SHA. */
function fetched(entry) {
  const dir = join(cache, entry.id)
  if (!existsSync(join(dir, '.git'))) {
    mkdirSync(cache, { recursive: true })
    execFileSync('git', ['clone', '--quiet', '--filter=blob:none', '--no-checkout', entry.repo, dir], { stdio: ['ignore', 'ignore', 'pipe'] })
  } else git(dir, 'fetch', '--quiet', '--filter=blob:none', 'origin')
  git(dir, 'remote', 'set-head', 'origin', '--auto')
  const head = git(dir, 'rev-parse', 'refs/remotes/origin/HEAD').trim()
  try {
    git(dir, 'cat-file', '-e', `${entry.read_at}^{commit}`)
  } catch {
    git(dir, 'fetch', '--quiet', '--filter=blob:none', 'origin', entry.read_at)
  }
  return { dir, head }
}

/** A file's text at a commit, or null when it isn't there. */
function show(dir, sha, path) {
  try {
    return git(dir, 'show', `${sha}:${path}`)
  } catch {
    return null
  }
}

/** Each skill's upstream.md rows, by skill. */
function readMappings() {
  const out = {}
  for (const skill of readdirSync(join(ROOT, 'skills'))) {
    const file = join(ROOT, 'skills', skill, 'upstream.md')
    if (existsSync(file)) out[skill] = parseMapping(readFileSync(file, 'utf8'))
  }
  return out
}

function report(entry, sources) {
  const lines = [`## ${entry.id} — ${entry.repo}`]
  const { dir, head } = fetched(entry)
  const short = (s) => s.slice(0, 7)
  lines.push(`read_at ${short(entry.read_at)} (${entry.read_on})  ->  HEAD ${short(head)}${entry.note ? `  [${entry.note}]` : ''}`)
  if (head === entry.read_at) return [...lines, 'Up to date.', '']
  const total = Number(git(dir, 'rev-list', '--count', `${entry.read_at}..${head}`).trim())
  const touching = commitsTouching(git(dir, 'log', '--format=%x01%H', '--name-only', '--no-renames', `${entry.read_at}..${head}`), entry.files)
  lines.push(`${total} new commit(s), ${touching} touching the files read.`)
  const files = filesChanged(git(dir, 'diff', '--name-status', '--no-renames', entry.read_at, head), entry.files)
  for (const [kind, list] of Object.entries(files)) if (list.length) lines.push(`${kind} (${list.length}):`, ...list.map((p) => `  ${p}`))
  if (!files.added.length && !files.changed.length && !files.removed.length) lines.push('No file read has changed.')
  for (const path of entry.rules.filter((r) => [...files.added, ...files.changed, ...files.removed].includes(r))) {
    const rules = diffRules(show(dir, entry.read_at, path), show(dir, head, path))
    lines.push(`rules in ${path}:`)
    for (const [kind, ids] of Object.entries(rules)) lines.push(`  ${kind} (${ids.length})${ids.length ? `: ${ids.join(', ')}` : ''}`)
  }
  const cited = [...files.changed, ...files.removed].map((path) => ({ path, ...citing(entry, path, sources) }))
  if (cited.length) lines.push('cited by:')
  for (const c of cited) {
    // The entry's skills say which of ours derive from this repository; the upstream.md rows say which rule.
    const rows = c.rows.map((r) => `    ${r.skill}/upstream.md « ${r.ours} » <- ${r.rule || 'the whole file'}`)
    lines.push(`  ${c.path}: ${c.skills.length ? `our skills: ${c.skills.join(', ')}` : 'no skill derived yet'}`, ...rows)
  }
  return [...lines, '']
}

const text = readFileSync(REGISTRY, 'utf8')
const entries = parseUpstream(text)

if (bump) {
  const entry = entries.find((e) => e.id === bump)
  if (!entry) {
    console.error(`no entry « ${bump} » in skills/upstream.yaml`)
    process.exit(2)
  }
  const { head } = fetched(entry)
  const day = new Date().toLocaleDateString('sv-SE')
  writeFileSync(REGISTRY, bumpUpstream(text, bump, head, day))
  console.log(`${bump}: read_at ${entry.read_at.slice(0, 7)} -> ${head.slice(0, 7)}, read_on ${day}`)
} else {
  const chosen = only ? entries.filter((e) => e.id === only) : entries
  if (!chosen.length) {
    console.error(`no entry « ${only} » in skills/upstream.yaml`)
    process.exit(2)
  }
  const sources = readMappings()
  console.log(`Upstream check, ${new Date().toISOString().slice(0, 10)} (cache: ${cache})\n`)
  let failed = 0
  for (const entry of chosen) {
    try {
      console.log(report(entry, sources).join('\n'))
    } catch (e) {
      failed++
      console.log(`## ${entry.id} — ${entry.repo}\nFailed: ${(e.stderr?.toString() || e.message).trim()}\n`)
    }
  }
  process.exit(failed ? 1 : 0)
}
