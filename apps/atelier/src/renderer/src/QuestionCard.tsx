import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { ChatItem } from '../../shared/chat'
import { answerOf, formatReply, readReply, replyInOneLine } from '../../shared/reply'
import { keptCardOf } from '../../shared/keptAsk'
import { t } from '../../shared/i18n'
import { AskView, Inline, RecommendedPill, optionLabel, skippedAnswer, splitContext, splitCost, splitQuestion, withOptions, type AskQuestion } from './AskView'
import { Prose } from '@/components/design/prose'
import { Shortcut } from '@/components/design/misc'
import { Button } from '@/components/ui/button'
import { ArrowLeft, Check, ChevronRight, Minus, Plus } from '@/components/design/icons'

/**
 * The card a question is asked in (langage.md, « Les pièces de la conversation »; Theo, 2026-10-25: « le bloc "Jarvis
 * te demande" n'est pas du tout UX, ça permet d'afficher peu de choses »): in the stream, where I asked, on the panel
 * surface, its 1 px rule breathing to a faint amber while it waits (`question-waiting`). Its head: a mono amber eyebrow
 * (« Question », « Question 1/2 » in a round), the question in the strong ink, then why I ask as grey prose, as long as
 * it needs. Its choices as rows: a dot (a box when several answers go), the words, the reason in grey, « recommandé »
 * after the one I'd take. ↑↓ move, ↩ takes the lit row, 1–9 pick straight, Esc passes, Space ticks; your own words go in
 * the composer under the stream (« Autre… » puts the cursor there). A round folds each answered question to one line
 * and goes out whole once every question has its answer. A richer question (stacks, a catalogue, a field) keeps its
 * screen (AskView) under the same head.
 */
export default function QuestionCard({
  ask,
  folderId,
  onReply,
  answered: given,
}: {
  ask: Ask
  folderId: string
  /** where the answer goes; Jarvis's drafts folder when not given */
  onReply?: (text: string) => void
  /** answers already given in the round (the System page's sample) */
  answered?: Record<number, string>
}): React.JSX.Element {
  const reply = onReply ?? ((text: string) => void window.atelier.replyAsk(folderId, ask.qid, text))
  const qs = ask.questions.map((q) => withOptions(q as AskQuestion))
  const [answers, setAnswers] = useState<Record<number, string>>(given ?? {})
  const firstOpen = (all: Record<number, string>): number => qs.findIndex((_, k) => !all[k])
  const [open, setOpen] = useState(() => Math.max(0, firstOpen(answers)))
  // Which way the round went last: the next question slides in from the right, the one before from the left.
  const [way, setWay] = useState<'next' | 'back' | null>(null)

  const answer = (i: number, r: string): void => {
    if (!r) return
    const all = { ...answers, [i]: r }
    setAnswers(all)
    const next = firstOpen(all)
    if (next >= 0) {
      setWay(next > i ? 'next' : 'back')
      return setOpen(next)
    }
    reply(formatReply(ask.questions, all))
  }
  const round = qs.length > 1
  return (
    <Card waiting>
      {/* A round says where it stands once, at its top: « Question 3 sur 3 » and a cell per question (Theo, 2026-10-26). */}
      {round && (
        <span className="flex items-center gap-3">
          {/* Back to the one before (Theo, 2026-10-26: « donne la possibilité de revenir en arrière »): its answer is
              asked again, the round goes out once each has one. */}
          {open > 0 && (
            <button type="button" onClick={() => (setWay('back'), setOpen(open - 1))} className="flex h-6 items-center gap-1 text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
              <ArrowLeft className="size-3.5" />
              {t('questionCard.previous')}
            </button>
          )}
          <span className="font-display text-small tracking-tight text-[var(--state-attention-text)]">{t('questionCard.ofRound', { n: open + 1, count: qs.length })}</span>
          <span className="flex gap-1" aria-hidden>
            {qs.map((_, k) => (
              <i key={k} className={cn('block size-1.5 rounded-full transition-colors duration-300', answers[k] ? 'bg-[var(--state-success)]' : k === open ? 'bg-[var(--state-attention)]' : 'bg-[var(--bureau-jauge-vide)]')} />
            ))}
          </span>
        </span>
      )}
      {qs.map((q, i) =>
        i === open ? (
          // A slide between two questions (Theo, 2026-10-26: « montrer qu'on change de question ») — none for the first.
          <div key={`${ask.qid}:${i}`} className={cn('min-w-0', way === 'next' && 'question-in-next', way === 'back' && 'question-in-back')}>
          <Open
            q={q}
            n={0}
            inRound={round}
            count={qs.length}
            onAnswer={(r) => answer(i, r)}
            onSkip={() => answer(i, skippedAnswer(q))}
            // « Décide pour moi » (Theo, 2026-10-19: the person isn't the one working): this one goes to my own judgment.
            onDecide={() => answer(i, t('creation.question.decided'))}
          />
          </div>
        ) : // Neither the ones answered nor the ones to come are shown (Theo, 2026-10-26: « ça alourdit pour rien »): the
        // head's cells say where the round stands, « Précédente » goes back.
        null,
      )}
    </Card>
  )
}

/** The frame: the panel surface, a 1 px rule that breathes to a faint amber while the question waits. */
function Card({ waiting, children }: { waiting: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <section
      data-question
      className={cn(
        'flex min-w-0 flex-col gap-4 overflow-hidden rounded-card border border-[var(--bureau-filet)] bg-[var(--bureau-panneau)] px-6 py-5',
        waiting && 'question-waiting',
      )}
    >
      {children}
    </section>
  )
}

/**
 * The eyebrow, the question, why I ask: the head of a question, open or answered. Why I ask shows its first paragraph;
 * the rest waits behind « Lire le détail » (Theo, 2026-10-26: « avant il y avait l'explication réduite et on pouvait la
 * lire en cliquant pour développer » — the whole of it at once was indigestible).
 */
function Head({ q, n, count, waiting, eyebrow = true }: { q: AskQuestion; n: number; count: number; waiting: boolean; /** « Question » above: not in a round, whose head says it */ eyebrow?: boolean }): React.JSX.Element {
  const { question, context } = splitQuestion(q)
  const lead = q.lead?.trim() || splitContext(context).lead
  const rest = q.lead?.trim() ? context : splitContext(context).rest
  const [detail, setDetail] = useState(false)
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {eyebrow && (
        <span className={cn('font-display text-small tracking-tight', waiting ? 'text-[var(--state-attention-text)]' : 'text-[var(--bureau-ink-faint)]')}>
          {n > 0 ? t('questionCard.numbered', { n, count }) : t('questionCard.eyebrow')}
        </span>
      )}
      <span className={cn('text-[17px] leading-6 font-semibold', waiting ? 'text-[var(--strong-foreground)]' : 'text-[var(--reading-foreground)]')}>
        <Inline text={question} />
      </span>
      {lead && <Prose text={detail && rest ? `${lead}\n\n${rest}` : lead} className="text-body text-[var(--bureau-ink-muted)]" />}
      {rest && (
        <button type="button" onClick={() => setDetail((d) => !d)} className="flex h-6 w-fit items-center gap-1 text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
          <ChevronRight className={cn('size-3 transition-transform duration-120', detail && 'rotate-90')} />
          {detail ? t('questionDialog.lessDetail') : t('questionDialog.moreDetail')}
        </button>
      )}
    </div>
  )
}

/** A richer question keeps its screen: technologies with their logos, a catalogue, a field to fill. */
// A text field is the composer under the stream, as for any question: its proposals stay rows (Theo, 2026-10-26:
// « chaque propal était en stack plutôt qu'alignée »). Only a link keeps its field, the named links it knows.
const rich = (q: AskQuestion): boolean => q.options.some((o) => (o.stacks ?? []).length > 0) || (q.options.length > 6 && q.options.some((o) => o.group))

/** The question open now: its head, its rows, its keys. */
function Open({
  q,
  n,
  inRound = false,
  count,
  onAnswer,
  onSkip,
  onDecide,
}: {
  q: AskQuestion
  /** its number in a round, 0 alone */
  n: number
  /** in a round: the card's head says where it stands, the question has no eyebrow of its own */
  inRound?: boolean
  count: number
  onAnswer: (r: string) => void
  onSkip: () => void
  onDecide: () => void
}): React.JSX.Element {
  const multi = q.multiSelect === true
  const names = q.options.map((o) => optionLabel(o.label))
  const recommended = q.options.findIndex((o) => o.recommended === true)
  // The lit row: the recommended one first, else the first; past the last row, « Autre… ».
  const [hi, setHi] = useState(Math.max(0, recommended))
  const [picked, setPicked] = useState<string[]>(() => names.filter((_, k) => q.options[k].recommended === true))
  // One answer: a click picks it, « Répondre » sends it (Theo, 2026-10-26: « il a fallu que j'appuie sur la card plutôt
  // que sur le bouton valider »), the recommended one picked from the start; a double-click sends it at once.
  const [chosen, setChosen] = useState(recommended)
  const toggle = (name: string): void => setPicked((l) => (l.includes(name) ? l.filter((x) => x !== name) : [...l, name]))
  const box = useRef<HTMLDivElement>(null)
  const other = q.options.length
  // An answer only you have (`input: text`, Theo, 2026-10-26: « je ne comprends pas ce que je dois faire »): a real field
  // in the card, its « Répondre » beside « Passer » — never a grey line that sends the cursor elsewhere.
  // « Autre… » opens the same field in the card (Theo, 2026-10-26: « bizarre de l'écrire dans le textarea du chat global »,
  // « ça a skip les prochaines questions »): the composer answers the whole round, this one answers this question only.
  const [writing, setWriting] = useState(false)
  const field = q.input?.kind === 'text' || writing
  const linkField = q.input?.kind === 'link'
  const [links, setLinks] = useState<string[]>([''])
  const linkAnswer = links.map((l) => l.trim()).filter(Boolean).join('\n')
  const [own, setOwn] = useState('')
  const area = useRef<HTMLTextAreaElement>(null)
  const sendOwn = (): void => {
    const said = linkField ? linkAnswer : own.trim()
    if (said) onAnswer(said)
  }
  // « Autre… » goes to where your words are typed: the card's own field, opened when the question has none.
  const toField = (): void => {
    if (!q.input) setWriting(true)
    box.current?.querySelector<HTMLElement>('textarea, input')?.focus()
  }
  useEffect(() => {
    if (writing) area.current?.focus()
  }, [writing])
  const send = (): void => {
    if (picked.length) onAnswer(picked.join(' · '))
  }
  const take = (k: number): void => {
    if (k === other) return toField()
    setWriting(false)
    setHi(k)
    if (multi) toggle(names[k])
    else setChosen(k)
  }
  const sendChoice = (): void => {
    if (multi) return send()
    if (chosen >= 0) onAnswer(names[chosen])
  }
  // The arrows move the lit row, and with one answer the pick follows them.
  const step = (d: number): void => {
    const next = (hi + d + other + 1) % (other + 1)
    setHi(next)
    if (!multi && next < other) setChosen(next)
  }
  // The keys work at once — caught on the window before the composer hears them (its Esc never stops a turn under a
  // question) — unless one is typing: a field with words in it keeps every key, an empty one keeps the digits and Space.
  useEffect(() => {
    if (rich(q)) return
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement | null
      const inField = !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')
      const typing = inField && (el as HTMLInputElement).value.trim() !== ''
      if (typing || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
      const digit = Number(e.key)
      let handled = true
      if (e.key === 'Escape' && writing) setWriting(false)
      else if (e.key === 'Escape') onSkip()
      else if (e.key === 'ArrowDown') step(1)
      else if (e.key === 'ArrowUp') step(-1)
      else if (e.key === 'Enter' && !e.shiftKey) {
        if (hi === other) toField()
        else sendChoice()
      } else if (!inField && e.key === ' ' && multi && hi < other) toggle(names[hi])
      else if (!inField && digit >= 1 && digit <= Math.min(9, other)) take(digit - 1)
      else handled = false
      if (!handled) return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
  // The card takes the focus when it shows — unless one is already writing somewhere.
  useEffect(() => {
    const el = document.activeElement
    if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') && (el as HTMLInputElement).value.trim() !== '') return
    if ((field || linkField) && q.options.length === 0) box.current?.querySelector<HTMLElement>('textarea, input')?.focus()
    else box.current?.focus()
  }, [q.question])

  return (
    <div ref={box} tabIndex={-1} className="flex min-w-0 flex-col gap-3 outline-none">
      <Head q={q} n={n} count={count} waiting eyebrow={!inRound} />
      {rich(q) ? (
        <AskView q={q} position={n || 1} total={count} onAnswer={onAnswer} secondary={{ label: t('questionCard.skip'), shortcut: 'Esc', run: onSkip }} onDecide={onDecide} bare />
      ) : (
        <>
          <div role={multi ? 'group' : 'radiogroup'} className="flex flex-col gap-2">
            {q.options.map((o, k) => {
              const parsed = splitCost(o.description ?? '')
              const why = o.why?.trim() || parsed.why
              const cost = o.cost?.trim() || parsed.cost
              return (
                <Row
                  key={names[k]}
                  role={multi ? 'checkbox' : 'radio'}
                  on={multi ? picked.includes(names[k]) : chosen === k}
                  lit={hi === k}
                  n={k + 1}
                  onEnter={() => setHi(k)}
                  onClick={() => take(k)}
                  onDoubleClick={multi ? undefined : () => onAnswer(names[k])}
                >
                  <Mark kind={multi ? 'box' : 'dot'} on={multi ? picked.includes(names[k]) : chosen === k} />
                  {/* Its words, then why and what it costs under them (Theo, 2026-10-26: « en stack plutôt qu'aligné »),
                      as the question of 2026-10-22 drew them: « recommandé » a green pill, « Coût : » in amber. */}
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2 text-body font-medium text-[var(--strong-foreground)]">
                      <Inline text={names[k]} />
                      {o.recommended === true && <RecommendedPill />}
                    </span>
                    {why && (
                      <span className="text-body text-[var(--bureau-ink-muted)]">
                        <Inline text={why} />
                      </span>
                    )}
                    {cost && (
                      <span className="text-small text-[var(--bureau-ink-muted)]">
                        <span className="text-[var(--state-attention-text)]">{t('questionDialog.cost')}</span> <Inline text={cost} />
                      </span>
                    )}
                  </span>
                </Row>
              )
            })}
            {linkField ? (
              // A link (a mockup, a doc): boxed fields as the text's, one per link, « Ajouter un lien » for another.
              <div className={cn('flex flex-col gap-2', q.options.length > 0 && 'mt-1')}>
                {links.map((l, k) => (
                  <input
                    key={k}
                    autoFocus={k === links.length - 1 && k > 0}
                    value={l}
                    onChange={(e) => setLinks((all) => all.map((x, i) => (i === k ? e.target.value : x)))}
                    onFocus={() => setHi(other)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                        e.preventDefault()
                        sendOwn()
                      }
                    }}
                    placeholder={q.input?.placeholder?.trim() || t('questionCard.link')}
                    className="h-10 w-full rounded-control border border-[var(--bureau-filet)] bg-[var(--bureau-creux)] px-3 font-mono text-body text-[var(--strong-foreground)] outline-none placeholder:font-sans placeholder:text-[var(--bureau-ink-faint)] focus:border-[var(--bureau-filet-focus)]"
                  />
                ))}
                {links[links.length - 1].trim() && (
                  <button type="button" onClick={() => setLinks((all) => [...all, ''])} className="flex h-7 w-fit items-center gap-1.5 text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
                    <Plus className="size-3.5" />
                    {t('questionCard.addLink')}
                  </button>
                )}
              </div>
            ) : field ? (
              // Its field, in the card: ↩ answers, ⇧↩ a new line.
              <textarea
                ref={area}
                value={own}
                onChange={(e) => setOwn(e.target.value)}
                onFocus={() => setHi(other)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    sendOwn()
                  }
                }}
                rows={3}
                placeholder={q.input?.placeholder?.trim() || t('questionCard.yourWords')}
                className={cn('w-full resize-none rounded-control border bg-[var(--bureau-creux)] px-3 py-2.5 text-reading text-[var(--strong-foreground)] outline-none placeholder:text-[var(--bureau-ink-faint)]', q.options.length > 0 && 'mt-1', 'border-[var(--bureau-filet)] focus:border-[var(--bureau-filet-focus)]')}
              />
            ) : (
              // Your own words: this row opens the card's field, for this question alone.
              <Row role="button" lit={hi === other} onEnter={() => setHi(other)} onClick={toField}>
                <span className="size-3.5 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 text-body leading-[18px] text-[var(--bureau-ink-muted)]">{t('questionCard.other')}</span>
                {/* Always there, shown when lit: appearing, it made the row taller and the card jump under the pointer. */}
                <Shortcut keys="↵" className={cn('text-[var(--bureau-ink-muted)] transition-opacity duration-120', hi === other ? 'opacity-100' : 'opacity-0')} />
              </Row>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Quiet onClick={onDecide}>{t('creation.question.decide')}</Quiet>
            <span className="flex-1" />
            <Quiet onClick={onSkip}>
              {t('questionCard.skip')}
              <Shortcut keys="Esc" />
            </Quiet>
            {!field && !linkField && (
              <Button size="xs" disabled={multi ? picked.length === 0 : chosen < 0} onClick={sendChoice}>
                {t('questionCard.send')}
                <Shortcut keys="↵" />
              </Button>
            )}
            {(field || linkField) && (!multi || writing) && (
              <Button size="xs" disabled={linkField ? !linkAnswer : !own.trim()} onClick={sendOwn}>
                {t('questionCard.send')}
                <Shortcut keys="↵" />
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

/**
 * A choice in its own frame, the frames stacked (the question of 2026-10-22): a 1 px rule, the lit one lifted with the
 * strong rule; its digit at the right. « Autre… » is a quiet line under them, without a frame.
 */
function Row({
  role,
  on,
  lit,
  n,
  onEnter,
  onClick,
  onDoubleClick,
  children,
}: {
  role: 'radio' | 'checkbox' | 'button'
  on?: boolean
  lit: boolean
  n?: number
  onEnter: () => void
  onClick: () => void
  onDoubleClick?: () => void
  children: React.ReactNode
}): React.JSX.Element {
  const framed = role !== 'button'
  return (
    <button
      type="button"
      role={role}
      aria-checked={role === 'button' ? undefined : on}
      data-on={lit || undefined}
      onMouseEnter={onEnter}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className={cn(
        'flex w-full min-w-0 items-start gap-3 text-left transition-colors duration-120',
        // Picked: the focus rule on the lifted surface; under the pointer or the arrows: the strong rule.
        framed
          ? cn('rounded-control border px-4 py-3', on ? 'border-[var(--bureau-filet-focus)] bg-[var(--bureau-bubble)]' : lit ? 'border-[var(--bureau-filet-fort)]' : 'border-[var(--bureau-filet)]')
          : cn('px-4 py-1.5', lit ? 'text-[var(--strong-foreground)]' : ''),
      )}
    >
      {children}
      {n !== undefined ? <span className="shrink-0 pt-0.5 font-mono text-caption text-[var(--bureau-ink-faint)] tabular-nums">{n}</span> : <span className="w-3 shrink-0" aria-hidden />}
    </button>
  )
}

/** A round to pick, for one answer or several: hollow, a dot inside once taken (round since 2026-10-27). */
function Mark({ on }: { kind?: 'dot' | 'box'; on: boolean }): React.JSX.Element {
  return (
    <span
      aria-hidden
      className={cn('mt-[3px] grid size-3.5 shrink-0 place-items-center rounded-full border transition-colors duration-120', on ? 'border-[var(--strong-foreground)]' : 'border-[var(--bureau-ink-faint)]')}
    >
      {on && <span className="size-1.5 rounded-full bg-[var(--strong-foreground)]" />}
    </span>
  )
}

/** A quiet text button: grey, brighter under the pointer. */
function Quiet({ onClick, children }: { onClick: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} className="flex h-6 items-center gap-1.5 px-1 text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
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
      <button type="button" onClick={() => setOpen((o) => !o)} className="group/asked -mx-2 -my-1 flex min-w-0 items-center gap-2.5 rounded-[var(--bureau-r-item)] px-2 py-1 text-left transition-colors duration-120 hover:bg-[var(--bureau-survol)]">
        <span className={cn('grid size-5 shrink-0 place-items-center rounded-full', reply ? 'bg-[color-mix(in_oklab,var(--state-success)_18%,transparent)] text-state-success-text' : 'bg-[var(--bureau-survol)] text-[var(--bureau-ink-faint)]')}>
          {reply ? <Check className="size-3.5" /> : <Minus className="size-3.5" />}
        </span>
        <span className={cn('min-w-0 flex-1 truncate text-body font-semibold', reply ? 'text-[var(--strong-foreground)]' : 'font-normal text-[var(--bureau-ink-muted)]')}>{title}</span>
        <span className="flex shrink-0 items-center gap-1 text-small text-[var(--bureau-ink-faint)] transition-colors duration-120 group-hover/asked:text-[var(--bureau-ink-muted)]">
          {t(open ? 'questionCard.less' : 'questionCard.detail')}
          <ChevronRight className={cn('size-3 transition-transform duration-120', open && 'rotate-90')} />
        </span>
      </button>
      {/* At a glance: each question's short name, your answer under it. */}
      {!open && reply && (
        <ul className="flex min-w-0 flex-col gap-3">
          {wrote ? (
            <li className="flex min-w-0 flex-col gap-0.5">
              <span className="text-small text-[var(--bureau-ink-muted)]">{t('questionCard.wrote')}</span>
              <span className="text-reading text-[var(--reading-foreground)]">« {reply} »</span>
            </li>
          ) : (
            qs.map((q, i) => (
              <li key={i} className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-small text-[var(--bureau-ink-muted)]">{q.header?.trim() || splitQuestion(q).question}</span>
                <span className={cn('text-reading', givenOf(i) ? 'text-[var(--reading-foreground)]' : 'text-[var(--bureau-ink-faint)]')}>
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
            <div key={i} className="flex min-w-0 flex-col gap-2 border-t border-[var(--bureau-filet)] pt-3">
              <Head q={q} n={qs.length > 1 ? i + 1 : 0} count={qs.length} waiting={false} />
              {q.options.length > 0 && (
                <div className="-mx-2 flex flex-col">
                  {q.options.map((o, k) => {
                    const on = picks.includes(names[k])
                    const why = o.why?.trim() || splitCost(o.description ?? '').why
                    return (
                      <span key={names[k]} className="flex min-w-0 items-start gap-2.5 px-2 py-[5px]">
                        <Mark kind={q.multiSelect ? 'box' : 'dot'} on={on} />
                        <span className={cn('min-w-0 flex-1 text-body leading-[18px]', on ? 'text-[var(--reading-foreground)]' : 'text-[var(--bureau-ink-muted)]')}>
                          <Inline text={names[k]} />
                          {why && (
                            <span className="ml-2 text-small text-[var(--bureau-ink-faint)]">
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
                <span className="text-small text-[var(--bureau-ink-muted)]">{t('chatView.msnAnswered', { reply: replyInOneLine(given) })}</span>
              )}
            </div>
          )
        })}
    </Card>
  )
}
