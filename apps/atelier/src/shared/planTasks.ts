/**
 * A plan read as the Plan tab shows it: the brief, then the tasks the
 * `implement` skill ticks as it goes (skills/plan/SKILL.md, "The tasks").
 *
 * Pure: the same Markdown always gives the same tasks. Nothing is lost — the
 * brief, each task's lines and what follows the tasks are kept as Markdown,
 * so the tab can render them as written.
 */

export type PlanStep = {
  /** the step's name, bold in the plan: "Red", "Vert", "Committed"; empty when it has none */
  label: string
  checked: boolean
  /** the rest of the step, as Markdown: its line, then the lines under it (a `Run:` line, a code block) */
  text: string
  /** its line as written, without its box: label included */
  line: string
  /** the lines under its line (a `Run:` line, a code block), as Markdown; empty without any */
  under: string
}

export type PlanTaskState = 'todo' | 'inProgress' | 'done'

export type PlanTask = {
  n: number
  title: string
  /** the value of its `**Files:**` (or `**Fichiers :**`) line, as written; empty without one */
  files: string
  /** its other lines that aren't steps (Uses, Gives, a `Choice:` line), as Markdown */
  notes: string
  /** what a person will see working once it's done (`**You'll see:**`); empty without one */
  shows: string
  /** the tasks that must be done first (`**Blocked by:**`), as written; empty without one */
  blockedBy: string
  /** what only the builder needs (`**For the builder**`): files, tests, commands, as Markdown */
  builder: string
  steps: PlanStep[]
  done: number
  total: number
  state: PlanTaskState
}

export type ParsedPlan = {
  /** everything before the first task, as Markdown */
  brief: string
  tasks: PlanTask[]
  /** what follows the tasks: from a heading that isn't one (a review), to the next task if any */
  after: string
}

/** `### Task 2: the screen`, `### Tâche 2 : l'écran`, `## Task 2 - the screen`. */
const TASK = /^#{2,4}\s+\S+\s+(\d+)\s*[:\-–—]\s*(.*?)\s*#*\s*$/
const HEADING = /^#{1,3}\s/
const STEP = /^\s*[-*+]\s+\[([ xX])\]\s?(.*)$/
const FENCE = /^\s*(```|~~~)/
const FILES = /^\s*\*\*\s*(?:files?|fichiers?)\s*:?\s*\*\*\s*:?\s*(.*)$/i
const SHOWS = /^\s*\*\*\s*(?:you'?ll see|you will see|on verra|tu verras)\s*:?\s*\*\*\s*:?\s*(.*)$/i
const BLOCKED = /^\s*\*\*\s*(?:blocked by|bloqu[ée]e? par)\s*:?\s*\*\*\s*:?\s*(.*)$/i
const BUILDER = /^\s*\*\*\s*(?:for the builder|pour le builder|pour l[’']impl[ée]menteur|pour le d[ée]veloppeur)\s*:?\s*\*\*\s*:?\s*$/i

/** A step's line without its box: its label, then its text. */
function splitLabel(line: string): { label: string; text: string } {
  const bold = /^\*\*(.+?)\*\*\s*:?\s*(.*)$/.exec(line)
  if (bold) return { label: bold[1].replace(/\s*:\s*$/, '').trim(), text: bold[2] }
  const plain = /^([^\s:`*][^:`*]{0,23}?)\s*:\s+(.*)$/.exec(line)
  if (plain) return { label: plain[1].trim(), text: plain[2] }
  // a step named only: "Committed", "Reviewed (only with two tasks or more)"
  const named = /^([^\s:`*]{1,24})(?:\s+(\(.*\)))?\s*$/.exec(line)
  if (named) return { label: named[1], text: named[2] ?? '' }
  return { label: '', text: line.trim() }
}

/** Lines without their shared indentation, without blank lines at either end. */
function dedent(lines: string[]): string {
  const filled = lines.filter((l) => l.trim() !== '')
  const indent = Math.min(...filled.map((l) => /^\s*/.exec(l)![0].length), Infinity)
  const out = lines.map((l) => (l.trim() === '' ? '' : l.slice(indent === Infinity ? 0 : indent)))
  while (out.length && out[0] === '') out.shift()
  while (out.length && out.at(-1) === '') out.pop()
  return out.join('\n')
}

const stateOf = (done: number, total: number): PlanTaskState =>
  total > 0 && done === total ? 'done' : done > 0 ? 'inProgress' : 'todo'

/** Splits a plan into its brief, its tasks and what follows them. */
export function parsePlan(md: string): ParsedPlan {
  const lines = md.replace(/\r\n?/g, '\n').split('\n')
  const brief: string[] = []
  const after: string[] = []
  type Draft = {
    n: number
    title: string
    files: string
    shows: string
    blockedBy: string
    builder: string[] | null
    notes: string[]
    steps: { label: string; checked: boolean; line: string; lines: string[] }[]
  }
  const tasks: Draft[] = []
  let zone: 'brief' | 'tasks' | 'after' = 'brief'
  let fence: string | null = null
  // the step the next lines go under, until a line that can't be one of its
  let step: Draft['steps'][number] | null = null

  for (const line of lines) {
    const inFence = fence !== null
    const f = FENCE.exec(line)
    if (f) fence = fence === null ? f[1] : line.trim().startsWith(fence) ? null : fence

    if (!inFence && !f) {
      const task = TASK.exec(line)
      if (task) {
        zone = 'tasks'
        step = null
        tasks.push({ n: Number(task[1]), title: task[2], files: '', shows: '', blockedBy: '', builder: null, notes: [], steps: [] })
        continue
      }
      if (zone === 'tasks' && HEADING.test(line)) zone = 'after'
    }
    if (zone === 'brief') {
      brief.push(line)
      continue
    }
    if (zone === 'after') {
      after.push(line)
      continue
    }

    const cur = tasks.at(-1)!
    // The builder's block: everything after it, to the next task, is theirs.
    if (cur.builder) {
      cur.builder.push(line)
      continue
    }
    if (!inFence && BUILDER.test(line)) {
      cur.builder = []
      step = null
      continue
    }
    const box = inFence ? null : STEP.exec(line)
    if (box) {
      const { label, text } = splitLabel(box[2])
      step = { label, checked: box[1] !== ' ', line: box[2].trim(), lines: [text] }
      cur.steps.push(step)
      continue
    }
    // Under a step: its indented lines, blank lines, and whole code blocks.
    if (step && (inFence || f || line.trim() === '' || /^\s{2,}\S/.test(line))) {
      step.lines.push(line)
      continue
    }
    step = null
    const files = cur.files === '' && cur.steps.length === 0 ? FILES.exec(line) : null
    const shows = cur.shows === '' ? SHOWS.exec(line) : null
    const blocked = cur.blockedBy === '' ? BLOCKED.exec(line) : null
    if (files) cur.files = files[1].trim()
    else if (shows) cur.shows = shows[1].trim()
    else if (blocked) cur.blockedBy = blocked[1].trim()
    else cur.notes.push(line)
  }

  return {
    brief: dedent(brief),
    after: dedent(after),
    tasks: tasks.map((t) => {
      const steps = t.steps.map((s) => ({
        label: s.label,
        checked: s.checked,
        text: [s.lines[0], dedent(s.lines.slice(1))].filter((x) => x !== '').join('\n\n'),
        line: s.line,
        under: dedent(s.lines.slice(1)),
      }))
      const done = steps.filter((s) => s.checked).length
      return {
        n: t.n,
        title: t.title,
        files: t.files,
        shows: t.shows,
        blockedBy: t.blockedBy,
        builder: t.builder ? dedent(t.builder) : '',
        notes: dedent(t.notes),
        steps,
        done,
        total: steps.length,
        state: stateOf(done, steps.length),
      }
    }),
  }
}

/** A step short enough to read at once: no cut. */
const SHORT = 60

/** Where a text's first sentence or first colon ends, outside inline code: `[end of the words, start of the rest]`. */
function firstBreak(text: string, colon: boolean): [number, number] | null {
  let code = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '`') code = !code
    if (code) continue
    const next = text[i + 1]
    const spaced = next === undefined || /\s/.test(next)
    if (colon && c === ':' && spaced) return [i, i + 1]
    if ((c === '.' || c === '!' || c === '?') && next !== undefined && spaced) return [i, i + 1]
  }
  return null
}

/** Inline code takes most of it: the reader gets its words, without the code's frames. */
function wordsOf(lead: string): string {
  const code = [...lead.matchAll(/`([^`]*)`/g)].reduce((n, m) => n + m[1].length, 0)
  const visible = lead.replace(/`/g, '').length
  return visible > 0 && code / visible > 0.5 ? lead.replace(/`/g, '') : lead
}

/**
 * A step as a person reads it (the Plan tab): its words, short — up to its first colon or its first sentence —, and
 * the rest, the technical detail (routes, fields, what the builder noted), apart. A step short enough is kept whole.
 */
export function stepLead(step: PlanStep): { lead: string; detail: string } {
  const line = step.line.replace(/\*\*(.+?)\*\*/g, '$1').trim()
  const join = (...parts: string[]): string => parts.filter((x) => x !== '').join('\n\n')
  const cut = line.replace(/`/g, '').length > SHORT ? firstBreak(line, true) : null
  if (!cut || line.slice(0, cut[0]).trim() === '') return { lead: line, detail: step.under }
  return { lead: wordsOf(line.slice(0, cut[0]).trim()), detail: join(line.slice(cut[1]).trim(), step.under) }
}

/** The step that says the task is committed (`Committed`, `Commit`, `Commité`), its hash or message after it or not. */
export function isCommitStep(step: PlanStep): boolean {
  return /^(committed|commit|commit[ée]e?s?)$/i.test(step.label.trim())
}

/** A text to its first sentence, its full stop kept. */
export function firstSentence(text: string): string {
  const cut = firstBreak(text.trim(), false)
  return cut ? text.trim().slice(0, cut[1]) : text.trim()
}
