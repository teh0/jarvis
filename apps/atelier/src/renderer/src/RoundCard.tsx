import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import { formatReply } from '../../shared/reply'
import { t } from '../../shared/i18n'
import { Inline, optionLabel, skippedAnswer, splitContext, splitCost, splitQuestion, withOptions, type AskQuestion } from './AskView'
import { Prose } from '@/components/design/prose'
import { Button } from '@/components/ui/button'
import { Shortcut } from '@/components/design/misc'

/**
 * The bar a question is asked in (langage.md, « Les pièces de la conversation », 2026-10-25): full width under what it
 * concerns, an amber rule and an amber ground, the question in the strong ink, the choices as buttons with their key
 * at the right — ↩ on the first, Esc to pass. The one amber thing in the window: the state is said here, once.
 */
export function QuestionBar({ count = 1, position = 0, children }: { count?: number; position?: number; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="-mx-6 flex flex-col gap-2.5 border-y border-etat-attention/50 bg-[var(--etat-attention-fond)] px-6 py-3">
      <span className="flex items-center gap-2 font-mono text-micro text-etat-attention-texte">
        {t('round.asks')}
        {count > 1 && <span className="text-[var(--bureau-encre-pale)]">{position > 0 ? `${position}/${count}` : t('round.count', { count })}</span>}
      </span>
      {children}
    </div>
  )
}

/**
 * A round of questions, in the bar: one question with choices answers on a click, ↩ taking the recommended one; a
 * round of several, or several answers at once, picks first and answers with one button. « Décide pour moi » leaves
 * the choice to the AI (Theo, 2026-10-19). Your own words go in the composer under the bar.
 */
export default function RoundCard({ ask, onAnswer, onDecide }: { ask: Ask; onAnswer: (text: string) => void; onDecide: () => void }): React.JSX.Element {
  const qs = ask.questions.map((q) => withOptions(q as AskQuestion))
  // One question, one choice: each button answers; else the picks, then « Répondre ».
  const direct = qs.length === 1 && !qs[0].multiSelect && qs[0].options.length > 0
  const [picked, setPicked] = useState<string[][]>(() =>
    qs.map((q) => {
      const rec = q.options.filter((o) => o.recommended === true).map((o) => optionLabel(o.label))
      return q.multiSelect ? rec : rec.slice(0, 1).length ? rec.slice(0, 1) : q.options[0] ? [optionLabel(q.options[0].label)] : []
    }),
  )
  const [own, setOwn] = useState<string[]>(() => qs.map(() => ''))
  const answers = qs.map((_, i) => own[i].trim() || picked[i].join(' · '))
  const ready = answers.every(Boolean)
  const reply = (all: string[]): void => onAnswer(formatReply(ask.questions, Object.fromEntries(all.map((a, i) => [i, a]))))
  const send = (): void => {
    if (ready) reply(answers)
  }
  const skip = (): void => reply(qs.map((q) => skippedAnswer(q)))
  // The first choice, the recommended one when there is: what ↩ answers.
  const first = direct ? picked[0][0] ?? optionLabel(qs[0].options[0].label) : ''
  // The keys, while one isn't typing: ↩ answers, Esc passes — caught before the composer hears them.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement | null
      const typing = !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') && (el as HTMLInputElement).value.trim() !== ''
      if (typing || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        skip()
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        if (!(direct || ready)) return
        e.preventDefault()
        e.stopPropagation()
        if (direct) reply([first])
        else send()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
  return (
    <QuestionBar count={ask.questions.length}>
      {qs.map((q, i) => (
        <Question
          key={i}
          n={qs.length > 1 ? i + 1 : 0}
          q={q}
          picked={picked[i]}
          own={own[i]}
          direct={direct}
          first={first}
          onPick={(name) => {
            if (direct) return reply([name])
            setPicked((p) => p.map((l, k) => (k !== i ? l : q.multiSelect ? (l.includes(name) ? l.filter((x) => x !== name) : [...l, name]) : [name])))
          }}
          onOwn={(v) => setOwn((o) => o.map((x, k) => (k === i ? v : x)))}
          onEnter={send}
        />
      ))}
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={onDecide} className="px-1 text-note text-[var(--bureau-encre-douce)] transition-colors duration-120 hover:text-[var(--texte-fort)]">
          {t('creation.question.decide')}
        </button>
        <span className="flex-1" />
        <Button variant="ghost" size="xs" onClick={skip} className="text-[var(--bureau-encre-douce)]">
          {t('round.skip')}
          <Shortcut keys="Esc" />
        </Button>
        {!direct && (
          <Button variant="outline" size="xs" disabled={!ready} onClick={send}>
            {t('round.send')}
            <Shortcut keys="↵" />
          </Button>
        )}
      </div>
    </QuestionBar>
  )
}

function Question({
  n,
  q,
  picked,
  own,
  direct,
  first,
  onPick,
  onOwn,
  onEnter,
}: {
  n: number
  q: AskQuestion
  picked: string[]
  own: string
  /** each choice answers at once */
  direct: boolean
  /** the choice ↩ takes */
  first: string
  onPick: (name: string) => void
  onOwn: (v: string) => void
  onEnter: () => void
}): React.JSX.Element {
  const [detail, setDetail] = useState(false)
  const { question, context } = splitQuestion(q)
  const fromContext = splitContext(context)
  const lead = q.lead?.trim() || fromContext.lead
  const rest = q.lead?.trim() ? context : fromContext.rest
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-lecture text-[var(--texte-fort)]">
        {n > 0 && <span className="mr-1.5 font-mono text-note text-[var(--bureau-encre-pale)] tabular-nums">{n}.</span>}
        <Inline text={question} />
      </span>
      {lead && (
        <span className="text-note text-[var(--bureau-encre-douce)]">
          <Inline text={lead} />
          {rest && (
            <button type="button" onClick={() => setDetail((d) => !d)} className="ml-1.5 text-[var(--texte-lecture)] hover:underline">
              {detail ? t('round.lessDetail') : t('round.moreDetail')}
            </button>
          )}
        </span>
      )}
      {detail && rest && <Prose text={rest} className="text-ui text-[var(--bureau-encre-douce)]" />}
      {q.options.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" role={q.multiSelect ? 'group' : 'radiogroup'}>
          {q.options.map((o) => {
            const name = optionLabel(o.label)
            const on = !own.trim() && picked.includes(name)
            const { why, cost } = splitCost(o.why ?? o.description ?? '')
            const hint = [why, o.cost || cost].filter(Boolean).join(' — ')
            return (
              <Button
                key={name}
                type="button"
                variant="outline"
                size="xs"
                role={direct ? undefined : q.multiSelect ? 'checkbox' : 'radio'}
                aria-checked={direct ? undefined : on}
                title={hint || undefined}
                onClick={() => (onOwn(''), onPick(name))}
                className={cn('max-w-full', !direct && on && 'border-[var(--texte-fort)] text-[var(--texte-fort)]')}
              >
                <span className="truncate">
                  <Inline text={name} />
                </span>
                {o.recommended && <span className="font-mono text-micro text-[var(--bureau-encre-pale)]">{t('questionDialog.recommended')}</span>}
                {direct && name === first && <Shortcut keys="↵" />}
              </Button>
            )
          })}
        </div>
      )}
      {/* Your own words go in the composer under the bar: a field here only for a question with no choice to pick,
          a piece of information to type (Theo, 2026-10-22: « pas fan de l'option Répondre autrement »). */}
      {q.options.length === 0 && (
        <input
          value={own}
          onChange={(e) => onOwn(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && own.trim()) {
              e.preventDefault()
              onEnter()
            }
          }}
          placeholder={q.input?.placeholder ?? t('round.own')}
          className="h-7 max-w-[480px] rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet-fort)] bg-[var(--bureau-fenetre)] px-2 text-ui text-[var(--texte-fort)] outline-none transition-colors duration-120 placeholder:text-[var(--bureau-encre-pale)] focus:border-[var(--etat-actif)]"
        />
      )}
    </div>
  )
}
