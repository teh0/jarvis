import { isDeepStrictEqual } from 'node:util'
import type { Deliverable, StaleRule, StaleWhy } from '../shared/designDeliverables.js'

/**
 * Which done deliverables the project has moved past (docs/design/canvas.md, « Stale »): read in git each time the
 * index is, from what the registry says each depends on — never a status a session writes. A deliverable's mark is
 * its last commit; a rule finds a commit after it on what it depends on. Anything git can't answer leaves it fresh.
 */

/** Runs git in a folder, its output; main's reader never takes a lock in passing (designCanvas.ts). */
export type Git = (cwd: string, args: string[]) => Promise<string>

/** The app's screen code, by extension, whatever the stack: Flutter, SwiftUI, Compose, the web's components. */
export const SCREEN_CODE = ['dart', 'swift', 'kt', 'tsx', 'jsx', 'vue', 'svelte', 'astro']

/** `.jarvis/design/` from the project's root. */
const DESIGN = '.jarvis/design'

/** The JSON a file held at a commit, null when it wasn't there or doesn't read. */
async function jsonAt(git: Git, project: string, commit: string, file: string): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = JSON.parse(await git(project, ['show', `${commit}:./${DESIGN}/${file}`]))
    return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Whether a commit after `since` touches these paths (from the project's root). */
const touchedAfter = async (git: Git, project: string, since: string, paths: string[]): Promise<boolean> =>
  (await git(project, ['rev-list', '-1', `${since}..HEAD`, '--', ...paths])).trim() !== ''

/** Why the rule finds the deliverable stale since its last commit `since`; null when it doesn't. */
async function check(git: Git, project: string, since: string, rule: StaleRule): Promise<StaleWhy | null> {
  if (rule.kind === 'code') {
    const code = [...SCREEN_CODE.map((x) => `:(glob)**/*.${x}`), `:(exclude)${DESIGN}`]
    return (await touchedAfter(git, project, since, code)) ? { kind: 'code' } : null
  }
  if (!(await touchedAfter(git, project, since, [`${DESIGN}/${rule.file}`]))) return null
  if (rule.keys.length === 0) return { kind: 'changed', file: rule.file }
  // Its keys only: a change elsewhere in the file leaves the deliverable true. Not there then, or unreadable: fresh.
  const [then, now] = await Promise.all([jsonAt(git, project, since, rule.file), jsonAt(git, project, 'HEAD', rule.file)])
  if (!then || !now) return null
  return rule.keys.some((k) => !isDeepStrictEqual(then[k], now[k])) ? { kind: 'changed', file: rule.file } : null
}

/**
 * The stale ones among `done` (the ids of the deliverables the index found done), each with why: its first rule that
 * finds it. Outside a git repo, or before any commit, none.
 */
export async function staleDeliverables(git: Git, project: string, deliverables: Deliverable[], done: Set<string>): Promise<Record<string, StaleWhy>> {
  const out: Record<string, StaleWhy> = {}
  for (const d of deliverables) {
    if (!done.has(d.id) || d.stale.length === 0) continue
    try {
      const since = (await git(project, ['log', '-1', '--format=%H', '--', ...d.paths.map((p) => `${DESIGN}/${p}`)])).trim()
      if (!since) continue
      for (const rule of d.stale) {
        const why = await check(git, project, since, rule)
        if (why) {
          out[d.id] = why
          break
        }
      }
    } catch {
      // not a repo, no commit yet
    }
  }
  return out
}
