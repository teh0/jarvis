import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { foundationVersionOf } from '../shared/foundationVersion.js'
import { parse } from 'yaml'

/**
 * A project's foundation, as Jarvis reads it: `.jarvis/jarvis.yaml` in its
 * repo. Only what Jarvis runs itself (decision 018, the fields of
 * jarvis.yaml); the texts next to it are for the AI, which reads them from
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
  /** the version of Jarvis's expectations it was written for (`jarvis:`), 1 when unsaid */
  version: number
  /** the branch tickets start from and their PRs target (`base:`), when it isn't the repo's default one; '' otherwise */
  base: string
  repos: FoundationRepo[]
  parts: Part[]
  /** the mockups: each file's link and, in the person's words, what it is to the project (`note`, '' when unsaid) */
  figma: { name: string; url: string; note: string }[]
}

const SEES: See[] = ['simulator', 'browser', 'terminal', 'none']
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/**
 * Reads a `jarvis.yaml`, leniently (Theo, 2026-10-15): it holds only what the repo can't say — the
 * other repos, the mockups. Commands, stacks and parts are read in the repo by the AI and learned in
 * the project's memory; an older file that still lists parts is read, never required, never refused.
 */
export function parseFoundation(text: string): Foundation {
  const d = (parse(text) ?? {}) as Record<string, unknown>
  const repos = (Array.isArray(d['repos']) ? (d['repos'] as Record<string, unknown>[]) : [])
    .map((r) => ({ name: str(r['name']), github: str(r['github']), role: str(r['role']) }))
    .filter((r) => r.name)
  const parts = (Array.isArray(d['parts']) ? (d['parts'] as Record<string, unknown>[]) : [])
    .filter((p) => str(p['path']))
    .map((p): Part => {
      const see = str(p['see']) as See
      const needs = Array.isArray(p['needs']) ? (p['needs'] as unknown[]).map(str).filter(Boolean) : []
      return {
        repo: str(p['repo']),
        path: str(p['path']),
        role: str(p['role']),
        see: SEES.includes(see) ? see : 'none',
        url: str(p['url']),
        needs,
        install: str(p['install']),
        run: str(p['run']),
        verify: str(p['verify']),
      }
    })
  const figma = (Array.isArray(d['figma']) ? (d['figma'] as Record<string, unknown>[]) : [])
    .map((f) => ({ name: str(f['name']), url: str(f['url']), note: str(f['note']) }))
    .filter((f) => f.url)
  return { name: str(d['name']), version: foundationVersionOf(d['jarvis']), base: str(d['base']), repos, parts, figma }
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
