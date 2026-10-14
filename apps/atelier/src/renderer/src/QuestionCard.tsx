import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { StateLabel } from '@/components/design/state'
import { Shortcut } from '@/components/design/misc'
import { submitOnCmdEnter } from '@/components/design/dialog'

/** The agent sticks "(recommandé)" in the label; the card says it its own way. */
const optionLabel = (s: string): string => s.replace(/\s*\((recommand[ée]|recommended)\)\s*$/i, '')

/**
 * The question that waits, in the conversation where you act: one question of
 * the round at a time, the recommended option first, `1`–`4` to pick, ⌘↵ to
 * answer, « Passer » to take the recommendation. The round goes out whole, as
 * for a ticket.
 */
export default function QuestionCard({ ask, folderId }: { ask: Ask; folderId: string }): React.JSX.Element {
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const q = ask.questions[i]
  const [picked, setPicked] = useState(q ? optionLabel(q.options[0]?.label ?? '') : '')
  const [free, setFree] = useState('')
  const context = (q?.context ?? '').trim()

  const answer = (r: string): void => {
    if (!r) return
    const all = { ...answers, [i]: r }
    setAnswers(all)
    const next = ask.questions.findIndex((_, k) => !all[k])
    if (next >= 0) {
      setI(next)
      setPicked(optionLabel(ask.questions[next].options[0]?.label ?? ''))
      setFree('')
      return
    }
    const text = ask.questions.map((x, k) => `${x.header || `Q${k + 1}`} — ${x.question}\nRéponse : ${all[k]}`).join('\n\n')
    void window.atelier.replyAsk(folderId, ask.qid, text)
  }
  const chosen = free.trim() || picked
  // The card takes the keyboard when a question comes, so ⌘↵ and 1–4 work at
  // once — unless you are typing in the message box.
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = document.activeElement
    if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') && !card.current?.contains(el)) return
    card.current?.focus()
  }, [i, ask.qid])

  if (!q) return <></>
  return (
    <div
      ref={card}
      className="overflow-hidden rounded-md border bg-card outline-none"
      onKeyDown={(e) => {
        submitOnCmdEnter(() => answer(chosen), !!chosen)(e)
        const el = e.target as HTMLElement
        if (el.tagName === 'TEXTAREA') return
        const n = Number(e.key)
        if (n >= 1 && n <= Math.min(4, q.options.length)) {
          setPicked(optionLabel(q.options[n - 1].label))
          setFree('')
        }
      }}
      tabIndex={-1}
    >
      <div className="border-b px-3 py-2.5">
        <div className="flex items-center gap-2 text-note text-muted-foreground">
          <StateLabel state="waitingOnYou" />
          <span>·</span>
          <span className="truncate">{q.header}</span>
          {ask.questions.length > 1 && (
            <span className="font-mono">
              {i + 1}/{ask.questions.length}
            </span>
          )}
        </div>
        <div className="mt-1 text-ui font-medium">{q.question}</div>
      </div>
      {context && (
        <div className="prose prose-sm min-w-0 max-w-none border-b px-3 py-2 prose-pre:overflow-x-auto prose-pre:max-w-full [&_pre_code]:bg-transparent [&_pre_code]:p-0 text-note text-muted-foreground prose-p:my-1 prose-li:my-0 prose-code:font-mono prose-code:before:content-none prose-code:after:content-none dark:prose-invert">
          <Markdown remarkPlugins={[remarkGfm]}>{context}</Markdown>
        </div>
      )}
      {q.options.map((o, k) => {
        const on = !free.trim() && picked === optionLabel(o.label)
        return (
          <button
            key={o.label}
            type="button"
            onClick={() => {
              setPicked(optionLabel(o.label))
              setFree('')
            }}
            className={cn('flex w-full gap-3 border-b px-3 py-2.5 text-left', on ? 'bg-accent' : 'hover:bg-accent/50')}
          >
            <span className={cn('mt-[3px] flex size-3.5 shrink-0 items-center justify-center rounded-full border-[1.5px]', on ? 'border-foreground' : 'border-trait')}>
              {on && <span className="size-1.5 rounded-full bg-foreground" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className="text-ui font-medium">{optionLabel(o.label)}</span>
                {k === 0 && <span className="text-note text-muted-foreground">{t('creation.question.recommended')}</span>}
                {k < 4 && <span className="ml-auto font-mono text-micro text-muted-foreground">{k + 1}</span>}
              </span>
              {o.description && <span className="block text-note text-muted-foreground">{o.description}</span>}
            </span>
          </button>
        )
      })}
      <div className="border-b px-3 py-2">
        <Textarea
          rows={1}
          value={free}
          onChange={(e) => setFree(e.target.value)}
          placeholder={t('creation.question.freeText')}
          className="min-h-0 resize-none text-ui"
        />
      </div>
      <div className="flex items-center gap-2 px-3 py-2">
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-ui"
          onClick={() => answer(t('creation.question.skipped', { answer: optionLabel(q.options[0]?.label ?? '') }))}
        >
          {t('creation.question.skip')}
        </Button>
        <span className="flex-1" />
        <Button size="sm" className="h-7 gap-1.5 text-ui" disabled={!chosen} onClick={() => answer(chosen)}>
          {t('creation.question.answer')} <Shortcut keys="⌘↵" />
        </Button>
      </div>
    </div>
  )
}
