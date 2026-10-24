import { useState } from 'react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import { formatReply } from '../../shared/reply'
import { t } from '../../shared/i18n'
import { Inline, optionLabel, splitContext, splitCost, splitQuestion, withOptions, type AskQuestion } from './AskView'
import { Prose } from '@/components/design/prose'
import { Button } from '@/components/ui/button'
import { Og } from '@/components/bureau/og'

/**
 * A round of questions as Messenger's invitation (langage.md, « Le bureau »): an amber head — Jarvis asks you —, the
 * questions in the window's white, round buttons to choose, one green button for the whole round.
 *
 * Before the bureau: a round of questions in one frame (Theo, 2026-10-22: « éviter les imbrications, un truc plus simple à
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
      className="bureau-invitation flex flex-col overflow-hidden"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault()
          send()
        }
      }}
    >
      <span className="bureau-invitation-tete flex h-8 items-center gap-2 px-3 text-[12px] font-semibold">
        <Og name="balloon" />
        {t('round.asks')}
        {ask.questions.length > 1 && <span className="font-normal opacity-75">{t('round.count', { count: ask.questions.length })}</span>}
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
      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--bureau-ronde-bord)] bg-[var(--bureau-ronde)] px-3 py-2">
        <button type="button" onClick={onDecide} className="flex items-center gap-1.5 px-1 text-[12px] text-[var(--bureau-lien)] hover:underline">
          <Og name="light-bulb" size={14} />
          {t('creation.question.decide')}
        </button>
        <span className="flex-1" />
        <span className="hidden text-[11px] text-[var(--bureau-encre-pale)] sm:inline">⌘↵</span>
        <Button variant="gel-vert" size="sm" disabled={!ready} onClick={send} className="h-7 min-w-[120px] gap-1.5 text-[12px] font-semibold">
          <Og name="tick" size={14} />
          {t('round.send')}
        </Button>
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
  const { question, context } = splitQuestion(q)
  const fromContext = splitContext(context)
  const lead = q.lead?.trim() || fromContext.lead
  const rest = q.lead?.trim() ? context : fromContext.rest
  return (
    <div className={cn('flex flex-col gap-1.5 bg-[var(--bureau-fenetre)] px-4 py-3', !first && 'border-t border-[var(--bureau-ronde-filet)]')}>
      <span className="text-[14px] leading-snug font-semibold text-[var(--bureau-encre)]">
        {n > 0 && <span className="mr-1.5 text-[var(--bureau-encre-pale)] tabular-nums">{n}.</span>}
        <Inline text={question} />
      </span>
      {lead && (
        <span className="text-[12.5px] text-[var(--bureau-encre-douce)]">
          <Inline text={lead} />
          {rest && (
            <button type="button" onClick={() => setDetail((d) => !d)} className="ml-1.5 text-[var(--bureau-lien)] hover:underline">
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
            <button
              key={name}
              type="button"
              role={q.multiSelect ? 'checkbox' : 'radio'}
              aria-checked={on}
              onClick={() => (onOwn(''), onPick(name))}
              className={cn('group -mx-2 flex min-w-0 flex-col gap-0.5 rounded-[var(--bureau-r-controle)] border px-2 py-1.5 text-left', on ? 'border-[var(--bureau-bord-clair)] bg-[var(--bureau-selection)]' : 'border-transparent hover:bg-[var(--bureau-survol)]')}
            >
              <span className="flex items-center gap-2.5">
                <span className={cn('bureau-choix grid size-[14px] shrink-0 place-items-center', q.multiSelect ? 'rounded-[var(--bureau-r-item)]' : 'rounded-full')} data-on={on ? '' : undefined}>
                  {on && (q.multiSelect ? <span className="text-[10px] leading-none font-bold text-[var(--bureau-point)]">✓</span> : <span className="size-[6px] rounded-full bg-[image:var(--bureau-point-brillant)]" />)}
                </span>
                <span className={cn('text-[13px]', on ? 'font-semibold text-[var(--bureau-encre)]' : 'text-[var(--bureau-encre)]')}>
                  <Inline text={name} />
                </span>
                {o.recommended && <span className="rounded-[var(--bureau-r-item)] border border-[var(--bureau-vert-bord)] bg-[image:var(--bureau-vert-doux)] px-1.5 text-[10.5px] text-[var(--bureau-succes-texte)]">{t('questionDialog.recommended')}</span>}
              </span>
              {on && (why || o.cost || cost) && (
                <span className="pl-[24px] text-[12px] text-[var(--bureau-encre-douce)]">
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
        {/* Your own words go in the composer under the card (« Ou écris ici : ta réponse… »): a field here only
            for a question with no choice to pick, a piece of information to type (Theo, 2026-10-22: « pas fan de
            l'option Répondre autrement »). */}
        {q.options.length === 0 && (
          <input
            value={own}
            onChange={(e) => onOwn(e.target.value)}
            placeholder={q.input?.placeholder ?? t('round.own')}
            className="bureau-saisie mt-1 h-7 px-2 text-[13px] outline-none placeholder:text-[var(--bureau-encre-pale)]"
          />
        )}
      </div>
    </div>
  )
}
