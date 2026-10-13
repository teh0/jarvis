/**
 * A ticket's progress, read from its workflow's documents. The atelier READS
 * it, it doesn't define it: the sheet says where to count, with two patterns
 * (see docs/decisions/011-les-workflows-se-branchent-par-une-fiche.md).
 *
 * - `total` is looked up in the plan, outside code blocks: an example plan
 *   inside the plan doesn't count;
 * - `done` is looked up in the journal.
 *
 * Each number is the count of DISTINCT values of group 1: a task marked done
 * twice counts once. Without patterns, the card only says "entretien",
 * "en cours" or "fini".
 *
 * `demo` doesn't come from the workflow: the atelier sets it when the code is
 * done and the ticket's demo is queued or running (`shared/demo.ts`).
 */
import { t } from './i18n/index.js'

export type ProgressStage = 'interview' | 'plan' | 'code' | 'inProgress' | 'done' | 'demo'

export type Progress = {
  stage: ProgressStage
  done: number
  total: number
  /** what the card shows: "entretien", "plan", "code 2/5", "en cours", "fini" */
  label: string
}

/** The sheet's two patterns, as regular expressions (sources). */
export type ProgressPatterns = { total: string; done: string }

/** The text outside code blocks. */
export const stripCodeBlocks = (md: string): string => md.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '')

/** The number of distinct values of a pattern's group 1 in a text. */
export function countDistinct(text: string, pattern: string): number {
  const n = new Set<string>()
  for (const m of text.matchAll(new RegExp(pattern, 'gm'))) if (m[1] !== undefined) n.add(m[1])
  return n.size
}

export function progressOf(d: {
  plan: string | null
  journal: string | null
  ended: boolean
  patterns?: ProgressPatterns | null
}): Progress {
  if (!d.patterns) {
    if (d.ended) return { stage: 'done', done: 0, total: 0, label: t('progress.done') }
    if (d.plan !== null || d.journal !== null)
      return { stage: 'inProgress', done: 0, total: 0, label: t('progress.inProgress') }
    return { stage: 'interview', done: 0, total: 0, label: t('progress.interview') }
  }
  const total = d.plan ? countDistinct(stripCodeBlocks(d.plan), d.patterns.total) : 0
  const done = d.journal ? countDistinct(d.journal, d.patterns.done) : 0
  if (d.ended) return { stage: 'done', done, total, label: t('progress.done') }
  if (d.journal !== null)
    return { stage: 'code', done, total, label: total > 0 ? t('progress.codeOf', { done, total }) : t('progress.code', { done }) }
  if (d.plan !== null) return { stage: 'plan', done, total, label: t('progress.plan') }
  return { stage: 'interview', done, total, label: t('progress.interview') }
}

/**
 * A ticket's progress through its plan: the tasks (`### <word> N: …` headings)
 * and those whose boxes are all ticked. Read from the ticket's text, where
 * `implement` ticks them as it goes.
 */
export function planProgress(body: string): { done: number; total: number } | null {
  const lines = body.split('\n')
  const tasks: { boxes: number; ticked: number }[] = []
  let fence = false
  for (const l of lines) {
    if (/^\s*```/.test(l)) fence = !fence
    if (fence) continue
    if (/^#{2,4}\s+\S+\s+\d+\s*:/.test(l)) tasks.push({ boxes: 0, ticked: 0 })
    else if (/^#{1,3}\s/.test(l) && tasks.length > 0 && !/^#{2,4}\s+\S+\s+\d+\s*:/.test(l)) {
      // a heading that isn't a task ends the plan's tasks
      tasks.push({ boxes: -1, ticked: 0 })
    }
    const box = /^\s*[-*]\s+\[([ xX])\]/.exec(l)
    const cur = tasks.at(-1)
    if (box && cur && cur.boxes >= 0) {
      cur.boxes++
      if (box[1] !== ' ') cur.ticked++
    }
  }
  const real = tasks.filter((t) => t.boxes >= 0)
  if (real.length === 0) return null
  return { total: real.length, done: real.filter((t) => t.boxes > 0 && t.ticked === t.boxes).length }
}
