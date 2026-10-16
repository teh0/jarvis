import { useState } from 'react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import { t } from '../../shared/i18n'
import { AskView, optionLabel } from './AskView'

/**
 * The question that waits, in the conversation where you act (the chat): the round
 * one question at a time, laid out as everywhere (AskView); « Passer » takes the recommendation.
 * The round goes out whole, as for a ticket.
 */
export default function QuestionCard({
  ask,
  folderId,
  bare = false,
}: {
  ask: Ask
  folderId: string
  /** without its card: it lives in a window of its own (the discussion's scene) */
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
    const text = ask.questions.map((x, k) => `${x.header || `Q${k + 1}`} — ${x.question}\nRéponse : ${all[k]}`).join('\n\n')
    void window.atelier.replyAsk(folderId, ask.qid, text)
  }

  if (!q) return <></>
  return (
    <div className={cn(!bare && 'rounded-xl border bg-card p-4 shadow-sm')}>
      <AskView
        key={`${ask.qid}:${i}`}
        q={q}
        position={i + 1}
        total={ask.questions.length}
        onAnswer={answer}
        secondary={{
          label: t('creation.question.skip'),
          run: () =>
            answer(t('creation.question.skipped', { answer: optionLabel((q.options.find((o) => o.recommended) ?? q.options[0])?.label ?? '') })),
        }}
      />
    </div>
  )
}
