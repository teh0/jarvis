import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { progressOf, type Progress, type ProgressPatterns } from '../shared/progression.js'
import { captureDocuments } from './capture.js'
import { latestVersion } from './documents.js'

/**
 * What a workflow wrote for a ticket: its plan, its journal, and the progress
 * derived from them.
 *
 * The atelier READS these documents and shows them; it never translates them
 * into its own format (decision 011). It reads them from ITS database, where
 * capture stores each version (`capture.ts`): superpowers erases its journal
 * at the end, and the worktree will disappear, yet that is where the decisions
 * it made without you are.
 */
export type WorkflowDocs = {
  progress: Progress
  /** `isCopy`: the original is gone from the worktree, we read what the atelier kept of it */
  plan: { path: string; text: string; isCopy: boolean } | null
  journal: { path: string; text: string; isCopy: boolean } | null
}

export function readWorkflow(d: {
  ticket: string
  /** the ticket's worktree, empty if it does not exist */
  worktree: string
  tabs: { plan: string; journal: string }
  /** the patterns to keep; the tabs are always included */
  keep?: string[]
  /** where to count progress; without patterns, the card says "en cours" */
  progress?: ProgressPatterns | null
  finished: boolean
}): WorkflowDocs {
  // The catch-up: what was written without going through the hook (a shell
  // script) enters the database before we read. So the database is always up
  // to date, and we read everything from it, whether the original still exists or not.
  if (d.worktree) captureDocuments(d.ticket, d.worktree, { tabs: d.tabs, keep: d.keep ?? [] })

  const readLatest = (pattern: string): WorkflowDocs['plan'] => {
    const v = latestVersion(d.ticket, pattern)
    if (!v) return null
    return {
      path: v.path,
      text: v.content,
      isCopy: !d.worktree || !existsSync(join(d.worktree, v.path)),
    }
  }
  const plan = readLatest(d.tabs.plan)
  const journal = readLatest(d.tabs.journal)

  return {
    progress: progressOf({
      plan: plan?.text ?? null,
      journal: journal?.text ?? null,
      ended: d.finished,
      patterns: d.progress,
    }),
    plan,
    journal,
  }
}
