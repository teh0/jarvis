/**
 * A ticket's progress, as its card shows it: the plan's tasks done out of the
 * total while the ticket session codes (`planProgress`, read from the ticket's
 * text), or the test plan's steps once it's to test or its AI demo runs
 * (`shared/demo.ts`).
 */

import { parsePlan } from './planTasks.js'

export type ProgressStage = 'interview' | 'plan' | 'code' | 'inProgress' | 'done' | 'demo'

export type Progress = {
  stage: ProgressStage
  done: number
  total: number
  /** what the card shows: "entretien", "plan", "code 2/5", "en cours", "fini" */
  label: string
}

/** The text outside code blocks. */
export const stripCodeBlocks = (md: string): string => md.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '')

/** The number of distinct values of a pattern's group 1 in a text. */
export function countDistinct(text: string, pattern: string): number {
  const n = new Set<string>()
  for (const m of text.matchAll(new RegExp(pattern, 'gm'))) if (m[1] !== undefined) n.add(m[1])
  return n.size
}

/**
 * A ticket's progress through its plan: its tasks (`shared/planTasks.ts`) and
 * those whose boxes are all ticked. Read from the plan, where `implement` ticks
 * them as it goes.
 */
export function planProgress(body: string): { done: number; total: number } | null {
  const { tasks } = parsePlan(body)
  if (tasks.length === 0) return null
  return { total: tasks.length, done: tasks.filter((t) => t.state === 'done').length }
}
