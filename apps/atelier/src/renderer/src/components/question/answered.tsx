// A question once answered, folded to what was chosen.
import { useState } from 'react'
import { answerOf as formOf } from '../../../../shared/questionForms.mjs'
import { cn } from 'cn'
import type { ChatItem } from '../../../../shared/chat'
import { answerOf, readReply, replyInOneLine } from '../../../../shared/reply'
import { keptCardOf } from '../../../../shared/keptAsk'
import { t } from '../../../../shared/i18n'
import { Inline, optionLabel, splitCost, splitQuestion, withOptions, type AskQuestion } from '@/components/question/ask'
import { Pressable } from '@/components/ui/pressable'
import { attachedFiles, linksOf } from '@/components/conversation/attachments'
import { FileCard, LinkCard } from '@/components/conversation/attachmentCards'
import { Check, ChevronRight, Minus } from '@/components/ui/icons'
import { Head, Mark } from '@/components/question/frame'

/**
 * A question asked earlier and what became of it (Theo, 2026-10-26: too neutral, it felt odd): a head that says
 * it — a green check, '3 questions answered' —, then each question's short name and your answer under it, read at a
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
    // A light trace once answered (Theo, 2026-11-03): no card — a line per question, its subject in grey and your answer,
    // the check before it; a click unfolds the questions whole.
    <section data-question className="flex w-full max-w-thread min-w-0 flex-col gap-1.5">
      <Pressable onClick={() => setOpen((o) => !o)} className="group/asked -mx-2 flex min-w-0 items-start gap-2.5 rounded-control px-2 py-1.5 text-left transition-colors duration-120 hover:bg-hover">
        <span className={cn('mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full', reply ? 'bg-success/18 text-success-text' : 'bg-hover text-muted')}>
          {reply ? <Check className="size-3" /> : <Minus className="size-3" />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          {!reply && <span className="text-sm text-subtle">{title}</span>}
          {reply &&
            (wrote ? (
              <span className="text-sm text-default">« {reply} »</span>
            ) : (
              qs.map((q, i) => {
                const given = givenOf(i)
                const files = attachedFiles(given)
                const links = linksOf(given)
                return (
                  <span key={i} className="flex min-w-0 flex-col gap-1.5">
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="shrink-0 text-xs text-muted">{q.header?.trim() || splitQuestion(q).question}</span>
                      {files.files.length === 0 && links.length === 0 && (
                        <span className={cn('min-w-0 truncate text-sm', given ? 'text-default' : 'text-muted')}>
                          <Inline text={given ? replyInOneLine(given) : t('questionCard.none')} />
                        </span>
                      )}
                      {files.files.length > 0 && files.text && <span className="min-w-0 truncate text-sm text-default"><Inline text={files.text} /></span>}
                    </span>
                    {/* Files or links given as the answer: their cards, never the paths or addresses the AI read. */}
                    {files.files.map((f) => (
                      <FileCard key={f} path={f} />
                    ))}
                    {links.map((u) => (
                      <LinkCard key={u} url={u} />
                    ))}
                  </span>
                )
              })
            ))}
        </span>
        <ChevronRight className={cn('mt-1 size-3.5 shrink-0 text-faint opacity-0 transition duration-120 group-hover/asked:opacity-100', open && 'rotate-90 opacity-100')} />
      </Pressable>
      {open && (
        <div className="flex min-w-0 flex-col gap-3 rounded-control bg-input/60 px-3 py-3">
        {qs.map((q, i) => {
          const given = wrote ? '' : givenOf(i)
          const names = q.options.map((o) => optionLabel(o.label))
          const picks = given.split(' · ')
          return (
            <div key={i} className={cn('flex min-w-0 flex-col gap-2', i > 0 && 'border-t border-normal pt-3')}>
              <Head q={q} size="answered" muted />
              {q.options.length > 0 && (
                <div className="-mx-2 flex flex-col">
                  {q.options.map((o, k) => {
                    const on = picks.includes(names[k])
                    const why = o.why?.trim() || splitCost(o.description ?? '').why
                    return (
                      <span key={names[k]} className="flex min-w-0 items-start gap-2.5 px-2 py-1.5">
                        <Mark multi={formOf(q) === 'many'} on={on} />
                        <span className={cn('min-w-0 flex-1 text-sm', on ? 'text-default' : 'text-subtle')}>
                          <Inline text={names[k]} />
                          {why && (
                            <span className="ml-2 text-xs text-muted">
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
                <span className="text-xs text-subtle">{t('chatView.msnAnswered', { reply: replyInOneLine(given) })}</span>
              )}
            </div>
          )
        })}
        </div>
      )}
    </section>
  )
}
