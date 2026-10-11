/**
 * Our ticket templates. They don't come from mattpocock: they are taken from
 * the tickets that worked well for us — basta's #8, #9, #18, #20 — and keep
 * their sections, the ones that actually carried information.
 *
 * A ticket is a unit of work, and a unit of work is a pull request. There are
 * no sub-tickets: the breakdown lives in "The plan", and each plan step goes
 * to a subagent with a fresh context window. Same guarantee as child issues,
 * without the tree.
 */
import { t } from './i18n/index.js'

export type TicketType = 'feature' | 'bug'

export type Template = {
  id: TicketType
  name: string
  /** the GitHub label that carries it — these already exist on all our repos */
  label: string
  hint: string
}

/**
 * There is NO TEMPLATE ANYMORE.
 *
 * A ticket used to carry four mandatory sections, which the cleanup had to
 * fill in. Two of them — constraints, criteria — required reading the code and
 * asking questions, so they belonged to the plan; and imposing them forced the
 * cleanup to do work it couldn't do, or to write empty headings.
 *
 * All that's left of the type is what's actually used: a name, a color on the
 * board, and the matching GitHub label.
 */

export const TEMPLATES: Template[] = [
  {
    id: 'feature',
    name: t('templates.feature'),
    label: 'enhancement',
    hint: t('templates.featureHint'),
  },
  {
    id: 'bug',
    name: t('templates.bug'),
    label: 'bug',
    hint: t('templates.bugHint'),
  },
]

export const model = (id: TicketType): Template => TEMPLATES.find((m) => m.id === id) ?? TEMPLATES[0]

/** A ticket's type, read from its labels. */
export function typeFromLabels(labels: string[]): TicketType | null {
  if (labels.includes('bug')) return 'bug'
  if (labels.includes('enhancement')) return 'feature'
  return null
}

/**
 * The title lives in the file, on the first line, as markdown. That is what
 * lets the agent write it with the same tools as the body: if it were a UI
 * field, it alone would be out of the agent's reach.
 */
export function split(text: string): { title: string; body: string } {
  // ONE hash only, followed by a space. Without that, "## Le symptôme" passed
  // for a title and came out as "# Le symptôme" — which is what happened the
  // day the body lost its first line.
  const m = text.match(/^#(?!#)[ \t]+(.*?)\r?\n/)
  if (!m) return { title: '', body: text }
  return { title: m[1].trim(), body: text.slice(m[0].length).replace(/^\s*\n/, '') }
}

export const join = (title: string, body: string): string =>
  `# ${title}\n\n${body.replace(/^\s*\n/, '')}`

/** A draft's checkboxes: checked out of total. */
export function criteria(file: string): { done: number; total: number } {
  const all = [...file.matchAll(/^[ \t]*[-*][ \t]+\[([ xX])\]/gm)]
  return { done: all.filter((m) => m[1] !== ' ').length, total: all.length }
}
