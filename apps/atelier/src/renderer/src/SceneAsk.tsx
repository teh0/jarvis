import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { type AskQuestion, Inline, RecommendedPill, optionLabel, splitContext, splitCost, splitQuestion, withOptions } from './AskView'
import StackLogo, { hasLogo } from './StackLogo'
import LinkField from './LinkField'
import { Button } from '@/components/ui/button'
import { StateIcon } from '@/components/design/state'
import { ChevronRight } from '@/components/design/icons'

/**
 * A question in the discussion's scene, in its own language rather than a form's (Theo, 2026-10-16:
 * « la coexistence entre notre nouveau style et le style de composant AI UI classique »): the question
 * as large as Jarvis's words; each choice a line of large text after a square cell — empty, or full
 * once picked —, its why and its cost small and grey beneath, no frame; the recommendation in one quiet
 * word; your own answer on a bare line. 1–9 pick, ↵ answers. Same behaviour as AskView: one choice or
 * several, a field when it asks for a piece of information, your own words over any choice. Built on
 * shadcn's radio group, checkbox and input — their keyboard and screen-reader behaviour —, dressed as
 * cells: the components are shadcn's, the look is Jarvis's.
 */

/**
 * A choice's mark: a square cell, as everywhere in Jarvis, never full (Theo, 2026-10-20: « garde le carré
 * mais pas plein »): one answer, a smaller square lit inside it once picked; several, a tick in it.
 */
const MARK = 'mt-[0.2em] size-4 rounded-none border-foreground/35 shadow-none transition-colors duration-200 group-hover:border-foreground/60 data-[state=checked]:border-foreground dark:bg-transparent'
const RADIO_MARK = `${MARK} [&_svg]:hidden data-[state=checked]:bg-foreground data-[state=checked]:shadow-[inset_0_0_0_3px_var(--background)] dark:data-[state=checked]:bg-foreground`
const CHECK_MARK = `${MARK} data-[state=checked]:bg-transparent data-[state=checked]:text-foreground dark:data-[state=checked]:bg-transparent [&_svg]:size-3`
export default function SceneAsk({
  q: given,
  position,
  total,
  onAnswer,
  onSkip,
  onDecide,
  prominent = false,
  ownElsewhere = false,
  voice,
}: {
  /** my own words before the question, its subject and place after them on the same line */
  voice?: string
  /** your own words go in the composer under it (the discussion): no second field here */
  ownElsewhere?: boolean
  /**
   * The question itself up front (the setup's interview, Theo, 2026-10-16: « mettre en valeur la
   * question, quitte à enlever "L'idée · 1/3" »): larger, with nothing above it.
   */
  prominent?: boolean
  q: AskQuestion
  position: number
  total: number
  onAnswer: (answer: string) => void
  onSkip: () => void
  /** « Décide pour moi » */
  onDecide?: () => void
}): React.JSX.Element {
  const q = withOptions(given)
  const recommended = Math.max(0, q.options.findIndex((o) => o.recommended === true))
  const multi = q.multiSelect === true && !q.input
  const field = q.input
  // Beside a field, nothing picked ahead: the proposals are ways out, the field the question.
  const [chosen, setChosen] = useState(field ? '' : optionLabel(q.options[recommended]?.label ?? ''))
  const [many, setMany] = useState<string[]>(() => q.options.filter((o) => o.recommended === true).map((o) => optionLabel(o.label)))
  const [own, setOwn] = useState('')
  const [detail, setDetail] = useState(false)
  // A link asked for: several, each with its name (Theo, 2026-10-16: « pouvoir ajouter plusieurs
  // liens avec des noms »), the dashboard's mockup and the fronts'. One « name : link » line each.
  const [linked, setLinked] = useState('')
  const [linksKey, setLinksKey] = useState(0)
  const answer = (field?.kind === 'link' ? linked : own.trim()) || (multi ? many.join(' · ') : chosen)
  const { question, context } = splitQuestion(q)
  const fromContext = splitContext(context)
  const lead = q.lead?.trim() || fromContext.lead
  const rest = q.lead?.trim() ? context : fromContext.rest

  const pick = (name: string): void => {
    if (multi) setMany((l) => (l.includes(name) ? l.filter((x) => x !== name) : [...l, name]))
    else setChosen(name)
    setOwn('')
    // A way out picked (« Pas de maquette »): the links typed go.
    setLinked('')
    setLinksKey((n) => n + 1)
  }
  const picked = (name: string): boolean => !own.trim() && (multi ? many.includes(name) : chosen === name)

  const ownLine = (
    <Input
      value={own}
      autoFocus={Boolean(field)}
      onChange={(e) => setOwn(e.target.value)}
      placeholder={field?.placeholder ?? t('questionDialog.freeText')}
      variant="bare"
      className={cn(
        'border-b border-foreground/15 py-2 placeholder:text-muted-foreground/70 focus-visible:border-b focus-visible:border-foreground/50',
        field && prominent ? 'h-auto text-[20px]' : 'text-[15px]',
      )}
    />
  )

  // The keys work at once, unless one is typing elsewhere.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = document.activeElement
    if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) return
    box.current?.focus()
  }, [q.question])

  return (
    <div
      ref={box}
      tabIndex={-1}
      className="anim-arrive flex min-w-0 flex-col gap-6 outline-none"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey && answer) {
          e.preventDefault()
          onAnswer(answer)
          return
        }
        if ((e.target as HTMLElement).tagName === 'INPUT') return
        const n = Number(e.key)
        if (n >= 1 && n <= Math.min(9, q.options.length)) pick(optionLabel(q.options[n - 1].label))
      }}
    >
      <div className="flex flex-col gap-3">
        {voice ? (
          <p className="flex flex-wrap items-center gap-x-2 text-ui">
            <StateIcon state="waitingOnYou" size={12} />
            <span className="font-medium text-etat-attention-texte">{voice}</span>
            {(q.header || total > 1) && (
              <span className="text-muted-foreground">· {[q.header, total > 1 ? t('chatView.scene.position', { position, total }) : ''].filter(Boolean).join(' · ')}</span>
            )}
          </p>
        ) : (
          !prominent &&
          (q.header || total > 1) && (
            <p className="font-display text-note tracking-tight text-muted-foreground">
              {[q.header, total > 1 ? t('chatView.scene.position', { position, total }) : ''].filter(Boolean).join(' · ')}
            </p>
          )
        )}
        <h2 className={cn('text-foreground', prominent ? 'text-[28px] leading-[1.25] font-medium tracking-[-0.01em]' : 'text-[19px] leading-[1.4] font-medium tracking-[-0.005em]')}>
          <Inline text={question} />
        </h2>
        {lead && (
          <div className="text-[15px] leading-relaxed text-muted-foreground">
            <Inline text={lead} />
          </div>
        )}
        {rest && (
          <>
            {/* The detail behind a clear opener (Theo, 2026-10-20: « mieux afficher Lire le détail »): an arrow that
                turns, and once open, the detail in a panel of its own. */}
            <button
              type="button"
              aria-expanded={detail}
              onClick={() => setDetail(!detail)}
              className="group/detail flex items-center gap-1.5 self-start text-ui text-foreground/75 hover:text-foreground"
            >
              <ChevronRight className={cn('size-3.5 transition-transform duration-200', detail && 'rotate-90')} />
              <span className="underline decoration-foreground/25 underline-offset-4 group-hover/detail:decoration-foreground/60">
                {detail ? t('questionDialog.lessDetail') : t('questionDialog.moreDetail')}
              </span>
            </button>
            {detail && (
              <div className="anim-arrive prose prose-sm max-w-none bg-foreground/[0.04] px-4 py-3 text-[14px] text-muted-foreground dark:prose-invert">
                <Markdown remarkPlugins={[remarkGfm]}>{rest}</Markdown>
              </div>
            )}
          </>
        )}
      </div>

      {/* A question that wants the person's own answer: its field first, the way in; the options
          after, the other ways out. */}
      {field &&
        (field.kind === 'link' ? (
          <LinkField
            key={linksKey}
            placeholder={field.placeholder ?? t('questionDialog.freeText')}
            onChange={(text) => {
              setLinked(text)
              if (text) setChosen('')
            }}
            large={prominent}
          />
        ) : (
          ownLine
        ))}

      {q.options.length > 0 && (
        <RadioGroup
          // Several answers: checkboxes in the same rows; one: the group, arrows move through it.
          value={multi || own.trim() ? '' : chosen}
          onValueChange={pick}
          className="flex flex-col gap-2"
        >
          {q.options.map((o, k) => {
            const name = optionLabel(o.label)
            const on = picked(name)
            const id = `scene-ask-${k}`
            const { why, cost } = o.cost ? { why: o.why ?? o.description ?? '', cost: o.cost } : splitCost(o.why ?? o.description ?? '')
            return (
              // Each choice a row of its own, framed, the one picked lit (Theo, 2026-10-20: « plus clair »).
              <label
                key={o.label}
                htmlFor={id}
                className={cn(
                  'group flex cursor-pointer items-start gap-4 border px-4 py-3 transition-colors duration-200',
                  on ? 'border-foreground/50 bg-foreground/[0.06]' : 'border-foreground/10 hover:border-foreground/25 hover:bg-foreground/[0.03]',
                )}
              >
                {multi ? (
                  <Checkbox id={id} checked={on} onCheckedChange={() => pick(name)} className={CHECK_MARK} />
                ) : (
                  <RadioGroupItem id={id} value={name} className={RADIO_MARK} />
                )}
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className={cn(prominent ? 'text-[17px]' : 'text-[15px]', 'leading-snug font-medium transition-colors duration-300', on ? 'text-foreground' : 'text-foreground/85 group-hover:text-foreground')}>
                    {/* A technology shows its logo before its name. */}
                    {(o.stacks ?? []).filter(hasLogo).map((st) => (
                      <span key={st} className="mr-2 inline-block align-[-3px]">
                        <StackLogo stack={st} size={16} />
                      </span>
                    ))}
                    <Inline text={name} />
                    {o.recommended && <RecommendedPill className="ml-3" />}
                  </span>
                  {why && (
                    <span className="text-[14px] leading-relaxed text-muted-foreground/80">
                      <Inline text={why} />
                    </span>
                  )}
                  {cost && (
                    <span className="text-[13px] leading-relaxed text-muted-foreground/65">
                      <span className="text-etat-attention-texte/80">{t('questionDialog.cost')}</span> <Inline text={cost} />
                    </span>
                  )}
                </span>
                {k < 9 && <span className="mt-[0.5em] font-mono text-micro text-muted-foreground/60">{k + 1}</span>}
              </label>
            )
          })}
        </RadioGroup>
      )}

      {/* Your own words: a bare line, over any choice. */}
      {!field && !ownElsewhere && ownLine}

      {/* At the right, as the discussion's send: the answer last, where the eye ends. */}
      <div className="flex items-center justify-end gap-2">
        {onDecide && (
          <Button variant="ghost" size="sm" className="h-8 text-ui text-muted-foreground" onClick={onDecide}>
            {t('creation.question.decide')}
          </Button>
        )}
        <Button variant="ghost" size="sm" className="h-8 text-ui text-muted-foreground" onClick={onSkip}>
          {t('creation.question.skip')}
        </Button>
        <Button size="sm" className="h-8 gap-1.5 px-4 text-ui" disabled={!answer} onClick={() => onAnswer(answer)}>
          {t('chatView.scene.reply')}
          <span className="font-mono text-note opacity-60">↵</span>
        </Button>
      </div>
    </div>
  )
}
