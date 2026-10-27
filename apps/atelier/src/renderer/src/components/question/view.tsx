// An open question: its explanation, its options, its free answer and its send.
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Inline, optionLabel, splitCost, type AskQuestion } from '@/components/question/ask'
import StackLogo, { hasLogo } from '@/components/project/stackLogo'
import { Kbd, Shortcut } from '@/components/ui/kbd'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { ArrowLeft, ChevronRight, Plus } from '@/components/ui/icons'
import { Pill } from '@/components/ui/pill'
import { Head, Mark } from '@/components/question/frame'

/** Question windows open now: while one is, the cards in the stream leave the keys to it. */
let windows = 0

/** Past this many choices the card shows the first ones and sends the rest to the window. */
const CARD_ROWS = 5

/**
 * One question open, in the window or in the card: its head, its choices stacked as rows (each its name, then its
 * reason under it, the recommended one marked; logos for technologies; a family's heading when the agent grouped them),
 * a field for your own words always at the bottom, « Passer » and « Répondre » at the foot. 1–9 pick, ↑↓ move, ↵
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
  layout,
}: {
  q: AskQuestion
  frame: 'window' | 'card'
  /** its keys listened to */
  keys: boolean
  onAnswer: (r: string) => void
  onSkip: () => void
  onDecide: () => void
  /** in a round, back to the question before */
  onBack?: () => void
  /** the card: its window, for the choices it doesn't show */
  onMore?: () => void
  /** the window: where its body and its foot go */
  layout?: (body: React.ReactNode, footer: React.ReactNode) => React.ReactNode
}): React.JSX.Element {
  const inWindow = frame === 'window'
  const multi = q.multiSelect === true
  const names = q.options.map((o) => optionLabel(o.label))
  const recommended = q.options.findIndex((o) => o.recommended === true)
  const count = q.options.length
  // The lit row (pointer or arrows): the recommended one first, else the first; past the last row, the field.
  const [hi, setHi] = useState(Math.max(0, recommended))
  const [picked, setPicked] = useState<string[]>(() => names.filter((_, k) => q.options[k].recommended === true))
  // One answer: a click picks it, « Répondre » sends it, the recommended one picked from the start; a double-click sends.
  const [chosen, setChosen] = useState(recommended)
  const toggle = (name: string): void => setPicked((l) => (l.includes(name) ? l.filter((x) => x !== name) : [...l, name]))
  const box = useRef<HTMLDivElement>(null)
  const linkField = q.input?.kind === 'link'
  const [links, setLinks] = useState<string[]>([''])
  const [own, setOwn] = useState('')
  const said = linkField ? links.map((l) => l.trim()).filter(Boolean).join('\n') : own.trim()
  // Your own words go before a pick: typing in the field is answering with them.
  const choice = multi ? picked.join(' · ') : chosen >= 0 ? names[chosen] : ''
  const answer = said || choice
  const send = (): void => {
    if (answer) onAnswer(answer)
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
  useEffect(() => {
    if (!keys) return
    const onKey = (e: KeyboardEvent): void => {
      if (!inWindow && windows > 0) return
      const el = e.target as HTMLElement | null
      const inField = !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')
      const typing = inField && (el as HTMLInputElement).value.trim() !== ''
      if (typing || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
      const digit = Number(e.key)
      let handled = true
      if (e.key === 'Escape' && !inWindow) onSkip()
      else if (e.key === 'ArrowDown') step(1)
      else if (e.key === 'ArrowUp') step(-1)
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
    if (!keys) return
    const el = document.activeElement
    if (!inWindow && el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') && (el as HTMLInputElement).value.trim() !== '') return
    if (count === 0) field()?.focus()
    else box.current?.focus()
  }, [q.question, keys])

  // A long list in the card: its first rows, the rest in the window.
  const cut = !inWindow && count > CARD_ROWS + 1
  const shown = q.options.map((o, k) => ({ o, k })).filter(({ k }) => !cut || k < CARD_ROWS)
  // Grouped by family when the agent laid out a wide choice as a catalogue (Theo, 2026-10-16).
  const grouped = inWindow && count > 6 && q.options.some((o) => o.group)
  const families = grouped ? [...new Set(q.options.map((o) => o.group || t('questionDialog.otherGroup')))] : ['']
  const row = ({ o, k }: { o: AskQuestion['options'][number]; k: number }): React.JSX.Element => {
    const parsed = splitCost(o.description ?? '')
    const why = o.why?.trim() || parsed.why
    const cost = o.cost?.trim() || parsed.cost
    const on = !said && (multi ? picked.includes(names[k]) : chosen === k)
    const stacks = (o.stacks ?? []).filter(hasLogo)
    return (
      <Pressable
        key={names[k]}
        role={multi ? 'checkbox' : 'radio'}
        aria-checked={on}
        onMouseEnter={() => setHi(k)}
        onClick={() => take(k)}
        onDoubleClick={multi ? undefined : () => onAnswer(names[k])}
        className={cn(
          'flex w-full min-w-0 items-start gap-3 rounded-control text-left transition-colors duration-120',
          inWindow ? 'px-3 py-3' : 'px-2.5 py-2',
          on ? 'bg-selected' : hi === k ? 'bg-hover' : '',
        )}
      >
        <Mark multi={multi} on={on} />
        {stacks.length > 0 && (
          <span className="flex shrink-0 items-center -space-x-1">
            {stacks.slice(0, 3).map((st) => (
              <span key={st} className="grid size-7 place-items-center rounded-control border border-muted bg-input">
                <StackLogo stack={st} size={16} />
              </span>
            ))}
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body font-semibold text-default">
            <Inline text={names[k]} />
            {o.recommended === true && <Pill tone="success" size="sm">{t('questionDialog.recommended')}</Pill>}
          </span>
          {why && (
            <span className="text-body text-subtle">
              <Inline text={why} />
            </span>
          )}
          {cost && (
            <span className="text-small text-subtle">
              <span className="font-medium text-warning-text">{t('questionDialog.cost')}</span> <Inline text={cost} />
            </span>
          )}
        </span>
        {k < 9 && <Kbd className="mt-0.5 shrink-0">{k + 1}</Kbd>}
      </Pressable>
    )
  }

  const fieldClass =
    'w-full rounded-control border border-muted bg-input px-3 py-2.5 text-reading text-default outline-none transition-colors duration-120 placeholder:text-muted focus:border-active'
  const placeholder = q.input?.placeholder?.trim() || (q.input?.kind === 'link' ? t('questionCard.link') : t('questionCard.otherThing'))
  const body = (
    <div ref={box} tabIndex={-1} className="flex min-w-0 flex-col gap-4 outline-none">
      {/* The card's own head already says « Jarvis te demande »: the question comes straight under it. */}
      <Head q={q} size={inWindow ? 'window' : 'card'} />
      {count > 0 && (
        <div role={multi ? 'group' : 'radiogroup'} className={cn('flex flex-col', inWindow ? 'gap-1' : 'gap-0.5', !inWindow && '-mx-2.5')}>
          {families.map((g) => (
            <div key={g} className="flex flex-col gap-1">
              {grouped && <span className="px-3 pt-2 text-small font-semibold tracking-wide text-muted uppercase">{g}</span>}
              {shown.filter(({ o }) => !grouped || (o.group || t('questionDialog.otherGroup')) === g).map(row)}
            </div>
          ))}
          {cut && onMore && (
            <Button variant="quiet" size="sm" type="button" onClick={onMore} className="w-fit px-2.5 text-small text-subtle has-[>svg]:px-2.5">
              {t('questionDialog.catalogue', { count: count - CARD_ROWS })}
              <ChevronRight className="size-3.5" />
            </Button>
          )}
        </div>
      )}
      {/* Your own words, always: « Autre chose… », or the field the question asks for (a link, a piece of text). ↵ sends. */}
      {linkField ? (
        <div className="flex flex-col gap-2">
          {links.map((l, k) => (
            <input
              key={k}
              data-own={k === 0 ? '' : undefined}
              autoFocus={k === links.length - 1 && k > 0}
              value={l}
              onChange={(e) => setLinks((all) => all.map((x, i) => (i === k ? e.target.value : x)))}
              onFocus={() => setHi(count)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && said) {
                  e.preventDefault()
                  onAnswer(said)
                }
              }}
              placeholder={placeholder}
              className={cn(fieldClass, 'h-10 py-0 font-mono text-body placeholder:font-sans')}
            />
          ))}
          {links[links.length - 1].trim() && (
            <Button variant="link" size="inline" type="button" onClick={() => setLinks((all) => [...all, ''])} className="flex h-7 w-fit items-center gap-1.5 text-small text-subtle">
              <Plus className="size-3.5" />
              {t('questionCard.addLink')}
            </Button>
          )}
        </div>
      ) : (
        <textarea
          data-own=""
          value={own}
          onChange={(e) => setOwn(e.target.value)}
          onFocus={() => setHi(count)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && own.trim()) {
              e.preventDefault()
              onAnswer(own.trim())
            }
          }}
          rows={1}
          placeholder={placeholder}
          className={cn(fieldClass, 'max-h-40 resize-none [field-sizing:content]', q.input?.kind === 'text' && count === 0 ? 'min-h-24' : 'min-h-10')}
        />
      )}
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
      <span className="flex-1" />
      {inWindow && count > 0 && <span className="hidden text-small text-muted md:inline">{t('questionCard.keys', { count: Math.min(9, count) })}</span>}
      <Button variant="ghost" size={inWindow ? 'sm' : 'xs'} className="text-subtle" onClick={onSkip}>
        {t('questionCard.skip')}
        {!inWindow && <Shortcut keys="Esc" />}
      </Button>
      <Button size={inWindow ? 'sm' : 'xs'} disabled={!answer && !(count > 0 && !multi && hi < count)} onClick={() => (answer ? send() : onAnswer(names[hi]))}>
        {t('questionCard.send')}
        <Shortcut keys="↵" />
      </Button>
    </>
  )
  if (layout) return <>{layout(body, footer)}</>
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {body}
      <div className="flex flex-wrap items-center gap-2">{footer}</div>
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
