import { useState } from 'react'
import type { Ask } from '../../shared/entities'
import { formatReply } from '../../shared/reply'
import { t } from '../../shared/i18n'
import { AskView, skippedAnswer, splitContext, splitQuestion, type AskQuestion } from './AskView'
import RoundCard, { QuestionBar } from './RoundCard'

/**
 * The question that waits, in the conversation where you act (the chat): the amber bar (RoundCard) for the usual
 * round — choices in words —, and for a question that needs more (technologies with their logos, a catalogue, a
 * field) the same bar around AskView, one question at a time. The round goes out whole, as for a ticket.
 */
export default function QuestionCard({
  ask,
  folderId,
  onReply,
}: {
  ask: Ask
  folderId: string
  /** where the answer goes; Jarvis's drafts folder when not given */
  onReply?: (text: string) => void
}): React.JSX.Element {
  const reply = onReply ?? ((text: string) => void window.atelier.replyAsk(folderId, ask.qid, text))
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const q = ask.questions[i]

  const answer = (r: string): void => {
    if (!r) return
    const all = { ...answers, [i]: r }
    setAnswers(all)
    const next = ask.questions.findIndex((_, k) => !all[k])
    if (next >= 0) return setI(next)
    reply(formatReply(ask.questions, all))
  }

  if (!q) return <></>
  const skip = (): void => answer(skippedAnswer(q))
  // « Décide pour moi » (Theo, 2026-10-19: the person isn't the one working): this question goes to the AI's own judgment.
  const decide = (): void => answer(t('creation.question.decided'))
  // The usual round — choices in words —, in one bar: every question at once, one answer (RoundCard).
  const plain = (rq: typeof q): boolean => !(rq.options ?? []).some((o) => (o.stacks ?? []).length > 0) && !((rq.options ?? []).length > 6 && (rq.options ?? []).some((o) => o.group)) && !rq.input
  if (ask.questions.every(plain))
    return (
      <RoundCard
        ask={ask}
        onAnswer={reply}
        onDecide={() => reply(formatReply(ask.questions, Object.fromEntries(ask.questions.map((_, k) => [k, t('creation.question.decided')]))))}
      />
    )
  const { question, context } = splitQuestion(q as AskQuestion)
  const lead = q.lead?.trim() || splitContext(context).lead
  return (
    <QuestionBar count={ask.questions.length} position={i + 1}>
      <span className="text-lecture text-[var(--texte-fort)]">{question}</span>
      {lead && <span className="text-note text-[var(--bureau-encre-douce)]">{lead}</span>}
      <AskView
        key={`${ask.qid}:${i}`}
        q={q}
        position={i + 1}
        total={ask.questions.length}
        onAnswer={answer}
        secondary={{ label: t('creation.question.skip'), shortcut: 'Esc', run: skip }}
        onDecide={decide}
        bare
      />
    </QuestionBar>
  )
}
