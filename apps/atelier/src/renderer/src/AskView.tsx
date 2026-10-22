import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { codeComponents } from '@/components/design/code'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import LinkField from './LinkField'
import { Check, ChevronRight, PenLine, Scale } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { StateLabel } from '@/components/design/state'
import { Shortcut } from '@/components/design/misc'
import StackLogo, { hasLogo } from './StackLogo'
import { t } from '../../shared/i18n'
import { Input } from '@/components/ui/input'

export type AskQuestion = {
  question: string
  /** why it's asked, in one sentence (Jarvis's ask tool) */
  lead?: string
  context?: string
  /** an emoji the AI chose for the subject, drawn in cells behind the question */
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
 * What « Passer » answers: the recommendation — every recommended choice when several can be picked
 * (only the first went back before, Theo 2026-10-16), else the first choice.
 */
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

/** The question alone and the sentence that says why it's asked: what a screen of its own shows above it. */
export function questionParts(q: AskQuestion): { question: string; lead: string } {
  const { question, context } = splitQuestion(q)
  return { question, lead: q.lead?.trim() || splitContext(context).lead }
}

const PROSE =
  'prose prose-sm min-w-0 max-w-none text-ui leading-relaxed text-muted-foreground prose-headings:text-ui prose-headings:text-foreground prose-strong:text-foreground prose-p:my-1.5 prose-li:my-0.5 prose-code:rounded-none prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:font-mono prose-code:text-note prose-code:before:content-none prose-code:after:content-none prose-pre:max-w-full prose-pre:overflow-x-auto prose-pre:bg-muted prose-pre:text-foreground [&_pre_code]:bg-transparent [&_pre_code]:p-0 dark:prose-invert'

/** The recommended choice, marked. */
/**
 * Jarvis's recommendation on a choice, the same everywhere a question shows: a small square badge,
 * in the success green, a cell before the word (Theo, 2026-10-17: « pas très distinct »).
 */
export function RecommendedPill({ className }: { className?: string }): React.JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 border border-etat-succes/40 bg-etat-succes/10 px-1.5 py-[1px] align-middle font-display text-micro tracking-tight text-etat-succes-texte',
        className,
      )}
    >
      <span aria-hidden className="size-[5px] bg-etat-succes" />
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
        code: ({ children }) => <code className="rounded-none bg-muted px-1 py-0.5 font-mono text-note">{children}</code>,
      }}
    >
      {text}
    </Markdown>
  )
}

/**
 * One question, laid out to decide (Theo, 2026-10-14): the question, then its choices one under the
 * other — each with its words, its why, and its cost apart, the recommended one first and marked —, then
 * the context, its first paragraph shown and the rest folded, and « Répondre autrement » for an
 * answer of one's own. 1–4 picks, ⌘↵ answers. The same in the dialog and in the chat.
 */
export function AskView({
  q: given,
  position,
  total,
  initial = '',
  onAnswer,
  secondary,
  onDecide,
  autoFocus = true,
  bare = false,
}: {
  q: AskQuestion
  position: number
  total: number
  /** an answer already given to this question in the round */
  initial?: string
  onAnswer: (answer: string) => void
  /** the way out: « Plus tard » in the dialog, « Passer » in the chat */
  secondary: { label: string; shortcut?: string; run: () => void }
  /** « Décide pour moi »: the AI takes its recommendation and says which */
  onDecide?: () => void
  autoFocus?: boolean
  /** without its header and its lead: the screen says them its own way (the setup's interview) */
  bare?: boolean
}): React.JSX.Element {
  const q = withOptions(given)
  // The recommended choice: the one the agent marked, else the first (the older convention).
  const recommended = Math.max(0, q.options.findIndex((o) => o.recommended === true))
  const [chosen, setChosen] = useState(initial || optionLabel(q.options[recommended]?.label ?? ''))
  // Several answers when the options don't exclude each other (the agent says so: multiSelect).
  const multi = q.multiSelect === true && !q.input
  const [many, setMany] = useState<string[]>(() =>
    initial ? initial.split(' · ').filter((x) => q.options.some((o) => optionLabel(o.label) === x)) : q.options.filter((o) => o.recommended === true).map((o) => optionLabel(o.label)),
  )
  const toggle = (name: string): void => setMany((l) => (l.includes(name) ? l.filter((x) => x !== name) : [...l, name]))
  const [own, setOwn] = useState(initial && !q.options.some((o) => optionLabel(o.label) === initial) ? initial : '')
  const [writing, setWriting] = useState(own !== '')
  const [detail, setDetail] = useState(false)
  const { question, context } = splitQuestion(q)
  // Its fields when the agent filled them (lead, then the detail); else read from the context.
  const fromContext = splitContext(context)
  const lead = q.lead?.trim() || fromContext.lead
  const rest = q.lead?.trim() ? context : fromContext.rest
  // A question that asks for a piece of information (the Figma link) has its field; its options are
  // the other ways out, answered on a click (Theo, 2026-10-15).
  const field = q.input
  const answer = field ? own.trim() : own.trim() || (multi ? many.join(' · ') : chosen)
  // A choice between technologies shows their logos, the choices side by side as cards (Theo, 2026-10-14).
  const cards = q.options.some((o) => (o.stacks ?? []).length > 0)
  // A wide choice the agent laid out as a catalogue (Theo, 2026-10-16): its recommendation up front,
  // the rest by family below, with a search.
  const catalogue = q.options.length > 6 && q.options.some((o) => o.group)
  const upFront = catalogue ? q.options.filter((o, k) => (o.recommended === true || (!q.options.some((x) => x.recommended) && k < 3))) : q.options
  const pickName = (name: string): void => {
    if (multi) toggle(name)
    else setChosen(name)
    setOwn('')
    setWriting(false)
  }
  const isPicked = (name: string): boolean => !own.trim() && (multi ? many.includes(name) : chosen === name)
  const box = useRef<HTMLDivElement>(null)
  // The keys work at once — unless one is typing elsewhere.
  useEffect(() => {
    if (!autoFocus) return
    const el = document.activeElement
    if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') && !box.current?.contains(el)) return
    box.current?.focus()
  }, [q.question, autoFocus])

  return (
    <div
      ref={box}
      tabIndex={-1}
      className="flex min-w-0 flex-col gap-4 outline-none"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && answer) {
          e.preventDefault()
          onAnswer(answer)
          return
        }
        if ((e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'INPUT') return
        const n = Number(e.key)
        if (n >= 1 && n <= Math.min(9, q.options.length)) {
          // A proposal beside a field answers at once, as its click does.
          if (field) return onAnswer(optionLabel(q.options[n - 1].label))
          if (multi) toggle(optionLabel(q.options[n - 1].label))
          else setChosen(optionLabel(q.options[n - 1].label))
          setOwn('')
          setWriting(false)
        }
      }}
    >
      {!bare && (
      <div className="flex flex-col gap-1.5">
        <span className="flex items-center gap-2 text-note text-muted-foreground">
          <StateLabel state="waitingOnYou" />
          {q.header && (
            <>
              <span aria-hidden>·</span>
              <span className="truncate">{q.header}</span>
            </>
          )}
          {total > 1 && (
            <span className="font-mono tabular-nums">
              {position}/{total}
            </span>
          )}
        </span>
        <h2 className="text-[17px] leading-[24px] font-semibold text-foreground">
          <Inline text={question} />
        </h2>
      </div>
      )}

      {/* The choices, what one decides, come first: one under the other (Theo, 2026-10-14). */}
      {field ? (
        <div className="flex flex-col gap-3">
          {/* The proposals first, as choices to pick (Theo, 2026-10-16: « dommage de ne plus avoir les
              propositions à choisir »): one click answers; the field below for one's own words. */}
          {q.options.length > 0 && (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-2.5">
              {q.options.map((o, k) => {
                const why = o.why?.trim() || splitCost(o.description ?? '').why
                return (
                  <button
                    key={o.label}
                    type="button"
                    onClick={() => onAnswer(optionLabel(o.label))}
                    className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-foreground/15 bg-foreground/[0.03] px-3.5 py-3 text-left backdrop-blur-md transition-colors hover:border-foreground/40 hover:bg-foreground/[0.06]"
                  >
                    <span className="flex items-start gap-2">
                      <span className="min-w-0 flex-1 text-ui font-medium text-foreground">
                        <Inline text={optionLabel(o.label)} />
                      </span>
                      <span className="font-mono text-micro text-muted-foreground">{k + 1}</span>
                    </span>
                    {why && (
                      <span className="text-note leading-snug text-muted-foreground">
                        <Inline text={why} />
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
          {/* A link: the same named links as everywhere a question shows. */}
          {field.kind === 'link' ? (
            <LinkField placeholder={field.placeholder || t('questionDialog.freeText')} onChange={setOwn} onEnter={() => own.trim() && onAnswer(own.trim())} />
          ) : (
          <div className="flex items-center gap-2 rounded-lg border bg-surface-travail px-3 focus-within:border-foreground/40">
            <PenLine className="size-3.5 shrink-0 text-muted-foreground" />
            <Input
              variant="bare"
              autoFocus={autoFocus}
              value={own}
              onChange={(e) => setOwn(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && own.trim()) {
                  e.preventDefault()
                  onAnswer(own.trim())
                }
              }}
              placeholder={field.placeholder || t('questionDialog.freeText')}
              className="h-10 min-w-0 flex-1 text-lecture"
            />
          </div>
          )}
        </div>
      ) : (
      <div role={multi ? 'group' : 'radiogroup'} className={cards ? 'grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-2.5' : 'flex flex-col gap-2'}>
        {upFront.map((o) => {
          const k = q.options.indexOf(o)
          const name = optionLabel(o.label)
          const picked = !own.trim() && (multi ? many.includes(name) : chosen === name)
          const advised = multi ? o.recommended === true : k === recommended
          const parsed = splitCost(o.description ?? '')
          const why = o.why?.trim() || parsed.why
          const cost = o.cost?.trim() || parsed.cost
          const pick = (): void => {
            if (multi) toggle(name)
            else setChosen(name)
            setOwn('')
            setWriting(false)
          }
          if (cards)
            return (
              <button
                key={o.label}
                type="button"
                role={multi ? 'checkbox' : 'radio'}
                aria-checked={picked}
                onClick={pick}
                className={cn(
                  'flex min-w-0 flex-col gap-2.5 rounded-lg border p-3.5 text-left transition-colors',
                  picked ? 'border-foreground/70 bg-accent ring-1 ring-foreground/40' : 'hover:border-foreground/30 hover:bg-accent/40',
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center -space-x-1.5">
                    {(o.stacks ?? []).map((st) => (
                      <span key={st} className="flex size-10 items-center justify-center rounded-md border bg-background">
                        <StackLogo stack={st} size={22} />
                      </span>
                    ))}
                  </span>
                  <span className="font-mono text-micro text-muted-foreground">{k + 1}</span>
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-ui font-semibold text-foreground">
                    <Inline text={name} />
                  </span>
                  {advised && <RecommendedPill />}
                </span>
                {why && (
                  <span className="text-note leading-[18px] text-muted-foreground">
                    <Inline text={why} />
                  </span>
                )}
                {cost && (
                  <span className="mt-auto border-t pt-2 text-note leading-[18px] text-foreground/80">
                    <span className="text-muted-foreground">{`${t('questionDialog.cost')} `}</span>
                    <Inline text={cost} />
                  </span>
                )}
              </button>
            )
          return (
            <button
              key={o.label}
              type="button"
              role={multi ? 'checkbox' : 'radio'}
              aria-checked={picked}
              onClick={pick}
              className={cn(
                'flex min-w-0 flex-col gap-1 rounded-lg border px-3 py-2.5 text-left transition-colors',
                picked ? 'border-foreground/70 bg-accent ring-1 ring-foreground/40' : 'hover:border-foreground/30 hover:bg-accent/40',
              )}
            >
              <span className="flex items-start gap-2">
                <span
                  className={cn(
                    // Several answers: a square to tick; one: a round to pick.
                    'mt-[2px] flex size-4 shrink-0 items-center justify-center border',
                    'rounded-none',
                    picked ? 'border-transparent bg-foreground text-background' : 'border-muted-foreground/50',
                  )}
                >
                  {picked && <Check className="size-2.5" strokeWidth={3.5} />}
                </span>
                <span className="min-w-0 flex-1 text-ui font-medium text-foreground">
                  <Inline text={name} />
                </span>
                {advised && <RecommendedPill />}
              </span>
              {why && (
                <span className="pl-6 text-ui leading-[1.5] text-muted-foreground">
                  <Inline text={why} />
                </span>
              )}
              {cost && (
                <span className="flex gap-1.5 pl-6 text-note leading-[1.45] text-muted-foreground">
                  <Scale className="mt-[2px] size-3 shrink-0" />
                  <span>
                    <span className="font-medium text-foreground/80">{`${t('questionDialog.cost')} `}</span>
                    <Inline text={cost} />
                  </span>
                </span>
              )}
            </button>
          )
        })}
      </div>

      )}

      {catalogue && !field && <Catalogue options={q.options.filter((o) => !upFront.includes(o))} isPicked={isPicked} pick={pickName} multi={multi} />}

      {/* The context: its first paragraph says why it's asked; the rest is there to check. */}
      {lead && !bare && (
        <div className="rounded-lg border bg-muted/20 px-3 py-2.5">
          <div className={PROSE}>
            <Markdown remarkPlugins={[remarkGfm]} components={codeComponents}>{detail ? (q.lead?.trim() ? `${lead}\n\n${rest}` : context) : lead}</Markdown>
          </div>
          {rest && (
            <button
              type="button"
              onClick={() => setDetail(!detail)}
              className="mt-1 flex items-center gap-1 text-note text-muted-foreground hover:text-foreground"
            >
              <ChevronRight className={cn('size-3 transition-transform', detail && 'rotate-90')} />
              {detail ? t('questionDialog.lessDetail') : t('questionDialog.moreDetail')}
            </button>
          )}
        </div>
      )}

      {writing && !field ? (
        <Textarea
          autoFocus
          rows={2}
          value={own}
          onChange={(e) => setOwn(e.target.value)}
          placeholder={t('questionDialog.freeText')}
          className="text-ui"
        />
      ) : null}

      {/* In a narrow column (a mission's conversation on a small screen) the buttons go to the next line. */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {!writing && !field && (
          <Button variant="ghost" size="sm" className="h-7 px-2 text-ui text-muted-foreground" onClick={() => setWriting(true)}>
            {t('questionDialog.ownAnswer')}
          </Button>
        )}
        <span className="flex-1" />
        {onDecide && (
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={onDecide}>
            {t('creation.question.decide')}
          </Button>
        )}
        <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={secondary.run}>
          {secondary.label}
          {secondary.shortcut && <Shortcut keys={secondary.shortcut} className="text-muted-foreground" />}
        </Button>
        <Button size="sm" className="h-7 text-ui" disabled={!answer} onClick={() => onAnswer(answer)}>
          {t('questionDialog.keep')}
          <Shortcut keys="⌘↵" />
        </Button>
      </div>
    </div>
  )
}

/**
 * The rest of a catalogue, below the recommendation: by family, each choice a compact tile with its
 * logo and its sentence, a search across them. Picked the same way as the choices up front.
 */
function Catalogue({
  options,
  isPicked,
  pick,
  multi,
}: {
  options: AskQuestion['options']
  isPicked: (name: string) => boolean
  pick: (name: string) => void
  multi: boolean
}): React.JSX.Element {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = options.filter((o) => !q || `${o.label} ${o.why ?? ''} ${o.group ?? ''} ${(o.stacks ?? []).join(' ')}`.toLowerCase().includes(q))
  const groups = [...new Set(shown.map((o) => o.group || t('questionDialog.otherGroup')))]
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="text-note font-medium text-muted-foreground">{t('questionDialog.catalogue', { count: options.length })}</span>
        <span className="h-px flex-1 bg-border" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('questionDialog.search')}
          className="h-7 w-44 px-2 text-ui"
        />
      </div>
      {groups.map((g) => (
        <div key={g} className="flex flex-col gap-1.5">
          <span className="text-micro font-medium tracking-wide text-muted-foreground uppercase">{g}</span>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-1.5">
            {shown
              .filter((o) => (o.group || t('questionDialog.otherGroup')) === g)
              .map((o) => {
                const name = optionLabel(o.label)
                const picked = isPicked(name)
                return (
                  <button
                    key={o.label}
                    type="button"
                    role={multi ? 'checkbox' : 'radio'}
                    aria-checked={picked}
                    onClick={() => pick(name)}
                    title={o.why ?? ''}
                    className={cn(
                      'flex min-w-0 items-center gap-2 rounded-md border px-2.5 py-2 text-left transition-colors',
                      picked ? 'border-foreground/70 bg-accent ring-1 ring-foreground/40' : 'hover:border-foreground/30 hover:bg-accent/40',
                    )}
                  >
                    {(o.stacks ?? []).length > 0 && hasLogo(o.stacks![0]) ? (
                      <StackLogo stack={o.stacks![0]} size={16} />
                    ) : (
                      <span className={cn('size-3.5 shrink-0 border', picked && 'border-transparent bg-foreground')} />
                    )}
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-ui font-medium">{name}</span>
                      {o.why && <span className="truncate text-note text-muted-foreground">{o.why}</span>}
                    </span>
                  </button>
                )
              })}
          </div>
        </div>
      ))}
    </div>
  )
}
