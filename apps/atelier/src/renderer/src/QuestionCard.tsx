import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { ChatItem } from '../../shared/chat'
import { answerOf, formatReply, readReply, replyInOneLine } from '../../shared/reply'
import { keptCardOf } from '../../shared/keptAsk'
import { t } from '../../shared/i18n'
import { Inline, RecommendedPill, optionLabel, skippedAnswer, splitContext, splitCost, splitQuestion, withOptions, type AskQuestion } from './AskView'
import StackLogo, { hasLogo } from './StackLogo'
import { Prose } from '@/components/design/prose'
import { Shortcut } from '@/components/design/misc'
import { AskTile, AskWindow, RoundSteps } from '@/components/design/askWindow'
import { AuthorAvatar } from '@/components/conversation/members'
import { Button } from '@/components/ui/button'
import { ArrowLeft, Check, ChevronRight, Help, Maximize2, Minus, Plus } from '@/components/design/icons'

/** The questions whose window was closed (« plus tard »): it doesn't open again by itself when the card remounts. */
const later = new Set<string>()
/** Question windows open now: while one is, the cards in the stream leave the keys to it. */
let windows = 0

/**
 * A question I ask you (GLOSSARY.md; « Pouvoirs de Jarvis »): a real window opens over the shell, and the message where I
 * ask carries the same question as a card in the stream — answered from either, the same way (`answer`). The window: my
 * face, « Jarvis te demande », where it comes from, a round's steps, the × that leaves it for later (the question stays,
 * its card in the stream). The card: a tinted tile, the same rows, compact, « Ouvrir » to bring the window back. A round
 * folds each answered question and goes out whole once every question has its answer.
 */
export default function QuestionCard({
  ask,
  folderId,
  onReply,
  answered: given,
  from = '',
  window: opens = true,
}: {
  ask: Ask
  folderId: string
  /** where the answer goes; Jarvis's drafts folder when not given */
  onReply?: (text: string) => void
  /** answers already given in the round (the System page's sample) */
  answered?: Record<number, string>
  /** where it comes from: the project and the salon */
  from?: string
  /** the window opens by itself when the question arrives (not on the System page's samples) */
  window?: boolean
}): React.JSX.Element {
  const reply = onReply ?? ((text: string) => void window.atelier.replyAsk(folderId, ask.qid, text))
  const qs = ask.questions.map((q) => withOptions(q as AskQuestion))
  const [answers, setAnswers] = useState<Record<number, string>>(given ?? {})
  const firstOpen = (all: Record<number, string>): number => qs.findIndex((_, k) => !all[k])
  const [open, setOpen] = useState(() => Math.max(0, firstOpen(answers)))
  // Which way the round went last: the next question slides in from the right, the one before from the left.
  const [way, setWay] = useState<'next' | 'back' | null>(null)
  const [windowed, setWindowed] = useState(opens && !later.has(ask.qid))
  const close = (): void => {
    later.add(ask.qid)
    setWindowed(false)
  }

  const answer = (i: number, r: string): void => {
    if (!r) return
    const all = { ...answers, [i]: r }
    setAnswers(all)
    const next = firstOpen(all)
    if (next >= 0) {
      setWay(next > i ? 'next' : 'back')
      return setOpen(next)
    }
    setWindowed(false)
    reply(formatReply(ask.questions, all))
  }
  const back = (): void => {
    setWay('back')
    setOpen(open - 1)
  }
  const round = qs.length > 1
  const q = qs[open]
  const common = {
    q,
    onAnswer: (r: string) => answer(open, r),
    onSkip: () => answer(open, skippedAnswer(q)),
    // « Décide pour moi » (Theo, 2026-10-19: the person isn't the one working): this one goes to my own judgment.
    onDecide: () => answer(open, t('creation.question.decided')),
    onBack: open > 0 ? back : undefined,
  }
  const slide = cn('min-w-0', way === 'next' && 'question-in-next', way === 'back' && 'question-in-back')
  return (
    <>
      <Card waiting>
        <span className="flex min-w-0 items-center gap-3">
          <AskTile color="var(--state-attention)" icon={Help} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-row font-semibold text-[var(--strong-foreground)]">{t('questionCard.asks')}</span>
            <span className="truncate text-small text-[var(--shell-card-meta)]">
              {round ? t('questionCard.ofRound', { n: open + 1, count: qs.length }) : q.header?.trim() || t('questionCard.eyebrow')}
            </span>
          </span>
          {round && <RoundSteps at={open} count={qs.length} done={(k) => !!answers[k]} bare />}
          <Button variant="ghost" size="xs" className="text-[var(--shell-card-meta)]" onClick={() => setWindowed(true)}>
            <Maximize2 />
            {t('questionCard.open')}
          </Button>
        </span>
        <div key={`${ask.qid}:${open}`} className={slide}>
          <QuestionView {...common} frame="card" keys={!windowed} onMore={() => setWindowed(true)} />
        </div>
      </Card>
      {windowed && (
        <QuestionView
          key={`${ask.qid}:${open}:window`}
          {...common}
          frame="window"
          keys
          layout={(body, footer) => (
            <AskWindow
              open
              onClose={close}
              face={<AuthorAvatar author={{ kind: 'jarvis' }} size={40} />}
              title={t('questionCard.asks')}
              from={from || undefined}
              aside={round ? <RoundSteps at={open} count={qs.length} done={(k) => !!answers[k]} /> : undefined}
              closeLabel={t('questionCard.later')}
              footer={footer}
            >
              <div className={slide}>{body}</div>
            </AskWindow>
          )}
        />
      )}
    </>
  )
}

/** The card's frame in the stream: the feed cards' surface, its hairline breathing to a faint amber while it waits. */
function Card({ waiting, children }: { waiting: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <section
      data-question
      className={cn(
        'flex w-full max-w-[640px] min-w-0 flex-col gap-4 overflow-hidden rounded-card border border-[var(--shell-card-line)] bg-[var(--shell-card)] p-4',
        waiting && 'question-waiting',
      )}
    >
      {children}
    </section>
  )
}

/**
 * The question, why I ask, the rest behind « Lire le détail » (Theo, 2026-10-26: « avant il y avait l'explication réduite
 * et on pouvait la lire en cliquant pour développer »): never a wall of text. In the window, the question in large type.
 */
function Head({ q, size, muted = false }: { q: AskQuestion; size: 'window' | 'card' | 'answered'; muted?: boolean }): React.JSX.Element {
  const { question, context } = splitQuestion(q)
  const lead = q.lead?.trim() || splitContext(context).lead
  const rest = q.lead?.trim() ? context : splitContext(context).rest
  const [detail, setDetail] = useState(false)
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span
        className={cn(
          'font-semibold',
          size === 'window' ? 'text-[21px] leading-[28px] tracking-[-0.01em]' : 'text-[16px] leading-6',
          muted ? 'text-[var(--reading-foreground)]' : 'text-[var(--strong-foreground)]',
        )}
      >
        <Inline text={question} />
      </span>
      {lead && <Prose text={detail && rest ? `${lead}\n\n${rest}` : lead} className={cn('text-[var(--shell-card-meta)]', size === 'window' ? 'text-reading' : 'text-body')} />}
      {rest && (
        <button type="button" onClick={() => setDetail((d) => !d)} className="-ml-1 flex h-7 w-fit items-center gap-1 rounded-control px-1.5 text-small font-medium text-[var(--shell-card-meta)] transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
          <ChevronRight className={cn('size-3.5 transition-transform duration-120', detail && 'rotate-90')} />
          {detail ? t('questionDialog.lessDetail') : t('questionDialog.moreDetail')}
        </button>
      )}
    </div>
  )
}

/** Past this many choices the card shows the first ones and sends the rest to the window. */
const CARD_ROWS = 5

/**
 * One question open, in the window or in the card: its head, its choices stacked as rows (each its name, then its
 * reason under it, the recommended one marked; logos for technologies; a family's heading when the agent grouped them),
 * a field for your own words always at the bottom, « Passer » and « Répondre » at the foot. 1–9 pick, ↑↓ move, ↵
 * answers — the window's keys while it is open, else the card's (Esc passes there; in the window Esc closes it).
 */
function QuestionView({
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
      <button
        key={names[k]}
        type="button"
        role={multi ? 'checkbox' : 'radio'}
        aria-checked={on}
        onMouseEnter={() => setHi(k)}
        onClick={() => take(k)}
        onDoubleClick={multi ? undefined : () => onAnswer(names[k])}
        className={cn(
          'flex w-full min-w-0 items-start gap-3 rounded-control text-left transition-colors duration-120',
          inWindow ? 'px-3 py-3' : 'px-2.5 py-2',
          on ? 'bg-[var(--shell-row-on)]' : hi === k ? 'bg-shell-hover' : '',
        )}
      >
        <Mark multi={multi} on={on} />
        {stacks.length > 0 && (
          <span className="flex shrink-0 items-center -space-x-1">
            {stacks.slice(0, 3).map((st) => (
              <span key={st} className="grid size-7 place-items-center rounded-control border border-shell-hairline bg-shell-side">
                <StackLogo stack={st} size={16} />
              </span>
            ))}
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-row font-semibold text-[var(--strong-foreground)]">
            <Inline text={names[k]} />
            {o.recommended === true && <RecommendedPill />}
          </span>
          {why && (
            <span className="text-body text-[var(--shell-card-meta)]">
              <Inline text={why} />
            </span>
          )}
          {cost && (
            <span className="text-small text-[var(--shell-card-meta)]">
              <span className="font-medium text-[var(--state-attention-text)]">{t('questionDialog.cost')}</span> <Inline text={cost} />
            </span>
          )}
        </span>
        {k < 9 && <kbd className="bureau-touche mt-0.5 shrink-0">{k + 1}</kbd>}
      </button>
    )
  }

  const fieldClass =
    'w-full rounded-control border border-shell-hairline bg-shell-side px-3 py-2.5 text-reading text-[var(--strong-foreground)] outline-none transition-colors duration-120 placeholder:text-muted-foreground focus:border-[var(--shell-card-line-strong)]'
  const placeholder = q.input?.placeholder?.trim() || (q.input?.kind === 'link' ? t('questionCard.link') : t('questionCard.otherThing'))
  const body = (
    <div ref={box} tabIndex={-1} className="flex min-w-0 flex-col gap-4 outline-none">
      {/* The card's own head already says « Jarvis te demande »: the question comes straight under it. */}
      <Head q={q} size={inWindow ? 'window' : 'card'} />
      {count > 0 && (
        <div role={multi ? 'group' : 'radiogroup'} className={cn('flex flex-col', inWindow ? 'gap-1' : 'gap-0.5', !inWindow && '-mx-2.5')}>
          {families.map((g) => (
            <div key={g} className="flex flex-col gap-1">
              {grouped && <span className="px-3 pt-2 text-caption font-semibold tracking-wide text-muted-foreground uppercase">{g}</span>}
              {shown.filter(({ o }) => !grouped || (o.group || t('questionDialog.otherGroup')) === g).map(row)}
            </div>
          ))}
          {cut && onMore && (
            <button type="button" onClick={onMore} className="flex h-8 w-fit items-center gap-1.5 rounded-control px-2.5 text-small font-medium text-[var(--shell-card-meta)] transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
              {t('questionDialog.catalogue', { count: count - CARD_ROWS })}
              <ChevronRight className="size-3.5" />
            </button>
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
            <button type="button" onClick={() => setLinks((all) => [...all, ''])} className="flex h-7 w-fit items-center gap-1.5 text-small text-[var(--shell-card-meta)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
              <Plus className="size-3.5" />
              {t('questionCard.addLink')}
            </button>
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
      {inWindow && count > 0 && <span className="hidden text-small text-muted-foreground md:inline">{t('questionCard.keys', { count: Math.min(9, count) })}</span>}
      <Button variant="ghost" size={inWindow ? 'sm' : 'xs'} className="text-[var(--shell-card-meta)]" onClick={onSkip}>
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

/** A round to pick: for one answer a dot inside once taken; for several, a check in a filled round. */
function Mark({ multi = false, on }: { multi?: boolean; on: boolean }): React.JSX.Element {
  if (multi)
    return (
      <span
        aria-hidden
        className={cn(
          'mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border transition-colors duration-120',
          on ? 'border-transparent bg-[var(--strong-foreground)] text-[var(--shell-rail)]' : 'border-[var(--shell-card-line-strong)]',
        )}
      >
        {on && <Check className="size-3" />}
      </span>
    )
  return (
    <span
      aria-hidden
      className={cn('mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border transition-colors duration-120', on ? 'border-[var(--strong-foreground)]' : 'border-[var(--shell-card-line-strong)]')}
    >
      {on && <span className="size-2 rounded-full bg-[var(--strong-foreground)]" />}
    </span>
  )
}

/** A quiet text button: muted, brighter under the pointer. */
function Quiet({ onClick, children }: { onClick: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} className="flex h-7 items-center gap-1.5 rounded-control px-2 text-small text-[var(--shell-card-meta)] transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
      {children}
    </button>
  )
}


/**
 * A question asked earlier and what became of it (Theo, 2026-10-26: « très neutre, c'est bizarre »): a head that says
 * it — a green check, « 3 questions répondues » —, then each question's short name and your answer under it, read at a
 * glance; a click opens the questions whole, the answer marked. Words written instead of picking are shown as yours.
 * A question gone unanswered (the session closed under it) says so in words, never the connection's error.
 */
export function AnsweredQuestion({ item }: { item: Extract<ChatItem, { kind: 'question' }> }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const qs = (Array.isArray(item.call.input.questions) ? (item.call.input.questions as AskQuestion[]) : []).map((q) => withOptions({ ...q, options: Array.isArray(q.options) ? q.options : [] }))
  // A kept question (`ask` with `wait: false`): its result only says the card waits; the answer comes back later.
  const kept = keptCardOf(item.call.result) !== null
  const lost = /connection closed|aborted|interrupted/i.test(item.call.result)
  const { reply, wrote } = answerOf(kept ? (item.call.answer ?? '') : lost ? '' : item.call.result)
  const each = wrote ? [] : readReply(reply)
  const givenOf = (i: number): string => each[i] ?? (qs.length === 1 && !each.length ? reply : '')
  const title = !reply
    ? t(kept ? 'chatView.msnKeptWaiting' : 'chatView.msnUnanswered')
    : qs.length > 1
      ? t('questionCard.answeredMany', { count: qs.length })
      : t('questionCard.answered')
  return (
    <Card waiting={false}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="group/asked -mx-2 -my-1 flex min-w-0 items-center gap-2.5 rounded-control px-2 py-1 text-left transition-colors duration-120 hover:bg-shell-hover">
        <span className={cn('grid size-5 shrink-0 place-items-center rounded-full', reply ? 'bg-[color-mix(in_oklab,var(--state-success)_18%,transparent)] text-state-success-text' : 'bg-shell-hover text-muted-foreground')}>
          {reply ? <Check className="size-3.5" /> : <Minus className="size-3.5" />}
        </span>
        <span className={cn('min-w-0 flex-1 truncate text-body font-semibold', reply ? 'text-[var(--strong-foreground)]' : 'font-normal text-[var(--shell-card-meta)]')}>{title}</span>
        <span className="flex shrink-0 items-center gap-1 text-small text-muted-foreground transition-colors duration-120 group-hover/asked:text-[var(--shell-card-meta)]">
          {t(open ? 'questionCard.less' : 'questionCard.detail')}
          <ChevronRight className={cn('size-3 transition-transform duration-120', open && 'rotate-90')} />
        </span>
      </button>
      {/* At a glance: each question's short name, your answer under it. */}
      {!open && reply && (
        <ul className="flex min-w-0 flex-col gap-3">
          {wrote ? (
            <li className="flex min-w-0 flex-col gap-0.5">
              <span className="text-small text-[var(--shell-card-meta)]">{t('questionCard.wrote')}</span>
              <span className="text-reading text-[var(--reading-foreground)]">« {reply} »</span>
            </li>
          ) : (
            qs.map((q, i) => (
              <li key={i} className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-small text-[var(--shell-card-meta)]">{q.header?.trim() || splitQuestion(q).question}</span>
                <span className={cn('text-reading', givenOf(i) ? 'text-[var(--reading-foreground)]' : 'text-muted-foreground')}>
                  <Inline text={givenOf(i) ? replyInOneLine(givenOf(i)) : t('questionCard.none')} />
                </span>
              </li>
            ))
          )}
        </ul>
      )}
      {open &&
        qs.map((q, i) => {
          const given = wrote ? '' : givenOf(i)
          const names = q.options.map((o) => optionLabel(o.label))
          const picks = given.split(' · ')
          return (
            <div key={i} className="flex min-w-0 flex-col gap-2 border-t border-[var(--shell-card-line)] pt-3">
              <Head q={q} size="answered" muted />
              {q.options.length > 0 && (
                <div className="-mx-2 flex flex-col">
                  {q.options.map((o, k) => {
                    const on = picks.includes(names[k])
                    const why = o.why?.trim() || splitCost(o.description ?? '').why
                    return (
                      <span key={names[k]} className="flex min-w-0 items-start gap-2.5 px-2 py-[5px]">
                        <Mark multi={q.multiSelect === true} on={on} />
                        <span className={cn('min-w-0 flex-1 text-body leading-[18px]', on ? 'text-[var(--reading-foreground)]' : 'text-[var(--shell-card-meta)]')}>
                          <Inline text={names[k]} />
                          {why && (
                            <span className="ml-2 text-small text-muted-foreground">
                              <Inline text={why} />
                            </span>
                          )}
                        </span>
                      </span>
                    )
                  })}
                </div>
              )}
              {/* Words of your own, or none: said in one grey line. */}
              {given && !names.some((x) => picks.includes(x)) && (
                <span className="text-small text-[var(--shell-card-meta)]">{t('chatView.msnAnswered', { reply: replyInOneLine(given) })}</span>
              )}
            </div>
          )
        })}
    </Card>
  )
}
