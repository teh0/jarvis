import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import { t } from '../../shared/i18n'

export type AskQuestion = {
  question: string
  /** why it's asked, in one sentence (Jarvis's ask tool) */
  lead?: string
  context?: string
  /** an emoji the AI may still send for the subject (the cells it was drawn in are gone): not shown */
  figure?: string
  header: string
  multiSelect?: boolean
  /** a field for the answer, when it is a piece of information (a link) */
  input?: { kind: 'link' | 'text'; placeholder?: string }
  options: { label: string; description?: string; why?: string; cost?: string; recommended?: boolean; stacks?: string[]; group?: string }[]
}

/** The agent sticks "(recommandé)" in the label; the card says it its own way. */
export const optionLabel = (s: string): string => s.replace(/\s*\((recommand[ée]|recommended)\)\s*$/i, '')

/**
 * The question with its options always a list: an open question comes with its field and may have
 * none (the ask tool no longer requires them), and an older Jarvis passes it as it came.
 */
export const withOptions = (q: AskQuestion): AskQuestion => (Array.isArray(q.options) ? q : { ...q, options: [] })

/**
 * « Passer »: no answer — never the recommendation in its place (Theo, 2026-10-19: « il considère que
 * chaque skip prend la proposition par défaut »). The recommendation is picked like any option.
 */
export function skippedAnswer(_given: AskQuestion): string {
  return t('creation.question.skipped')
}

/**
 * The cost deserves its own line: it's what settles the choice. The agent phrases it as it likes;
 * a leading « Recommandé : » is dropped, the card already says it.
 */
export function splitCost(d: string): { why: string; cost: string } {
  const text = d.replace(/^\s*recommand[ée]\s*:\s*/i, '')
  const m = text.match(/\s*(?:ce que ça co[uû]te|le co[uû]t|co[uû]t|cost)\s*:\s*/i)
  if (!m || m.index === undefined) return { why: text.trim(), cost: '' }
  return { why: text.slice(0, m.index).trim(), cost: text.slice(m.index + m[0].length).trim() }
}

/**
 * The question pulled out of its explanation, when the agent lumped them together: the last
 * interrogative sentence of a long text is the question, what comes before is its context.
 */
export function splitQuestion(q: AskQuestion): { question: string; context: string } {
  const raw = q.question.trim()
  const given = q.context?.trim()
  if (given) return { question: raw, context: given }
  if (raw.length < 180) return { question: raw, context: '' }
  const i = raw.lastIndexOf('?')
  if (i === -1) return { question: raw, context: '' }
  const before = raw.slice(0, i)
  const d = Math.max(before.lastIndexOf('. '), before.lastIndexOf('» '), before.lastIndexOf('; '))
  if (d === -1) return { question: raw, context: '' }
  return { question: raw.slice(d + 2, i + 1).trim(), context: raw.slice(0, d + 1).trim() }
}

/** The context's first block, shown; the rest behind « Lire le détail ». */
export function splitContext(md: string): { lead: string; rest: string } {
  const blocks = md.trim().split(/\n\s*\n/)
  return { lead: blocks[0] ?? '', rest: blocks.slice(1).join('\n\n') }
}

/**
 * Jarvis's recommendation on a choice, the same everywhere a question shows: a small rounded chip in the success green
 * (Theo, 2026-10-17: « pas très distinct »).
 */
export function RecommendedPill({ className }: { className?: string }): React.JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex h-5 shrink-0 items-center rounded-full bg-[color-mix(in_oklab,var(--state-success)_16%,transparent)] px-2 align-middle text-caption font-medium text-state-success-text',
        className,
      )}
    >
      {t('questionDialog.recommended')}
    </span>
  )
}

/** Inline Markdown (backticks, bold) in a label or an option's text. */
export function Inline({ text }: { text: string }): React.JSX.Element {
  return (
    <Markdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children }) => <>{children}</>,
        code: ({ children }) => <code className="rounded-xs bg-muted px-1 py-0.5 font-mono text-small">{children}</code>,
      }}
    >
      {text}
    </Markdown>
  )
}
