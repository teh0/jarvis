/**
 * A ticket's progress, as its card shows it: the plan's tasks done out of the
 * total while the ticket session codes (`planProgress`, read from the ticket's
 * text), or the test plan's steps once it's to test or its AI demo runs
 * (`shared/demo.ts`).
 */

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
