import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import { type AskQuestion, Inline, optionLabel, splitContext, splitCost, splitQuestion } from './AskView'

/**
 * A question in the discussion's scene, in its own language rather than a form's (Theo, 2026-10-16:
 * « la coexistence entre notre nouveau style et le style de composant AI UI classique »): the question
 * as large as Jarvis's words; each choice a line of large text after a square cell — empty, or full
 * once picked —, its why and its cost small and grey beneath, no frame; the recommendation in one quiet
 * word; your own answer on a bare line. 1–9 pick, ↵ answers. Same behaviour as AskView: one choice or
 * several, a field when it asks for a piece of information, your own words over any choice.
 */
export default function SceneAsk({
  q,
  position,
  total,
  onAnswer,
  onSkip,
}: {
  q: AskQuestion
  position: number
  total: number
  onAnswer: (answer: string) => void
  onSkip: () => void
}): React.JSX.Element {
  const recommended = Math.max(0, q.options.findIndex((o) => o.recommended === true))
  const multi = q.multiSelect === true && !q.input
  const [chosen, setChosen] = useState(optionLabel(q.options[recommended]?.label ?? ''))
  const [many, setMany] = useState<string[]>(() => q.options.filter((o) => o.recommended === true).map((o) => optionLabel(o.label)))
  const [own, setOwn] = useState('')
  const [detail, setDetail] = useState(false)
  const field = q.input
  const answer = field ? own.trim() : own.trim() || (multi ? many.join(' · ') : chosen)
  const { question, context } = splitQuestion(q)
  const fromContext = splitContext(context)
  const lead = q.lead?.trim() || fromContext.lead
  const rest = q.lead?.trim() ? context : fromContext.rest

  const pick = (name: string): void => {
    if (multi) setMany((l) => (l.includes(name) ? l.filter((x) => x !== name) : [...l, name]))
    else setChosen(name)
    setOwn('')
  }
  const picked = (name: string): boolean => !own.trim() && (multi ? many.includes(name) : chosen === name)

  // The keys work at once, unless one is typing elsewhere.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = document.activeElement
    if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') && !box.current?.contains(el)) return
    box.current?.focus()
  }, [q.question])

  return (
    <div
      ref={box}
      tabIndex={-1}
      className="anim-arrive flex min-w-0 flex-col gap-7 outline-none"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey && answer) {
          e.preventDefault()
          onAnswer(answer)
          return
        }
        if ((e.target as HTMLElement).tagName === 'INPUT') return
        const n = Number(e.key)
        if (n >= 1 && n <= Math.min(9, q.options.length)) pick(optionLabel(q.options[n - 1].label))
      }}
    >
      <div className="flex flex-col gap-3">
        {(q.header || total > 1) && (
          <p className="font-display text-note tracking-tight text-muted-foreground">
            {[q.header, total > 1 ? t('chatView.scene.position', { position, total }) : ''].filter(Boolean).join(' · ')}
          </p>
        )}
        <h2 className="text-[26px] leading-[1.25] tracking-tight text-foreground">
          <Inline text={question} />
        </h2>
        {lead && (
          <div className="text-[15px] leading-relaxed text-muted-foreground">
            <Inline text={lead} />
          </div>
        )}
        {rest && (
          <>
            {detail && (
              <div className="prose prose-sm max-w-none text-[14px] text-muted-foreground dark:prose-invert">
                <Markdown remarkPlugins={[remarkGfm]}>{rest}</Markdown>
              </div>
            )}
            <button type="button" onClick={() => setDetail(!detail)} className="self-start text-note text-muted-foreground hover:text-foreground">
              {detail ? t('questionDialog.lessDetail') : t('questionDialog.moreDetail')}
            </button>
          </>
        )}
      </div>

      {!field && (
        <div className="flex flex-col">
          {q.options.map((o, k) => {
            const name = optionLabel(o.label)
            const on = picked(name)
            const { why, cost } = o.cost ? { why: o.why ?? o.description ?? '', cost: o.cost } : splitCost(o.why ?? o.description ?? '')
            return (
              <button key={o.label} type="button" onClick={() => pick(name)} className="group flex items-start gap-4 py-3 text-left">
                {/* A cell: empty, full once picked. */}
                <span
                  className={cn(
                    'mt-[0.45em] size-3 shrink-0 border transition-colors duration-300',
                    on ? 'border-foreground bg-foreground' : 'border-foreground/30 group-hover:border-foreground/60',
                  )}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className={cn('text-[20px] leading-snug transition-colors duration-300', on ? 'text-foreground' : 'text-foreground/55 group-hover:text-foreground/85')}>
                    <Inline text={name} />
                    {o.recommended && <span className="ml-3 align-middle font-display text-micro tracking-tight text-muted-foreground">{t('questionDialog.recommended')}</span>}
                  </span>
                  {why && (
                    <span className="text-[14px] leading-relaxed text-muted-foreground">
                      <Inline text={why} />
                    </span>
                  )}
                  {cost && (
                    <span className="text-[13px] leading-relaxed text-muted-foreground/75">
                      {t('questionDialog.cost')} <Inline text={cost} />
                    </span>
                  )}
                </span>
                {k < 9 && <span className="mt-[0.5em] font-mono text-micro text-muted-foreground/60">{k + 1}</span>}
              </button>
            )
          })}
        </div>
      )}

      {/* Your own words: a bare line, over any choice. */}
      <input
        value={own}
        onChange={(e) => setOwn(e.target.value)}
        placeholder={field?.placeholder ?? t('questionDialog.freeText')}
        className="w-full border-b border-foreground/15 bg-transparent py-2 text-[18px] outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-foreground/50"
      />

      <div className="flex items-center gap-6">
        <button
          type="button"
          disabled={!answer}
          onClick={() => onAnswer(answer)}
          className="font-display text-[15px] tracking-tight text-foreground transition-opacity hover:opacity-70 disabled:opacity-30"
        >
          {t('chatView.scene.reply')} ↵
        </button>
        <button type="button" onClick={onSkip} className="text-ui text-muted-foreground hover:text-foreground">
          {t('creation.question.skip')}
        </button>
      </div>
    </div>
  )
}
