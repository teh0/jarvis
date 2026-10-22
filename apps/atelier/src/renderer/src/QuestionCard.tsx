import { useState } from 'react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import { formatReply } from '../../shared/reply'
import { t } from '../../shared/i18n'
import { AskView, skippedAnswer } from './AskView'
import SceneAsk from './SceneAsk'
import RoundCard from './RoundCard'
import { cardClass } from '@/components/ui/card'

/**
 * The question that waits, in the conversation where you act (the chat): the round
 * one question at a time, laid out as everywhere (AskView); « Passer » takes the recommendation.
 * The round goes out whole, as for a ticket.
 */
export default function QuestionCard({
  ask,
  folderId,
  bare = false,
  ownElsewhere = false,
  voice,
  onSent,
}: {
  /** my own words before the question (« J'ai une question pour toi »), on its first line */
  voice?: string
  /** your own words go in the composer under it */
  ownElsewhere?: boolean
  ask: Ask
  folderId: string
  /** the round went out whole */
  onSent?: () => void
  /** in the discussion's scene: its own window, in the scene's language (SceneAsk) */
  bare?: boolean
}): React.JSX.Element {
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const q = ask.questions[i]

  const answer = (r: string): void => {
    if (!r) return
    const all = { ...answers, [i]: r }
    setAnswers(all)
    const next = ask.questions.findIndex((_, k) => !all[k])
    if (next >= 0) return setI(next)
    const text = formatReply(ask.questions, all)
    void window.atelier.replyAsk(folderId, ask.qid, text).then(onSent)
  }

  if (!q) return <></>
  const skip = (): void =>
    answer(skippedAnswer(q))
  // « Décide pour moi » (Theo, 2026-10-19: the person isn't the one working): this question goes to the AI's own judgment.
  const decide = (): void => answer(t('creation.question.decided'))
  // The scene's language, except for the choices that need a form's room: logos side by side, a catalogue.
  const options = q.options ?? []
  if (bare && !options.some((o) => (o.stacks ?? []).length > 0) && !(options.length > 6 && options.some((o) => o.group)))
    return <SceneAsk key={`${ask.qid}:${i}`} q={q} position={i + 1} total={ask.questions.length} onAnswer={answer} onSkip={skip} onDecide={decide} ownElsewhere={ownElsewhere} voice={voice} />
  // The usual round — choices in words —, in one frame: every question at once, one button (RoundCard).
  const plain = (rq: typeof q): boolean => !(rq.options ?? []).some((o) => (o.stacks ?? []).length > 0) && !((rq.options ?? []).length > 6 && (rq.options ?? []).some((o) => o.group)) && !rq.input
  if (!bare && ask.questions.every(plain))
    return (
      <RoundCard
        ask={ask}
        onAnswer={(text) => void window.atelier.replyAsk(folderId, ask.qid, text).then(onSent)}
        onDecide={() =>
          void window.atelier
            .replyAsk(folderId, ask.qid, formatReply(ask.questions, Object.fromEntries(ask.questions.map((_, k) => [k, t('creation.question.decided')]))))
            .then(onSent)
        }
      />
    )
  return (
    <div className={cn(!bare && cardClass, !bare && 'p-4')}>
      <AskView
        key={`${ask.qid}:${i}`}
        q={q}
        position={i + 1}
        total={ask.questions.length}
        onAnswer={answer}
        secondary={{ label: t('creation.question.skip'), run: skip }}
        onDecide={decide}
      />
    </div>
  )
}
