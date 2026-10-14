import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import Markdown from 'react-markdown'
import { StateLabel } from '@/components/design/state'
import { Shortcut } from '@/components/design/misc'
import { submitOnCmdEnter } from '@/components/design/dialog'
import remarkGfm from 'remark-gfm'
import { t } from '../../shared/i18n'

type Question = {
  question: string
  context?: string
  header: string
  multiSelect?: boolean
  options: { label: string; description?: string }[]
}

/**
 * Split the question from its explanation, when the agent lumped it all together.
 *
 * The `context` field exists and the role requires it, but a role is frozen
 * when a session starts: those already running will never hear it, and a
 * Claude version may ignore it. Rather than show a fifteen-line block with the
 * question drowned at the end, we pull it out: it's the LAST interrogative
 * sentence, and everything before it is its context.
 *
 * We touch nothing when the question is already short, or when the context was
 * given — a well-behaved agent keeps control of its layout.
 */
function splitQuestion(q: Question): { question: string; context: string } {
  const raw = q.question.trim()
  const given = q.context?.trim()
  if (given) return { question: raw, context: given }
  if (raw.length < 180) return { question: raw, context: '' }
  const i = raw.lastIndexOf('?')
  if (i === -1) return { question: raw, context: '' }
  // The start of that last sentence: after the period, semicolon or closing
  // quote that precedes it.
  const before = raw.slice(0, i)
  const d = Math.max(before.lastIndexOf('. '), before.lastIndexOf('» '), before.lastIndexOf('; '))
  if (d === -1) return { question: raw, context: '' }
  return { question: raw.slice(d + 2, i + 1).trim(), context: raw.slice(0, d + 1).trim() }
}

/** The agent sticks "(recommandé)" in the label; we show it through the design instead. */
const label = (s: string): string => s.replace(/\s*\((recommand[ée]|recommended)\)\s*$/i, '')

/**
 * The cost deserves its own line: it's the information that settles the choice.
 * The agent phrases it as it likes — we accept all three wordings rather than
 * impose one it would forget.
 */
function split(d: string): { why: string; cost: string } {
  const m = d.match(/\s*(?:ce que ça co[uû]te|le co[uû]t|co[uû]t)\s*:\s*/i)
  if (!m || m.index === undefined) return { why: d, cost: '' }
  return { why: d.slice(0, m.index).trim(), cost: d.slice(m.index + m[0].length).trim() }
}

/** The agent's text has backticks: we render inline code. */
function RichText({ children }: { children: string }): React.JSX.Element {
  const parts = children.split(/`([^`]+)`/g)
  return (
    <>
      {parts.map((b, i) =>
        i % 2 === 1 ? (
          <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-note">
            {b}
          </code>
        ) : (
          <span key={i}>{b}</span>
        ),
      )}
    </>
  )
}

/**
 * One question, alone, in a dialog that gives it all the room.
 *
 * It was cramped everywhere we put it — 440 px column, drawer under the
 * terminal, half a block. A question with three long options needs reading
 * width and calm; a popup gives both, and takes nothing away since it only
 * lasts as long as answering.
 */
export default function QuestionDialog({
  q,
  position,
  total,
  answer,
  onAnswer,
  onClose,
}: {
  q: Question
  position: number
  total: number
  answer: string
  onAnswer: (r: string) => void
  onClose: () => void
}): React.JSX.Element {
  const [chosen, setChosen] = useState(answer)
  const [freeText, setFreeText] = useState(
    answer && !q.options.some((o) => label(o.label) === answer) ? answer : '',
  )
  const selected = freeText.trim() || chosen
  const { question, context } = splitQuestion(q)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="max-h-[86vh] w-[min(760px,92vw)] max-w-none grid-cols-[minmax(0,1fr)] gap-0 overflow-x-hidden overflow-y-auto p-0 sm:max-w-none"
        onKeyDown={submitOnCmdEnter(() => {
          onAnswer(selected)
          onClose()
        }, !!selected)}
      >
        {/* A compact header: the state, the agent's tag, the position. */}
        <DialogHeader className="gap-2 border-b px-4 pb-3 pt-3 pr-12">
          <span className="flex items-center gap-2 text-note text-muted-foreground">
            <StateLabel state="waitingOnYou" />
            <span aria-hidden>·</span>
            <span className="truncate">{q.header || t('questionDialog.numbered', { position })}</span>
            {total > 1 && (
              <span className="font-mono tabular-nums">
                {position}/{total}
              </span>
            )}
          </span>
          <DialogTitle className="text-page font-medium leading-snug">
            <RichText>{question}</RichText>
          </DialogTitle>
          <DialogDescription className="sr-only">{t('questionDialog.description')}</DialogDescription>
        </DialogHeader>

        {/* What you need to know to decide, under the question and not in it.
            In Markdown: a three-step breakdown is a LIST, not a fifteen-line
            sentence with numbers in the middle. */}
        {context !== '' && (
          <div className="prose prose-sm min-w-0 max-w-none border-b px-4 py-3 prose-pre:overflow-x-auto prose-pre:max-w-full [&_pre_code]:bg-transparent [&_pre_code]:p-0 text-ui leading-relaxed text-muted-foreground prose-headings:text-ui prose-headings:text-foreground prose-p:my-1.5 prose-li:my-0.5 prose-code:rounded prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:font-mono prose-code:text-note prose-code:before:content-none prose-code:after:content-none dark:prose-invert">
            <Markdown remarkPlugins={[remarkGfm]}>{context}</Markdown>
          </div>
        )}

        {/* The options as rows, separated by a hairline, like a settings
            list: a radio, the label, then the why and the cost as secondary
            text. The recommended one says so in a word. */}
        <div role="radiogroup" className="flex flex-col">
          {q.options.map((o, k) => {
            const picked = !freeText.trim() && chosen === label(o.label)
            const { why, cost } = split(o.description ?? '')
            return (
              <button
                key={o.label}
                role="radio"
                aria-checked={picked}
                onClick={() => {
                  setChosen(label(o.label))
                  setFreeText('')
                }}
                className={`flex gap-3 border-b px-4 py-3 text-left transition-colors ${
                  picked ? 'bg-accent' : 'hover:bg-accent/50'
                }`}
              >
                <span
                  className={`mt-[3px] flex size-3.5 shrink-0 items-center justify-center rounded-full border-[1.5px] ${
                    picked ? 'border-foreground' : 'border-trait'
                  }`}
                >
                  {picked && <span className="size-1.5 rounded-full bg-foreground" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-ui font-medium">
                      <RichText>{label(o.label)}</RichText>
                    </span>
                    {k === 0 && <span className="text-note text-muted-foreground">{t('questionDialog.recommended')}</span>}
                  </span>
                  {why && (
                    <span className="mt-1 block text-ui leading-[1.55] text-muted-foreground">
                      <RichText>{why}</RichText>
                    </span>
                  )}
                  {cost && (
                    <span className="mt-1.5 block text-note leading-[1.5] text-muted-foreground">
                      <span className="font-medium text-foreground/80">{`${t('questionDialog.cost')} `}</span>
                      <RichText>{cost}</RichText>
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>

        {/* The right answer isn't necessarily in the list it came up with. */}
        <div className="px-4 pt-3">
          <Textarea
            rows={2}
            value={freeText}
            onChange={(e) => setFreeText(e.target.value)}
            placeholder={t('questionDialog.freeText')}
            className="text-ui"
          />
        </div>

        <DialogFooter className="px-4 py-3">
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={onClose}>
            {t('questionDialog.later')}
            <Shortcut keys="Esc" className="text-muted-foreground" />
          </Button>
          <Button
            size="sm"
            className="h-7 text-ui"
            disabled={!selected}
            onClick={() => {
              onAnswer(selected)
              onClose()
            }}
          >
            {t('questionDialog.keep')}
            <Shortcut keys="⌘↵" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
