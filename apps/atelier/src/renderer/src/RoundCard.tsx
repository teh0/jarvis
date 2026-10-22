import { useState } from 'react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import { formatReply } from '../../shared/reply'
import { t } from '../../shared/i18n'
import { Inline, optionLabel, splitContext, splitCost, splitQuestion, withOptions, type AskQuestion } from './AskView'
import { StateLabel } from '@/components/design/state'
import { Prose } from '@/components/design/prose'
import { ArrowRight } from '@/components/design/icons'

/**
 * A round of questions in one frame (Theo, 2026-10-22: « éviter les imbrications, un truc plus simple à
 * la ChatGPT, avec notre DA très angulaire »): the questions numbered one under the other, a square per
 * choice — no box per option, no box inside a box —, the recommended one picked from the start, what a
 * choice costs under it once picked, and one button for the whole round.
 */
export default function RoundCard({ ask, onAnswer, onDecide }: { ask: Ask; onAnswer: (text: string) => void; onDecide: () => void }): React.JSX.Element {
  const qs = ask.questions.map((q) => withOptions(q as AskQuestion))
  const [picked, setPicked] = useState<string[][]>(() =>
    qs.map((q) => {
      const rec = q.options.filter((o) => o.recommended === true).map((o) => optionLabel(o.label))
      return q.multiSelect ? rec : rec.slice(0, 1).length ? rec.slice(0, 1) : q.options[0] ? [optionLabel(q.options[0].label)] : []
    }),
  )
  const [own, setOwn] = useState<string[]>(() => qs.map(() => ''))
  const answers = qs.map((_, i) => own[i].trim() || picked[i].join(' · '))
  const ready = answers.every(Boolean)
  const send = (): void => {
    if (ready) onAnswer(formatReply(ask.questions, Object.fromEntries(answers.map((a, i) => [i, a]))))
  }
  return (
    <div
      className="flex flex-col border border-white/[0.1] bg-white/[0.02]"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault()
          send()
        }
      }}
    >
      <span className="flex items-center gap-2 px-4 pt-3.5 text-note">
        <StateLabel state="waitingOnYou" />
        {ask.questions.length > 1 && <span className="font-mono text-muted-foreground tabular-nums">{ask.questions.length}</span>}
      </span>
      {qs.map((q, i) => (
        <Question
          key={i}
          n={qs.length > 1 ? i + 1 : 0}
          q={q}
          picked={picked[i]}
          own={own[i]}
          onPick={(name) =>
            setPicked((p) => p.map((l, k) => (k !== i ? l : q.multiSelect ? (l.includes(name) ? l.filter((x) => x !== name) : [...l, name]) : [name])))
          }
          onOwn={(v) => setOwn((o) => o.map((x, k) => (k === i ? v : x)))}
          first={i === 0}
        />
      ))}
      <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] p-3">
        <button type="button" onClick={onDecide} className="h-8 px-2 text-ui text-muted-foreground hover:text-foreground">
          {t('creation.question.decide')}
        </button>
        <span className="flex-1" />
        <button
          type="button"
          disabled={!ready}
          onClick={send}
          className="flex h-8 min-w-[180px] items-center justify-center gap-2 bg-foreground px-4 text-ui font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {t('round.send')}
          <ArrowRight className="size-3.5" />
        </button>
      </div>
    </div>
  )
}

function Question({
  n,
  q,
  picked,
  own,
  onPick,
  onOwn,
  first,
}: {
  n: number
  q: AskQuestion
  picked: string[]
  own: string
  onPick: (name: string) => void
  onOwn: (v: string) => void
  first: boolean
}): React.JSX.Element {
  const [detail, setDetail] = useState(false)
  const [writing, setWriting] = useState(own !== '' || q.options.length === 0)
  const { question, context } = splitQuestion(q)
  const fromContext = splitContext(context)
  const lead = q.lead?.trim() || fromContext.lead
  const rest = q.lead?.trim() ? context : fromContext.rest
  return (
    <div className={cn('flex flex-col gap-2 px-4 py-3.5', !first && 'border-t border-white/[0.07]')}>
      <span className="text-[15px] leading-snug font-medium">
        {n > 0 && <span className="mr-1.5 font-mono text-muted-foreground tabular-nums">{n}.</span>}
        <Inline text={question} />
      </span>
      {lead && (
        <span className="text-ui text-muted-foreground">
          <Inline text={lead} />
          {rest && (
            <button type="button" onClick={() => setDetail((d) => !d)} className="ml-1.5 text-foreground/70 underline decoration-white/20 underline-offset-2 hover:text-foreground">
              {detail ? t('round.lessDetail') : t('round.moreDetail')}
            </button>
          )}
        </span>
      )}
      {detail && rest && <Prose text={rest} className="text-ui" />}
      <div className="mt-1 flex flex-col">
        {q.options.map((o) => {
          const name = optionLabel(o.label)
          const on = !own.trim() && picked.includes(name)
          const { why, cost } = splitCost(o.why ?? o.description ?? '')
          return (
            <button key={name} type="button" onClick={() => (onOwn(''), setWriting(false), onPick(name))} className="group flex min-w-0 flex-col gap-0.5 py-1.5 text-left">
              <span className="flex items-center gap-3">
                <span className={cn('grid size-[14px] shrink-0 place-items-center border', on ? 'border-foreground' : 'border-white/30 group-hover:border-white/60')}>
                  {on && <span className="size-[6px] bg-foreground" />}
                </span>
                <span className={cn('text-ui', on ? 'text-foreground' : 'text-foreground/80')}>
                  <Inline text={name} />
                </span>
                {o.recommended && <span className="font-mono text-note text-etat-succes-texte">{t('questionDialog.recommended')}</span>}
              </span>
              {on && (why || o.cost || cost) && (
                <span className="pl-[26px] text-note text-muted-foreground">
                  {why && <Inline text={why} />}
                  {(o.cost || cost) && (
                    <>
                      {why ? ' — ' : ''}
                      <Inline text={o.cost || cost} />
                    </>
                  )}
                </span>
              )}
            </button>
          )
        })}
        {writing ? (
          <input
            autoFocus={q.options.length > 0}
            value={own}
            onChange={(e) => onOwn(e.target.value)}
            placeholder={q.input?.placeholder ?? t('round.own')}
            className="mt-1 h-8 border-b border-white/15 bg-transparent text-ui outline-none placeholder:text-muted-foreground/60 focus:border-foreground/50"
          />
        ) : (
          <button type="button" onClick={() => setWriting(true)} className="flex items-center gap-3 py-1.5 text-left text-ui text-muted-foreground hover:text-foreground">
            <span className="size-[14px] shrink-0 border border-dashed border-white/25" />
            {t('round.ownButton')}
          </button>
        )}
      </div>
    </div>
  )
}
