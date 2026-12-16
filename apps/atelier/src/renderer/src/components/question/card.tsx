import { useEffect, useRef, useState } from 'react'
import { useActed } from '@/lib/acted'
import { dropHeld, useHeld } from '@/components/conversation/drafts'
import type { Ask } from '../../../../shared/entities'
import { formatReply } from '../../../../shared/reply'
import { t } from '../../../../shared/i18n'
import { skippedAnswer, withOptions, type AskQuestion } from './ask'
import { RoundSteps } from '@/components/question/window'
import { StateDot } from '@/components/ui/state-dot'
import { QuestionFrame } from '@/components/question/frame'
import { QuestionView } from '@/components/question/view'
import { Stage, SLIDE_MS, type Way } from '@/components/question/stage'
import { onReopenQuestion } from '@/components/question/reopen'
import { Button } from '@/components/ui/button'
import { X } from '@/components/ui/icons'

/**
 * A question I ask you (GLOSSARY.md; 'Jarvis's powers'): a card in the message where I ask, set apart from the
 * conversation around it — no window over the screen any more (Theo, 2026-11-06: « intempestif »). A light head (the
 * amber dot, the subject, a round's steps), the question, its rows; « see them all » unfolds the rest in place. A round
 * folds each answered question and goes out whole once every question has its answer.
 */
export default function QuestionCard({
  ask,
  folderId,
  onReply,
  answered: given,
  window: opens = true,
}: {
  ask: Ask
  folderId: string
  /** where the answer goes; Jarvis's drafts folder when not given */
  onReply?: (text: string) => void
  /** answers already given in the round (a sample's) */
  answered?: Record<number, string>
  /** a live question, brought into view when asked for from elsewhere (not a sample's) */
  window?: boolean
}): React.JSX.Element {
  const acted = useActed()
  // A live question holds what you started answering while you are elsewhere (drafts.ts), until it is answered or closed.
  const kept = (name: string): string => (onReply ? '' : `${ask.qid}:${name}`)
  const [gone, setGone] = useState(false)
  const send = onReply ?? ((text: string) => void window.atelier.replyAsk(folderId, ask.qid, text))
  // Answering is acting in the view: its preview tab is kept (shell/tabs.ts).
  const reply = (text: string): void => {
    acted()
    send(text)
    setGone(true)
  }
  const qs = ask.questions.map((q) => withOptions(q as AskQuestion))
  const [answers, setAnswers] = useHeld<Record<number, string>>(kept('answers'), given ?? {})
  const firstOpen = (all: Record<number, string>): number => qs.findIndex((_, k) => !all[k])
  const [open, setOpen] = useHeld(kept('open'), () => Math.max(0, firstOpen(answers)))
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
  // Every option shown, once « see them all » was clicked.
  const [all, setAll] = useHeld(kept('all'), false)
  // Dropped after what it held was last kept: the effects of the questions inside run before this one.
  useEffect(() => {
    if (gone) dropHeld(ask.qid)
  }, [gone, ask.qid])
  // Asked for from elsewhere (question/reopen.ts, the releases' « see the question »): the card comes into view.
  const here = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!opens) return
    return onReopenQuestion(() => here.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }, [opens])

  // The questions answered in the person's own words beside the choices: the session is told (shared/reply.ts).
  const [own, setOwn] = useHeld<number[]>(kept('own'), [])
  const answer = (i: number, r: string, words = false): void => {
    if (!r) return
    const all = { ...answers, [i]: r }
    const mine = words ? [...new Set([...own, i])].sort() : own.filter((k) => k !== i)
    setAnswers(all)
    setOwn(mine)
    const next = firstOpen(all)
    if (next >= 0) return go(next, next > i ? 'next' : 'back')
    reply(formatReply(ask.questions, all, mine))
  }
  const back = (): void => go(open - 1, 'back')
  const round = qs.length > 1
  const q = qs[open]
  const common = (k: number) => ({
    q: qs[k],
    onAnswer: (r: string, words?: boolean) => answer(k, r, words),
    onSkip: () => answer(k, skippedAnswer(qs[k])),
    // 'Decide for me' (Theo, 2026-10-19: the person isn't the one working): this one goes to my own judgment.
    onDecide: () => answer(k, t('creation.question.decided')),
    onBack: k > 0 ? back : undefined,
  })
  // The question open listening, the one leaving silent.
  const slot = (k: number): { key: string; node: React.ReactNode } => ({
    key: `${ask.qid}:${k}`,
    node: <QuestionView {...common(k)} frame="card" keys={k === open} all={all} onMore={() => setAll(true)} kept={kept(String(k))} />,
  })
  return (
    <div ref={here} className="scroll-mt-4">
      <QuestionFrame waiting>
        {/* A light head: an amber dot for what waits on you, the subject in the muted ink, the round's dots — the question
            itself leads the card (Theo, 2026-11-04: as Linear, colour only in the dot). */}
        <span className="-mb-2 flex min-w-0 items-center gap-2">
          <StateDot state="attention" size="md" />
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-muted">
            {q.header?.trim() || t('questionCard.eyebrow')}
            {round && <span className="pl-2 font-normal text-muted normal-case">{t('questionCard.ofRound', { n: open + 1, count: qs.length })}</span>}
          </span>
          {round && <RoundSteps at={open} count={qs.length} done={(k) => !!answers[k]} bare />}
          {/* Closed unanswered (Theo, 2026-11-12: « l'enlever sans poursuivre la conversation »): a live one only. */}
          {!onReply && (
            <Button variant="quiet" size="icon-xs" onClick={() => (void window.atelier.dismissAsk(folderId, ask.qid), setGone(true))} aria-label={t('questionCard.dismiss')} title={t('questionCard.dismiss')}>
              <X />
            </Button>
          )}
        </span>
        <Stage way={way} current={slot(open)} leaving={leaving === null ? null : slot(leaving)} />
      </QuestionFrame>
    </div>
  )
}
