import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

/**
 * A project's foundation, as Jarvis reads it: `.jarvis/jarvis.yaml` in its
 * repo. Only what Jarvis runs itself (decision 018, « Les champs de
 * jarvis.yaml »); the texts next to it are for the AI, which reads them from
 * the repo. The format's example lives with the `foundation` skill
 * (`skills/foundation/templates/jarvis.yaml`).
 */
export type See = 'simulator' | 'browser' | 'terminal' | 'none'

export type Part = {
  /** the secondary repo it belongs to (a name from `repos`); '' for the primary */
  repo: string
  path: string
  role: string
  see: See
  url: string
  needs: string[]
  install: string
  run: string
  verify: string
}

/** A secondary repository of the project: never a local path, it changes from one Mac to the next. */
export type FoundationRepo = { name: string; github: string; role: string }

export type Foundation = {
  name: string
  repos: FoundationRepo[]
  parts: Part[]
  figma: { name: string; url: string }[]
}

const SEES: See[] = ['simulator', 'browser', 'terminal', 'none']
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/** Reads and checks a `jarvis.yaml`. A refusal says which field is wrong. */
export function parseFoundation(text: string): Foundation {
  const d = (parse(text) ?? {}) as Record<string, unknown>
  const name = str(d['name'])
  if (!name) throw new Error('jarvis.yaml : « name » manque')
  const raw = Array.isArray(d['parts']) ? (d['parts'] as Record<string, unknown>[]) : []
  if (raw.length === 0) throw new Error('jarvis.yaml : « parts » est vide')
  const repos = (Array.isArray(d['repos']) ? (d['repos'] as Record<string, unknown>[]) : [])
    .map((r) => ({ name: str(r['name']), github: str(r['github']), role: str(r['role']) }))
    .filter((r) => r.name)
  const parts = raw.map((p, i): Part => {
    const path = str(p['path'])
    if (!path) throw new Error(`jarvis.yaml : la partie ${i + 1} n'a pas de « path »`)
    const see = (str(p['see']) || 'none') as See
    if (!SEES.includes(see)) throw new Error(`jarvis.yaml : ${path}.see « ${see} » inconnu (${SEES.join(', ')})`)
    const needs = Array.isArray(p['needs']) ? (p['needs'] as unknown[]).map(str).filter(Boolean) : []
    const repo = str(p['repo'])
    if (repo && !repos.some((r) => r.name === repo)) throw new Error(`jarvis.yaml : ${path}.repo cite « ${repo} », qui n'est pas dans « repos »`)
    return { repo, path, role: str(p['role']), see, url: str(p['url']), needs, install: str(p['install']), run: str(p['run']), verify: str(p['verify']) }
  })
  const known = new Set(parts.map((p) => p.path))
  for (const p of parts)
    for (const n of p.needs)
      if (!known.has(n)) throw new Error(`jarvis.yaml : ${p.path}.needs cite « ${n} », qui n'est pas une partie`)
  const figma = (Array.isArray(d['figma']) ? (d['figma'] as Record<string, unknown>[]) : [])
    .map((f) => ({ name: str(f['name']), url: str(f['url']) }))
    .filter((f) => f.url)
  return { name, repos, parts, figma }
}

/** The foundation of a repo (or a worktree). Null without one; an error if it's broken. */
export function readFoundation(repo: string): Foundation | null {
  const file = join(repo, '.jarvis', 'jarvis.yaml')
  if (!existsSync(file)) return null
  return parseFoundation(readFileSync(file, 'utf8'))
}

/** Same, but never throws: a broken file is reported, not fatal to a session. */
export function foundationOf(repo: string): { foundation: Foundation | null; error: string } {
  try {
    return { foundation: readFoundation(repo), error: '' }
  } catch (e) {
    return { foundation: null, error: e instanceof Error ? e.message : String(e) }
  }
}

/**
 * The commands of one kind, each with the folder it runs in (relative to the repo). The primary's
 * parts only: a secondary's run in that repo's own folder, not here.
 */
export function commandsOf(f: Foundation, kind: 'install' | 'verify'): { path: string; command: string }[] {
  return f.parts.filter((p) => p[kind] && !p.repo).map((p) => ({ path: p.path, command: p[kind] }))
}
