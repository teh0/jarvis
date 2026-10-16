import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { type AskQuestion, Inline, optionLabel, splitContext, splitCost, splitQuestion, withOptions } from './AskView'
import StackLogo, { hasLogo } from './StackLogo'
import { Plus } from '@/components/design/icons'

/**
 * A question in the discussion's scene, in its own language rather than a form's (Theo, 2026-10-16:
 * « la coexistence entre notre nouveau style et le style de composant AI UI classique »): the question
 * as large as Jarvis's words; each choice a line of large text after a square cell — empty, or full
 * once picked —, its why and its cost small and grey beneath, no frame; the recommendation in one quiet
 * word; your own answer on a bare line. 1–9 pick, ↵ answers. Same behaviour as AskView: one choice or
 * several, a field when it asks for a piece of information, your own words over any choice. Built on
 * shadcn's radio group, checkbox and input — their keyboard and screen-reader behaviour —, dressed as
 * cells: the components are shadcn's, the look is Jarvis's.
 */

/** A choice's mark, the radio or the checkbox: a square cell, empty, full once picked. */
const CELL_MARK =
  'mt-[0.45em] size-3 rounded-none border-foreground/30 shadow-none transition-colors duration-300 group-hover:border-foreground/60 data-[state=checked]:border-foreground data-[state=checked]:bg-foreground dark:bg-transparent dark:data-[state=checked]:bg-foreground [&_svg]:hidden'
export default function SceneAsk({
  q: given,
  position,
  total,
  onAnswer,
  onSkip,
  prominent = false,
}: {
  /**
   * The question itself up front (the setup's interview, Theo, 2026-10-16: « mettre en valeur la
   * question, quitte à enlever "L'idée · 1/3" »): larger, with nothing above it.
   */
  prominent?: boolean
  q: AskQuestion
  position: number
  total: number
  onAnswer: (answer: string) => void
  onSkip: () => void
}): React.JSX.Element {
  const q = withOptions(given)
  const recommended = Math.max(0, q.options.findIndex((o) => o.recommended === true))
  const multi = q.multiSelect === true && !q.input
  const field = q.input
  // Beside a field, nothing picked ahead: the proposals are ways out, the field the question.
  const [chosen, setChosen] = useState(field ? '' : optionLabel(q.options[recommended]?.label ?? ''))
  const [many, setMany] = useState<string[]>(() => q.options.filter((o) => o.recommended === true).map((o) => optionLabel(o.label)))
  const [own, setOwn] = useState('')
  const [detail, setDetail] = useState(false)
  // A link asked for: several, each with its name (Theo, 2026-10-16: « pouvoir ajouter plusieurs
  // liens avec des noms »), the dashboard's mockup and the fronts'. One « name : link » line each.
  const [links, setLinks] = useState([{ name: '', url: '' }])
  const linked = links
    .filter((l) => l.url.trim())
    .map((l) => (l.name.trim() ? `${l.name.trim()} : ${l.url.trim()}` : l.url.trim()))
    .join('\n')
  const answer = (field?.kind === 'link' ? linked : own.trim()) || (multi ? many.join(' · ') : chosen)
  const { question, context } = splitQuestion(q)
  const fromContext = splitContext(context)
  const lead = q.lead?.trim() || fromContext.lead
  const rest = q.lead?.trim() ? context : fromContext.rest

  const pick = (name: string): void => {
    if (multi) setMany((l) => (l.includes(name) ? l.filter((x) => x !== name) : [...l, name]))
    else setChosen(name)
    setOwn('')
    // A way out picked (« Pas de maquette »): the links typed go.
    setLinks([{ name: '', url: '' }])
  }
  const picked = (name: string): boolean => !own.trim() && (multi ? many.includes(name) : chosen === name)

  const ownLine = (
    <Input
      value={own}
      autoFocus={Boolean(field)}
      onChange={(e) => setOwn(e.target.value)}
      placeholder={field?.placeholder ?? t('questionDialog.freeText')}
      variant="bare"
      className={cn(
        'border-b border-foreground/15 py-2 placeholder:text-muted-foreground/70 focus-visible:border-b focus-visible:border-foreground/50',
        field && prominent ? 'h-auto text-[20px]' : 'text-[16px]',
      )}
    />
  )

  const setLink = (k: number, change: { name?: string; url?: string }): void => {
    setLinks((l) => l.map((x, i) => (i === k ? { ...x, ...change } : x)))
    if (change.url !== undefined) setChosen('')
  }
  const linkLines = (
    <div className="flex flex-col gap-1">
      {links.map((l, k) => (
        <div key={k} className="flex items-end gap-4">
          <Input
            value={l.name}
            onChange={(e) => setLink(k, { name: e.target.value })}
            placeholder={t('questionDialog.linkName')}
            variant="bare"
            className="w-[190px] shrink-0 border-b border-foreground/15 py-2 text-[16px] placeholder:text-muted-foreground/70 focus-visible:border-b focus-visible:border-foreground/50"
          />
          <Input
            value={l.url}
            autoFocus={k === links.length - 1}
            onChange={(e) => {
              const url = e.target.value
              // A Figma link says its file's name: the name, unless one was typed.
              const named = url.match(/figma\.com\/(?:design|file|proto)\/[^/]+\/([^/?#]+)/)?.[1]
              setLink(k, { url, ...(named && !l.name.trim() ? { name: decodeURIComponent(named).replace(/-/g, ' ') } : {}) })
            }}
            placeholder={field?.placeholder ?? t('questionDialog.freeText')}
            variant="bare"
            className="h-auto min-w-0 flex-1 border-b border-foreground/15 py-2 text-[18px] placeholder:text-muted-foreground/70 focus-visible:border-b focus-visible:border-foreground/50"
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() => setLinks((l) => [...l, { name: '', url: '' }])}
        className="mt-2 flex items-center gap-1.5 self-start text-ui text-muted-foreground hover:text-foreground"
      >
        <Plus className="size-3.5" />
        {t('questionDialog.addLink')}
      </button>
    </div>
  )

  // The keys work at once, unless one is typing elsewhere.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = document.activeElement
    if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) return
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
        {!prominent && (q.header || total > 1) && (
          <p className="font-display text-note tracking-tight text-muted-foreground">
            {[q.header, total > 1 ? t('chatView.scene.position', { position, total }) : ''].filter(Boolean).join(' · ')}
          </p>
        )}
        <h2 className={cn('text-foreground', prominent ? 'text-[28px] leading-[1.25] font-medium tracking-[-0.01em]' : 'text-[18px] leading-[1.45]')}>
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

      {/* A question that wants the person's own answer: its field first, the way in; the options
          after, the other ways out. */}
      {field && (field.kind === 'link' ? linkLines : ownLine)}

      {q.options.length > 0 && (
        <RadioGroup
          // Several answers: checkboxes in the same rows; one: the group, arrows move through it.
          value={multi || own.trim() ? '' : chosen}
          onValueChange={pick}
          className="flex flex-col gap-0"
        >
          {q.options.map((o, k) => {
            const name = optionLabel(o.label)
            const on = picked(name)
            const id = `scene-ask-${k}`
            const { why, cost } = o.cost ? { why: o.why ?? o.description ?? '', cost: o.cost } : splitCost(o.why ?? o.description ?? '')
            return (
              <label key={o.label} htmlFor={id} className="group flex cursor-pointer items-start gap-4 py-3">
                {multi ? (
                  <Checkbox id={id} checked={on} onCheckedChange={() => pick(name)} className={CELL_MARK} />
                ) : (
                  <RadioGroupItem id={id} value={name} className={CELL_MARK} />
                )}
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className={cn('text-[17px] leading-snug font-medium transition-colors duration-300', on ? 'text-foreground' : 'text-foreground/85 group-hover:text-foreground')}>
                    {/* A technology shows its logo before its name. */}
                    {(o.stacks ?? []).filter(hasLogo).map((st) => (
                      <span key={st} className="mr-2 inline-block align-[-3px]">
                        <StackLogo stack={st} size={16} />
                      </span>
                    ))}
                    <Inline text={name} />
                    {o.recommended && <span className="ml-3 align-middle font-display text-micro tracking-tight text-muted-foreground">{t('questionDialog.recommended')}</span>}
                  </span>
                  {why && (
                    <span className="text-[14px] leading-relaxed text-muted-foreground/80">
                      <Inline text={why} />
                    </span>
                  )}
                  {cost && (
                    <span className="text-[13px] leading-relaxed text-muted-foreground/55">
                      {t('questionDialog.cost')} <Inline text={cost} />
                    </span>
                  )}
                </span>
                {k < 9 && <span className="mt-[0.5em] font-mono text-micro text-muted-foreground/60">{k + 1}</span>}
              </label>
            )
          })}
        </RadioGroup>
      )}

      {/* Your own words: a bare line, over any choice. */}
      {!field && ownLine}

      {/* At the right, as the discussion's send: the answer last, where the eye ends. */}
      <div className="flex items-center justify-end gap-6">
        <button type="button" onClick={onSkip} className="text-ui text-muted-foreground hover:text-foreground">
          {t('creation.question.skip')}
        </button>
        <button
          type="button"
          disabled={!answer}
          onClick={() => onAnswer(answer)}
          className="font-display text-[15px] tracking-tight text-foreground transition-opacity hover:opacity-70 disabled:opacity-30"
        >
          {t('chatView.scene.reply')} ↵
        </button>
      </div>
    </div>
  )
}
