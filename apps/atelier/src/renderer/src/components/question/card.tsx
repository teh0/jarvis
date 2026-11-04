import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Ask } from '../../../../shared/entities'
import { formatReply } from '../../../../shared/reply'
import { t } from '../../../../shared/i18n'
import { skippedAnswer, withOptions, type AskQuestion } from './ask'
import { AskWindow, RoundSteps } from '@/components/question/window'
import { Button } from '@/components/ui/button'
import { Maximize2 } from '@/components/ui/icons'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { StateDot } from '@/components/ui/state-dot'
import { QuestionFrame } from '@/components/question/frame'
import { QuestionView } from '@/components/question/view'
import { Stage, SLIDE_MS, type Way } from '@/components/question/stage'
import { onReopenQuestion } from '@/components/question/reopen'

/** The questions whose window was closed ('later'): it doesn't open again by itself when the card remounts. */
const later = new Set<string>()

/**
 * A question I ask you (GLOSSARY.md; 'Jarvis's powers'): a real window opens over the shell, and the message where I
 * ask carries the same question as a card in the stream — answered from either, the same way (`answer`). The window: me
 * my face, 'Jarvis asks you', where it comes from, a round's steps, the × that leaves it for later (the question stays,
 * its card in the stream). The card: a tinted tile, the same rows, compact, 'Open' to bring the window back. A round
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
  /** answers already given in the round (a sample's) */
  answered?: Record<number, string>
  /** where it comes from: the project and the channel */
  from?: string
  /** the window opens by itself when the question arrives (not on a sample) */
  window?: boolean
}): React.JSX.Element {
  const reply = onReply ?? ((text: string) => void window.atelier.replyAsk(folderId, ask.qid, text))
  const qs = ask.questions.map((q) => withOptions(q as AskQuestion))
  const [answers, setAnswers] = useState<Record<number, string>>(given ?? {})
  const firstOpen = (all: Record<number, string>): number => qs.findIndex((_, k) => !all[k])
  const [open, setOpen] = useState(() => Math.max(0, firstOpen(answers)))
  // Which way the round went last: the next question slides in from the right, the one before from the left.
  const [way, setWay] = useState<Way>(null)
  // The question going away, while it slides out (Stage).
  const [leaving, setLeaving] = useState<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const go = (to: number, w: Way): void => {
    setWay(w)
    setLeaving(open)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setLeaving(null), SLIDE_MS + 20)
    setOpen(to)
  }
  // The window's foot stays put: each question's buttons go into it.
  const [foot, setFoot] = useState<HTMLElement | null>(null)
  const [windowed, setWindowed] = useState(opens && !later.has(ask.qid))
  const close = (): void => {
    later.add(ask.qid)
    setWindowed(false)
  }
  // Asked for again from elsewhere (question/reopen.ts): the window comes back. Not a sample's card.
  useEffect(() => {
    if (!opens) return
    return onReopenQuestion(() => {
      later.delete(ask.qid)
      setWindowed(true)
    })
  }, [opens, ask.qid])

  const answer = (i: number, r: string): void => {
    if (!r) return
    const all = { ...answers, [i]: r }
    setAnswers(all)
    const next = firstOpen(all)
    if (next >= 0) return go(next, next > i ? 'next' : 'back')
    setWindowed(false)
    reply(formatReply(ask.questions, all))
  }
  const back = (): void => go(open - 1, 'back')
  const round = qs.length > 1
  const q = qs[open]
  const common = (k: number) => ({
    q: qs[k],
    onAnswer: (r: string) => answer(k, r),
    onSkip: () => answer(k, skippedAnswer(qs[k])),
    // 'Decide for me' (Theo, 2026-10-19: the person isn't the one working): this one goes to my own judgment.
    onDecide: () => answer(k, t('creation.question.decided')),
    onBack: k > 0 ? back : undefined,
  })
  // A question in the card or the window, the one open listening, the one leaving silent.
  const slot = (k: number, where: 'card' | 'window'): { key: string; node: React.ReactNode } => {
    const now = k === open
    const node =
      where === 'card' ? (
        <QuestionView {...common(k)} frame="card" keys={now && !windowed} onMore={() => setWindowed(true)} />
      ) : (
        <QuestionView {...common(k)} frame="window" keys={now} layout={(body, footer) => <>{body}{now && foot && createPortal(footer, foot)}</>} />
      )
    return { key: `${ask.qid}:${k}`, node }
  }
  return (
    <>
      <QuestionFrame waiting>
        {/* A light head: an amber dot for what waits on you, the subject in the muted ink, the round's dots, the window
            behind an icon — the question itself leads the card (Theo, 2026-11-04: as Linear, colour only in the dot). */}
        <span className="-mb-2 flex min-w-0 items-center gap-2">
          <StateDot state="attention" size="md" />
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-muted">
            {q.header?.trim() || t('questionCard.eyebrow')}
            {round && <span className="pl-2 font-normal text-muted normal-case">{t('questionCard.ofRound', { n: open + 1, count: qs.length })}</span>}
          </span>
          {round && <RoundSteps at={open} count={qs.length} done={(k) => !!answers[k]} bare />}
          <Button variant="quiet" size="icon-xs" className="text-subtle" onClick={() => setWindowed(true)} title={t('questionCard.open')} aria-label={t('questionCard.open')}>
            <Maximize2 />
          </Button>
        </span>
        <Stage way={way} current={slot(open, 'card')} leaving={leaving === null ? null : slot(leaving, 'card')} />
      </QuestionFrame>
      {windowed && (
        <AskWindow
          open
          onClose={close}
          face={<JarvisMark size={28} />}
          title={t('questionCard.asks')}
          from={from || undefined}
          aside={round ? <RoundSteps at={open} count={qs.length} done={(k) => !!answers[k]} /> : undefined}
          closeLabel={t('questionCard.later')}
          footer={<span ref={setFoot} className="contents" />}
        >
          <Stage way={way} current={slot(open, 'window')} leaving={leaving === null ? null : slot(leaving, 'window')} />
        </AskWindow>
      )}
    </>
  )
}
