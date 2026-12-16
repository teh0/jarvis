// An open question: its explanation, its options, its free answer and its send.
import { Fragment, useEffect, useRef } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Inline, optionLabel, splitCost, type AskQuestion } from '@/components/question/ask'
import { answerOf, lookOf, placeholderOf } from '../../../../shared/questionForms.mjs'
import { ANSWER_FIELDS } from '@/components/question/fields'
import { OPTION_LOOKS } from '@/components/question/looks'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { Kbd, Shortcut } from '@/components/ui/kbd'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { ArrowLeft, ChevronRight } from '@/components/ui/icons'
import { Pill } from '@/components/ui/pill'
import { Head, Mark } from '@/components/question/frame'
import { useShown } from '@/lib/shown'
import { CardLight, useCardLight } from '@/components/ui/scene'
import { AskedAbout, CanvasLink, useQuestionVisuals, VisualChoices } from '@/components/question/visuals'
import { useHeld } from '@/components/conversation/drafts'
import './choice.css'

/** Question windows open now: while one is, the cards in the stream leave the keys to it. */
let windows = 0

/** Past this many choices the card shows the first ones and sends the rest to the window. */
const CARD_ROWS = 5

/**
 * One question open, in the window or in the card: its head, its choices stacked as rows (each its name, then its
 * reason under it, the recommended one marked; a family's heading when the agent grouped them), drawn in the question's
 * look (`OPTION_LOOKS`: logos, a preview beside them), the field of its answer form always at the bottom (`ANSWER_FIELDS`), 'Skip' and 'Answer' at the foot. 1–9 pick, ↑↓ move, ↵
 * answers — the window's keys while it is open, else the card's (Esc passes there; in the window Esc closes it).
 */
export function QuestionView({
  q,
  frame,
  keys,
  onAnswer,
  onSkip,
  onDecide,
  onBack,
  onMore,
  all = false,
  layout,
  kept = '',
}: {
  q: AskQuestion
  frame: 'window' | 'card'
  /** its keys listened to */
  keys: boolean
  /** `words`: the person's own words, written beside choices rather than picking one */
  onAnswer: (r: string, words?: boolean) => void
  onSkip: () => void
  onDecide: () => void
  /** in a round, back to the question before */
  onBack?: () => void
  /** the card: its window, for the choices it doesn't show */
  onMore?: () => void
  /** every option shown in the card, once « see them all » was clicked */
  all?: boolean
  /** the window: where its body and its foot go */
  layout?: (body: React.ReactNode, footer: React.ReactNode) => React.ReactNode
  /** where what you started answering it with is kept while you are elsewhere (drafts.ts, `useHeld`); none, not kept */
  kept?: string
}): React.JSX.Element {
  const inWindow = frame === 'window'
  const form = answerOf(q)
  const lookName = lookOf(q)
  const look = OPTION_LOOKS[lookName]
  // What it asks about and its choices' pictures, read in the project, and where they live on the canvas.
  const visual = lookName === 'visual'
  const visuals = useQuestionVisuals(q)
  const { Field, placeholder } = ANSWER_FIELDS[form]
  const multi = form === 'many'
  const names = q.options.map((o) => optionLabel(o.label))
  const recommended = q.options.findIndex((o) => o.recommended === true)
  const count = q.options.length
  // The lit row (pointer or arrows): the recommended one first, else the first; past the last row, the field.
  const keep = (name: string): string => (kept ? `${kept}:${name}` : '')
  const [hi, setHi] = useHeld(keep('hi'), Math.max(0, recommended))
  const [picked, setPicked] = useHeld<string[]>(keep('picked'), () => names.filter((_, k) => q.options[k].recommended === true))
  // One answer: a click picks it, 'Answer' sends it, the recommended one picked from the start; a double-click sends.
  const [chosen, setChosen] = useHeld(keep('chosen'), recommended)
  const toggle = (name: string): void => setPicked((l) => (l.includes(name) ? l.filter((x) => x !== name) : [...l, name]))
  const box = useRef<HTMLDivElement>(null)
  // What the field holds: your own words, links, files — they go before a pick: filling the field is answering with it.
  const [said, setSaid] = useHeld(keep('said'), '')
  const choice = multi ? picked.join(' · ') : chosen >= 0 ? names[chosen] : ''
  const answer = said || choice
  const send = (): void => {
    if (answer) onAnswer(answer, !!said && count > 0)
  }
  const field = (): HTMLElement | null => box.current?.querySelector<HTMLElement>('[data-own]') ?? null
  const take = (k: number): void => {
    if (k === count) return void field()?.focus()
    setHi(k)
    if (multi) toggle(names[k])
    else setChosen(k)
  }
  const step = (d: number): void => {
    const next = (hi + d + count + 1) % (count + 1)
    setHi(next)
    if (next === count) return void field()?.focus()
    if (box.current?.contains(document.activeElement) && document.activeElement !== box.current) box.current.focus()
    if (!multi) setChosen(next)
  }
  // The keys work at once — caught on the window before the composer hears them — unless one is typing: a field with
  // words in it keeps every key, an empty one keeps the digits and Space.
  useEffect(() => {
    if (!inWindow) return
    windows++
    return () => {
      windows--
    }
  }, [inWindow])
  // Only the view on screen hears them: a conversation kept behind (shell/keptViews.tsx) keeps still.
  const onScreen = useShown()
  useEffect(() => {
    if (!keys || !onScreen) return
    const onKey = (e: KeyboardEvent): void => {
      if (!inWindow && windows > 0) return
      const el = e.target as HTMLElement | null
      // A picture shown large (the viewer, a dialog) keeps its own keys: ← →, Esc.
      if (el?.closest?.('[role="dialog"]')) return
      const inField = !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')
      const typing = inField && (el as HTMLInputElement).value.trim() !== ''
      if (typing || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
      const digit = Number(e.key)
      let handled = true
      if (e.key === 'Escape' && !inWindow) onSkip()
      else if (e.key === 'ArrowDown') step(1)
      else if (e.key === 'ArrowUp') step(-1)
      else if (visual && !inField && e.key === 'ArrowRight') step(1)
      else if (visual && !inField && e.key === 'ArrowLeft') step(-1)
      else if (e.key === 'Enter' && !e.shiftKey) {
        if (!multi && chosen < 0 && hi < count) onAnswer(names[hi])
        else send()
      } else if (!inField && e.key === ' ' && multi && hi < count) toggle(names[hi])
      else if (!inField && digit >= 1 && digit <= Math.min(9, count)) take(digit - 1)
      else handled = false
      if (!handled) return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
  // A question with only a field takes the cursor there; else the keys go to the question.
  useEffect(() => {
    if (!keys || !onScreen) return
    const el = document.activeElement
    if (!inWindow && el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') && (el as HTMLInputElement).value.trim() !== '') return
    if (count === 0) field()?.focus()
    else box.current?.focus()
  }, [q.question, keys, onScreen])

  // A long list in the card: its first rows, the rest in the window.
  const cut = !inWindow && !all && count > CARD_ROWS + 1
  const shown = q.options.map((o, k) => ({ o, k })).filter(({ k }) => !cut || k < CARD_ROWS)
  // Grouped by family when the agent laid out a wide choice as a catalogue (Theo, 2026-10-16).
  const grouped = inWindow && count > 6 && q.options.some((o) => o.group)
  const families = grouped ? [...new Set(q.options.map((o) => o.group || t('questionDialog.otherGroup')))] : ['']
  const row = ({ o, k }: { o: AskQuestion['options'][number]; k: number }): React.JSX.Element => {
    const parsed = splitCost(o.description ?? '')
    const why = o.why?.trim() || parsed.why
    const cost = o.cost?.trim() || parsed.cost
    const on = !said && (multi ? picked.includes(names[k]) : chosen === k)
    const pressable = (
      <Choice
        role={multi ? 'checkbox' : 'radio'}
        aria-checked={on}
        data-on={on || undefined}
        data-alive={(hi === k && !on) || undefined}
        onMouseEnter={() => setHi(k)}
        onClick={() => take(k)}
        onDoubleClick={multi ? undefined : () => onAnswer(names[k])}
        className={cn('flex w-full min-w-0 items-start gap-3', inWindow ? 'px-3.5 py-3' : 'px-3 py-2.5')}
      >
        <Mark multi={multi} on={on} />
        {look.art?.(o)}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-default">
            <Inline text={names[k]} />
            {o.recommended === true && <Pill tone="success" size="sm">{t('questionDialog.recommended')}</Pill>}
          </span>
          {why && (
            <span className="text-sm text-subtle">
              <Inline text={why} />
            </span>
          )}
          {cost && (
            <span className="text-xs text-subtle">
              <span className="font-medium text-default">{t('questionDialog.cost')}</span> <Inline text={cost} />
            </span>
          )}
        </span>
        {k < 9 && <Kbd className="mt-0.5 shrink-0">{k + 1}</Kbd>}
      </Choice>
    )
    // Its preview, when the look has one: floating beside the choice under the pointer, taking no room in the card.
    const shown = look.hover?.(o)
    if (!shown) return <Fragment key={names[k]}>{pressable}</Fragment>
    return (
      <HoverCard key={names[k]} openDelay={150} closeDelay={60}>
        <HoverCardTrigger asChild>{pressable}</HoverCardTrigger>
        <HoverCardContent side="right" align="start" sideOffset={12} className="w-auto p-3">
          {shown}
        </HoverCardContent>
      </HoverCard>
    )
  }

  // The option lit, for what a look shows under the list (its guide): the one pointed at, else the one chosen.
  const lit = q.options[hi < count ? hi : chosen] ?? q.options[Math.max(0, recommended)]
  // A choice with its pictures: a card, its pictures first, then its words — its name and one line —, picked as a row is.
  const visualRow = (k: number, picture: React.ReactNode): React.JSX.Element => {
    const o = q.options[k]
    const why = o.why?.trim() || splitCost(o.description ?? '').why
    const on = !said && (multi ? picked.includes(names[k]) : chosen === k)
    return (
      <ChoiceCard key={names[k]} data-on={on || undefined} data-alive={(hi === k && !on) || undefined} onMouseEnter={() => setHi(k)} className="flex min-w-0 flex-col overflow-hidden">
        {picture}
        <Pressable
          role={multi ? 'checkbox' : 'radio'}
          aria-checked={on}
          onClick={() => take(k)}
          onDoubleClick={multi ? undefined : () => onAnswer(names[k])}
          className="relative flex w-full min-w-0 items-start gap-2.5 border-t border-subtle px-3 py-2.5 text-left"
        >
          <Mark multi={multi} on={on} />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-default">
              <Inline text={names[k]} />
              {o.recommended === true && <Pill tone="success" size="sm">{t('questionDialog.recommended')}</Pill>}
            </span>
            {why && (
              <span className="line-clamp-2 text-xs text-subtle" title={why}>
                {why}
              </span>
            )}
          </span>
          {k < 9 && <Kbd className="mt-0.5 shrink-0">{k + 1}</Kbd>}
        </Pressable>
      </ChoiceCard>
    )
  }
  const list = count > 0 && visual ? (
    <div role={multi ? 'group' : 'radiogroup'} className="min-w-0">
      <VisualChoices q={q} visuals={visuals} row={visualRow} />
    </div>
  ) : count > 0 && (
    <div role={multi ? 'group' : 'radiogroup'} className={cn('flex min-w-0 flex-1 flex-col', inWindow ? 'gap-inline' : 'gap-1.5')}>
      {families.map((g) => (
        <div key={g} className="flex flex-col gap-1">
          {grouped && <span className="px-3 pt-2 text-xs font-medium tracking-wide text-muted uppercase">{g}</span>}
          {shown.filter(({ o }) => !grouped || (o.group || t('questionDialog.otherGroup')) === g).map(row)}
        </div>
      ))}
      {cut && onMore && (
        <Button variant="quiet" size="sm" type="button" onClick={onMore} className="w-fit px-2.5 text-xs text-subtle has-[>svg]:px-2.5">
          {t('questionDialog.catalogue', { count: count - CARD_ROWS })}
          <ChevronRight className="size-3.5" />
        </Button>
      )}
    </div>
  )
  const body = (
    <div ref={box} tabIndex={-1} className="flex min-w-0 flex-col gap-4 outline-none">
      {/* The card's own head already says 'Jarvis asks you': the question comes straight under it. */}
      <Head q={q} size={inWindow ? 'window' : 'card'} />
      <CanvasLink visuals={visuals} />
      {/* What it asks a verdict on, above the choices: never a question about a thing the card doesn't show. */}
      <AskedAbout q={q} visuals={visuals} />
      {list}
      {look.below?.(lit)}
      {/* The field of its answer form, always: 'Something else…', a text, links, files. ↵ sends. */}
      <Field placeholder={placeholderOf(q) || t(placeholder)} alone={count === 0} onChange={setSaid} onSubmit={(r) => onAnswer(r, count > 0)} onFocus={() => setHi(count)} kept={keep('field')} />
    </div>
  )
  const footer = (
    <>
      {onBack && (
        <Quiet onClick={onBack}>
          <ArrowLeft className="size-3.5" />
          {t('questionCard.previous')}
        </Quiet>
      )}
      <Quiet onClick={onDecide}>{t('creation.question.decide')}</Quiet>
      <Quiet onClick={onSkip}>{t('questionCard.skip')}</Quiet>
      <span className="flex-1" />
      {inWindow && count > 0 && <span className="hidden text-xs text-muted md:inline">{t('questionCard.keys', { count: Math.min(9, count) })}</span>}
      <Button size={inWindow ? 'sm' : 'xs'} disabled={!answer && !(count > 0 && !multi && hi < count)} onClick={() => (answer ? send() : onAnswer(names[hi]))}>
        {t('questionCard.send')}
        <Shortcut keys="↵" />
      </Button>
    </>
  )
  if (layout) return <>{layout(body, footer)}</>
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {body}
      <div className="flex flex-wrap items-center gap-1">{footer}</div>
    </div>
  )
}

/**
 * A choice, each in its frame, living as the scenes' cards (ui/scene.tsx; Theo, 2026-11-18: the life from motion): under
 * the pointer a light follows it and its rim lights near it, flat — no tilt, no lift, in a stack —; the one lit by the
 * keys (`data-alive`) the same; the one taken (`data-on`) on the lifted surface with the strong rim.
 */
function Choice({ ref, className, children, onPointerMove, onPointerLeave, ...props }: React.ComponentProps<typeof Pressable>): React.JSX.Element {
  const light = useCardLight<HTMLButtonElement>()
  return (
    <Pressable
      {...props}
      ref={(el) => {
        light.face.current = el
        if (typeof ref === 'function') ref(el)
        else if (ref) ref.current = el
      }}
      onPointerMove={(e) => (onPointerMove?.(e), light.onPointerMove(e))}
      onPointerLeave={(e) => (onPointerLeave?.(e), light.onPointerLeave())}
      data-flat
      className={cn('scene-card question-choice', className)}
    >
      <CardLight />
      {children}
    </Pressable>
  )
}

/** A choice with its pictures (visuals.tsx): the same living card laid flat, holding its picture and its pressable words. */
function ChoiceCard({ className, children, onPointerMove, onPointerLeave, ...props }: React.ComponentProps<'div'>): React.JSX.Element {
  const light = useCardLight<HTMLDivElement>()
  return (
    <div
      {...props}
      ref={light.face}
      onPointerMove={(e) => (onPointerMove?.(e), light.onPointerMove(e))}
      onPointerLeave={(e) => (onPointerLeave?.(e), light.onPointerLeave())}
      data-flat
      className={cn('scene-card question-choice', className)}
    >
      <CardLight />
      {children}
    </div>
  )
}

/** A quiet text button: muted, brighter under the pointer. */
function Quiet({ onClick, children }: { onClick: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <Button variant="quiet" size="xs" type="button" onClick={onClick} className="px-2 font-normal text-subtle has-[>svg]:px-2">
      {children}
    </Button>
  )
}
