import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { dataFolder } from './dataFolder.js'

/**
 * The skills serve every project (Theo, 2026-10-16: « il faut que nos skills soient agnostiques »):
 * a project's or a person's name in them makes an agent think it is on that project, or must address
 * that person. The names are read as the test runs, never listed by hand: the projects Jarvis knows on
 * this Mac (dev and installed), their repositories, the git author, the test projects of `evals/`.
 */
const ROOT = join(__dirname, '..', '..', '..', '..')

/** Words too common to be a project's name, even when a folder is called so. */
const GENERIC = new Set(['app', 'api', 'web', 'infra', 'backend', 'frontend', 'front', 'mobile', 'site', 'docs', 'main', 'core'])

function namesKnown(): string[] {
  const out = new Set<string>()
  const add = (s: string): void => {
    for (const w of s.split(/[/\s]+/)) if (w.length >= 4 && !GENERIC.has(w.toLowerCase())) out.add(w)
  }
  for (const dev of [true, false]) {
    const db = join(dataFolder(homedir(), dev), 'atelier.db')
    if (!existsSync(db)) continue
    const d = new DatabaseSync(db, { readOnly: true })
    for (const p of d.prepare('select name, slug, path from project').all() as { name: string; slug: string; path: string }[]) {
      add(p.name)
      add(p.slug)
      add(basename(p.path))
    }
    try {
      for (const r of d.prepare('select path from project_repo').all() as { path: string }[]) add(basename(r.path))
    } catch {
      /* an older database: no secondary repositories */
    }
    d.close()
  }
  try {
    add(execFileSync('git', ['config', 'user.name'], { encoding: 'utf8' }).trim())
  } catch {
    /* no git author */
  }
  const fixtures = join(ROOT, 'evals', 'fixtures')
  for (const f of existsSync(fixtures) ? readdirSync(fixtures) : [])
    for (const doc of ['README.md', 'AGENTS.md']) {
      const p = join(fixtures, f, doc)
      if (existsSync(p)) add(readFileSync(p, 'utf8').split('\n')[0].replace(/^#\s*/, ''))
    }
  return [...out]
}

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? files(p) : [p]
  })

describe('the skills', () => {
  it('name no project and no person', () => {
    const names = namesKnown()
    expect(names.length).toBeGreaterThan(0)
    const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = new RegExp(`\\b(${names.map(escape).join('|')})\\b`, 'i')
    const skills = join(ROOT, 'skills')
    const found = files(skills)
      .filter((f) => /\.(md|ya?ml)$/.test(f))
      .flatMap((f) => readFileSync(f, 'utf8').split('\n').map((line, i) => ({ at: `${f.slice(skills.length + 1)}:${i + 1}`, line })))
      .filter((l) => pattern.test(l.line))
      .map((l) => `${l.at} ${l.line.trim()}`)
    expect(found).toEqual([])
  })
})
