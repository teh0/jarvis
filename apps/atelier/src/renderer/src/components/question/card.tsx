import { useState } from 'react'
import { cn } from 'cn'
import type { Ask } from '../../../../shared/entities'
import { formatReply } from '../../../../shared/reply'
import { t } from '../../../../shared/i18n'
import { skippedAnswer, withOptions, type AskQuestion } from './ask'
import { AskTile, AskWindow, RoundSteps } from '@/components/question/window'
import { AuthorAvatar } from '@/components/conversation/members'
import { Button } from '@/components/ui/button'
import { Help, Maximize2 } from '@/components/ui/icons'
import { QuestionFrame } from '@/components/question/frame'
import { QuestionView } from '@/components/question/view'
import './card.css'

/** The questions whose window was closed (« plus tard »): it doesn't open again by itself when the card remounts. */
const later = new Set<string>()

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
      <QuestionFrame waiting>
        <span className="flex min-w-0 items-center gap-3">
          <AskTile color="var(--warning)" icon={Help} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-body font-semibold text-default">{t('questionCard.asks')}</span>
            <span className="truncate text-small text-subtle">
              {round ? t('questionCard.ofRound', { n: open + 1, count: qs.length }) : q.header?.trim() || t('questionCard.eyebrow')}
            </span>
          </span>
          {round && <RoundSteps at={open} count={qs.length} done={(k) => !!answers[k]} bare />}
          <Button variant="ghost" size="xs" className="text-subtle" onClick={() => setWindowed(true)}>
            <Maximize2 />
            {t('questionCard.open')}
          </Button>
        </span>
        <div key={`${ask.qid}:${open}`} className={slide}>
          <QuestionView {...common} frame="card" keys={!windowed} onMore={() => setWindowed(true)} />
        </div>
      </QuestionFrame>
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
