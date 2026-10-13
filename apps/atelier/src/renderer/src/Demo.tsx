import { useEffect, useState } from 'react'
import { Camera, Check, ChevronRight, Circle, MessageSquareReply, Play, RotateCcw, Send, X } from 'lucide-react'
import { cn } from 'cn'
import { formatDuration } from '../../shared/format'
import { StateLabel, StateIcon, type StateName } from '@/components/design/state'
import { RelativeTime } from '@/components/design/misc'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import StepAnswerDialog from './StepAnswerDialog'
import { ordinal, todoOf, type DemoState, type DemoStepStatus } from '../../shared/demo'
import { t as tr } from '../../shared/i18n'

type DemoAttempt = Awaited<ReturnType<Window['atelier']['demo']>>['attempts'][number]

/** An attempt's state, in the closed vocabulary of the design language: one icon, one word. */
const ATTEMPT_STATE: Record<DemoState, { state: StateName; label: string }> = {
  toTest: { state: 'waitingOnYou', label: tr('demo.attemptState.toTest') },
  queued: { state: 'pending', label: tr('demo.attemptState.queued') },
  running: { state: 'active', label: tr('demo.attemptState.running') },
  passed: { state: 'done', label: tr('demo.attemptState.passed') },
  failed: { state: 'error', label: tr('demo.attemptState.failed') },
  blocked: { state: 'waitingOnYou', label: tr('demo.attemptState.blocked') },
  cancelled: { state: 'stopped', label: tr('demo.attemptState.cancelled') },
}

/** A step's outcome. The one running right now is "En cours". */
const DEMO_STEP_STATE: Record<DemoStepStatus, { state: StateName; label: string }> = {
  todo: { state: 'pending', label: tr('demo.stepState.todo') },
  ok: { state: 'done', label: tr('demo.stepState.ok') },
  failed: { state: 'error', label: tr('demo.attemptState.failed') },
  blocked: { state: 'waitingOnYou', label: tr('demo.attemptState.blocked') },
}

/**
 * A ticket's Démo tab (decision 015): the current attempt as step rows — the
 * state, the action, the expected result, the duration, the screenshot —, then
 * earlier attempts, collapsed. Screenshots come from the database
 * (`atelier://demo/<step>`), and enlarge on click.
 *
 * During the demo, the device stays in its tab alongside: you watch it
 * happen, and you can touch it.
 */
export default function Demo({
  ticket,
  canLaunch,
}: {
  ticket: string
  /** the ticket has a worktree and its demo isn't running */
  canLaunch: boolean
}): React.JSX.Element {
  const [d, setD] = useState<{ skill: boolean; queueRank: number | null; attempts: DemoAttempt[] } | null>(null)
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [zoomed, setZoomed] = useState<DemoAttempt['steps'][number] | null>(null)
  const [refusal, setRefusal] = useState('')
  const [replying, setReplying] = useState(false)

  useEffect(() => {
    let alive = true
    const read = (): void => {
      void window.atelier.demo(ticket).then((r) => alive && setD(r))
    }
    read()
    const t = setInterval(read, 1500)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [ticket])

  const launch = (): void => {
    setRefusal('')
    void window.atelier.startDemo(ticket).then((r) => {
      if (!r.ok) setRefusal(r.reason)
      void window.atelier.demo(ticket).then(setD)
    })
  }

  if (!d) return <p className="px-4 py-3 text-ui text-muted-foreground">{tr('demo.reading')}</p>

  const [current, ...previous] = d.attempts
  // A ticket carried by jarvis:ticket: its session reads the outcome; the person tests or sends the AI.
  const testing = d.skill && current?.state === 'toTest'
  // What the demo saw, to answer: a finished attempt that didn't pass.
  const answerable = !d.skill && canLaunch && (current?.state === 'blocked' || current?.state === 'failed')
  const refresh = (): void => void window.atelier.demo(ticket).then(setD)
  const after = (r: { ok: boolean; reason: string }): void => {
    setRefusal(r.ok ? '' : r.reason)
    refresh()
  }
  const left = current ? current.steps.filter((x) => x.status === 'todo').length : 0
  const testButtons = testing ? (
    <span className="flex items-center gap-1.5">
      <Button size="sm" variant="outline" className="h-6 shrink-0 px-2 text-note" onClick={() => void window.atelier.ticketDemoAi(ticket).then(after)}>
        <Play className="size-3" />
        {tr('demo.toTest.aiDemo')}
      </Button>
      <Button
        size="sm"
        className="h-6 shrink-0 px-2 text-note"
        disabled={left > 0}
        title={left > 0 ? tr('demo.toTest.left', { left }) : undefined}
        onClick={() => void window.atelier.ticketTestResult(ticket).then(after)}
      >
        <Send className="size-3" />
        {tr('demo.toTest.send')}
      </Button>
    </span>
  ) : null
  const launchButton =
    !d.skill && canLaunch && current?.state !== 'running' ? (
      <Button size="sm" variant="outline" className="h-6 shrink-0 px-2 text-note" onClick={launch}>
        {current && current.state !== 'queued' ? <RotateCcw className="size-3" /> : <Play className="size-3" />}
        {current && current.state !== 'queued' ? tr('demo.relaunch') : tr('demo.launchNow')}
      </Button>
    ) : null

  return (
    <ScrollArea className="min-h-0 w-full flex-1">
      {!current && (
        // When narrow (split screen), the row wraps the button below rather than
        // breaking the text word by word beside it.
        <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 text-ui text-muted-foreground">
          <span className="min-w-[14rem] flex-1">
            {tr('demo.none')}
          </span>
          {launchButton}
        </div>
      )}
      {refusal && <p className="px-4 py-2 text-note text-etat-danger-texte">{refusal}</p>}

      {current && (
        <Attempt
          t={current}
          queueRank={current.state === 'queued' ? d.queueRank : null}
          action={testButtons ?? launchButton}
          zoom={setZoomed}
          onReply={answerable ? () => setReplying(true) : undefined}
          mark={testing ? (stepId, status, note) => void window.atelier.demoMark(ticket, stepId, status, note).then(after) : undefined}
        />
      )}
      {replying && current && (
        <StepAnswerDialog
          step="demo"
          note={[current.summary, ...todoOf(current.todo).map((l) => `- ${l}`)].filter(Boolean).join('\n\n')}
          title={tr('demo.replyTitle')}
          hint={tr('demo.replyHint')}
          placeholder={tr('demo.replyPlaceholder')}
          onClose={() => setReplying(false)}
          onSend={async (text) => {
            const r = await window.atelier.demoReply(ticket, text)
            if (!r.ok) setRefusal(r.reason)
            setReplying(false)
            void window.atelier.demo(ticket).then(setD)
          }}
        />
      )}

      {previous.map((t) => (
        <Attempt
          key={t.id}
          t={t}
          queueRank={null}
          collapsed={!expanded[t.id]}
          toggle={() => setExpanded((o) => ({ ...o, [t.id]: !o[t.id] }))}
          zoom={setZoomed}
        />
      ))}

      <Dialog open={zoomed !== null} onOpenChange={(o) => !o && setZoomed(null)}>
        <DialogContent className="max-w-[min(92vw,1100px)] sm:max-w-[min(92vw,1100px)]">
          {zoomed && (
            <>
              <DialogHeader className="pr-8">
                <DialogTitle className="text-page font-semibold">
                  {tr('demo.step', { n: zoomed.n, action: zoomed.action })}
                </DialogTitle>
                <DialogDescription className="text-ui">{zoomed.expected}</DialogDescription>
              </DialogHeader>
              <img
                src={`atelier://demo/${zoomed.id}?v=${encodeURIComponent(zoomed.ended_at ?? '')}`}
                alt={tr('demo.screenshotAlt', { n: zoomed.n })}
                className="max-h-[72vh] w-full rounded border bg-muted object-contain"
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </ScrollArea>
  )
}

/** An attempt: a 32 px sticky header, then its steps (unless collapsed). */
function Attempt({
  t,
  queueRank,
  action,
  collapsed,
  toggle,
  zoom,
  onReply,
  mark,
}: {
  t: DemoAttempt
  /** the plan to test by hand: the person ticks each step */
  mark?: (stepId: number, status: 'ok' | 'failed' | 'todo', note: string) => void
  /** answer what it saw: the next attempt resumes its conversation */
  onReply?: () => void
  queueRank: number | null
  action?: React.ReactNode
  /** earlier attempts are collapsed; the current one never is */
  collapsed?: boolean
  toggle?: () => void
  zoom: (e: DemoAttempt['steps'][number]) => void
}): React.JSX.Element {
  const e = ATTEMPT_STATE[t.state]
  const label = t.state === 'queued' && queueRank ? tr('demo.queuedRank', { rank: ordinal(queueRank) }) : e.label
  const doneCount = t.steps.filter((x) => x.status !== 'todo').length
  const total =
    t.started_at && t.ended_at ? Date.parse(t.ended_at) - Date.parse(t.started_at) : null
  // The step in progress: the first one still to do, while the demo runs.
  const currentStepId = t.state === 'running' ? t.steps.find((x) => x.status === 'todo')?.id : undefined
  const todo = todoOf(t.todo)
  // A step opens on a click; a failed one is open from the start (it's what to read).
  const [openSteps, setOpenSteps] = useState<Record<number, boolean>>({})

  const header = (
    <>
      {toggle && <ChevronRight className={cn('size-3.5 shrink-0 text-trait transition-transform', !collapsed && 'rotate-90')} />}
      <span className="whitespace-nowrap">{tr('demo.attempt', { n: t.attempt })}</span>
      {/* Why there is a second one: after a fix, your answer, a request in the session. */}
      {t.origin && <span className="truncate font-normal text-muted-foreground">{tr(`demo.origin.${t.origin}`)}</span>}
      <StateLabel state={e.state} label={label} muted />
      {t.steps.length > 0 && (
        <span className="font-mono font-normal tabular-nums text-muted-foreground">
          {doneCount}/{t.steps.length}
        </span>
      )}
      <span className="ml-auto flex items-center gap-3 font-normal">
        {/* Finished: its duration (the date in a tooltip); otherwise, since when.
            Both side by side read as two durations. */}
        {total !== null && Number.isFinite(total) && total > 0 ? (
          <span className="whitespace-nowrap font-mono tabular-nums text-muted-foreground" title={tr('demo.finishedAt', { date: t.ended_at ? new Date(t.ended_at).toLocaleString('fr-FR') : '' })}>
            {formatDuration(total)}
          </span>
        ) : (
          <RelativeTime date={t.started_at ?? t.queued_at} />
        )}
        {action}
      </span>
    </>
  )

  return (
    <section>
      {toggle ? (
        <button
          onClick={toggle}
          aria-expanded={!collapsed}
          className="sticky top-0 z-10 flex h-8 w-full items-center gap-2 border-b bg-muted px-4 text-left text-note font-medium hover:bg-accent"
        >
          {header}
        </button>
      ) : (
        <h3 className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b bg-muted px-4 text-note font-medium">
          {header}
        </h3>
      )}

      {!collapsed && (
        <div className="flex flex-col border-b last:border-b-0">
          {t.reason && (
            <div className="flex min-h-8 items-center gap-2.5 px-4 py-1.5 text-ui">
              <StateIcon state={e.state} muted />
              <span className="text-muted-foreground">{t.reason}</span>
            </div>
          )}
          {t.reply && (
            <div className="mesure flex flex-col gap-1 border-b px-4 py-3">
              <span className="text-note text-muted-foreground">{tr('demo.yourReply')}</span>
              <p className="whitespace-pre-wrap text-ui">{t.reply}</p>
            </div>
          )}
          {(t.summary || todo.length > 0 || onReply) && (
            /* What the person reads first: why, in a sentence, and what they have
               to do. The steps below are the evidence, opened on demand. */
            <div className="mesure flex flex-col gap-3 border-b px-4 py-3.5">
              {t.summary && (
                <div className="flex flex-col gap-1">
                  <span className="text-note text-muted-foreground">{tr('demo.why')}</span>
                  <p className="text-lecture">{t.summary}</p>
                </div>
              )}
              {todo.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="text-note text-muted-foreground">{tr('demo.yourMove')}</span>
                  <ul className="flex flex-col">
                    {todo.map((line, i) => (
                      <li key={i} className="flex items-start gap-2.5 py-1 text-ui">
                        <Circle className="mt-[5px] size-2.5 shrink-0 text-trait" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {onReply && (
                <div>
                  <Button size="sm" variant="outline" className="h-7 gap-1.5 text-ui" onClick={onReply}>
                    <MessageSquareReply className="size-3.5" />
                    {tr('demo.reply')}
                  </Button>
                </div>
              )}
            </div>
          )}
          {t.steps.length > 0 && (t.summary || todo.length > 0 || onReply) && (
            <div className="flex h-8 items-center px-4 text-note text-muted-foreground">{tr('demo.scenario')}</div>
          )}
          {t.state === 'running' && t.steps.length === 0 && (
            <p className="px-4 py-2 text-ui text-muted-foreground">
              {tr('demo.planning')}
            </p>
          )}
          {t.state === 'queued' && (
            <p className="px-4 py-2 text-ui text-muted-foreground">
              {tr('demo.queuedNote')}
            </p>
          )}
          {mark && <p className="border-b px-4 py-2 text-ui text-muted-foreground">{tr('demo.toTest.intro')}</p>}
          {t.steps.map((x) => (
            <StepRow
              key={x.id}
              x={x}
              running={x.id === currentStepId}
              open={openSteps[x.id] ?? x.status === 'failed'}
              toggle={() => setOpenSteps((o) => ({ ...o, [x.id]: !(o[x.id] ?? x.status === 'failed') }))}
              zoom={zoom}
              mark={mark}
            />
          ))}
        </div>
      )}
    </section>
  )
}

type DemoStep = DemoAttempt['steps'][number]

/**
 * A step of the scenario, on the model of a GitHub Actions step: one 32 px row
 * (state, number, the gesture on one line, a camera if there is a screenshot,
 * the duration), which opens on what was expected, what was seen, and the
 * screenshot large enough to read.
 */
function StepRow({
  x,
  running,
  open,
  toggle,
  zoom,
  mark,
}: {
  x: DemoStep
  running: boolean
  open: boolean
  toggle: () => void
  zoom: (e: DemoStep) => void
  mark?: (stepId: number, status: 'ok' | 'failed' | 'todo', note: string) => void
}): React.JSX.Element {
  const [note, setNote] = useState(x.note)
  if (mark) return <CheckRow x={x} note={note} setNote={setNote} mark={mark} />
  const s = running ? { state: 'active' as StateName, label: tr('demo.attemptState.running') } : DEMO_STEP_STATE[x.status]
  const shot = `atelier://demo/${x.id}?v=${encodeURIComponent(x.ended_at ?? '')}`
  return (
    <div className={cn('border-b last:border-b-0', open && 'bg-accent/30')}>
      <button
        onClick={toggle}
        aria-expanded={open}
        className="grid h-8 w-full grid-cols-[14px_14px_18px_minmax(0,1fr)_auto_auto] items-center gap-x-2.5 px-4 text-left hover:bg-accent/50"
      >
        <ChevronRight className={cn('size-3.5 text-trait transition-transform', open && 'rotate-90')} />
        {/* The icon alone: the word is read once, in the attempt's header; it stays in the tooltip. */}
        <span title={s.label} className="flex">
          <StateIcon state={s.state} muted />
        </span>
        <span className="font-mono text-note tabular-nums text-muted-foreground">{x.n}</span>
        <span className="truncate text-ui" title={x.action}>
          {x.action}
        </span>
        {x.screenshot ? <Camera className="size-3.5 text-trait" aria-label={tr('demo.hasScreenshot')} /> : <span />}
        <span className="whitespace-nowrap text-right font-mono text-note tabular-nums text-muted-foreground">
          {x.duration !== null ? formatDuration(x.duration) : ''}
        </span>
      </button>
      {open && (
        <div className="flex flex-wrap gap-x-6 gap-y-3 pb-4 pl-[calc(16px+14px+10px+14px+10px+18px+10px)] pr-4">
          <dl className="mesure flex min-w-[16rem] flex-1 flex-col gap-2.5 text-ui">
            <div>
              <dt className="text-note text-muted-foreground">{tr('demo.gesture')}</dt>
              <dd>{x.action}</dd>
            </div>
            <div>
              <dt className="text-note text-muted-foreground">{tr('demo.expected')}</dt>
              <dd>{x.expected}</dd>
            </div>
            {x.note && (
              <div>
                <dt className="text-note text-muted-foreground">{tr('demo.seen')}</dt>
                <dd className={cn(x.status === 'failed' && 'text-etat-danger-texte')}>{x.note}</dd>
              </div>
            )}
          </dl>
          {x.screenshot && (
            <button
              onClick={() => zoom(x)}
              title={tr('demo.enlarge')}
              className="h-fit overflow-hidden rounded-md border bg-muted outline-none hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <img src={shot} alt={tr('demo.screenshotAlt', { n: x.n })} className="max-h-64 w-56 object-cover object-top" />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * A step of the plan to test by hand: the gesture and what to see, then « ça marche » or « ça ne
 * marche pas ». Not working opens the note: what the person saw, sent with the result.
 */
function CheckRow({
  x,
  note,
  setNote,
  mark,
}: {
  x: DemoStep
  note: string
  setNote: (s: string) => void
  mark: (stepId: number, status: 'ok' | 'failed' | 'todo', note: string) => void
}): React.JSX.Element {
  const choose = (status: 'ok' | 'failed'): void => mark(x.id, x.status === status ? 'todo' : status, note)
  return (
    <div className={cn('border-b px-4 py-2.5 last:border-b-0', x.status === 'failed' && 'bg-accent/30')}>
      <div className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-start gap-x-2.5">
        <span className="pt-px font-mono text-note tabular-nums text-muted-foreground">{x.n}</span>
        <div className="mesure min-w-0 text-ui">
          <p>{x.action}</p>
          <p className="mt-0.5 text-muted-foreground">→ {x.expected}</p>
        </div>
        <span className="flex items-center gap-1">
          <Button
            size="icon"
            variant={x.status === 'ok' ? 'default' : 'outline'}
            className="size-7"
            aria-label={tr('demo.toTest.works')}
            title={tr('demo.toTest.works')}
            onClick={() => choose('ok')}
          >
            <Check className="size-3.5" />
          </Button>
          <Button
            size="icon"
            variant={x.status === 'failed' ? 'default' : 'outline'}
            className="size-7"
            aria-label={tr('demo.toTest.broken')}
            title={tr('demo.toTest.broken')}
            onClick={() => choose('failed')}
          >
            <X className="size-3.5" />
          </Button>
        </span>
      </div>
      {x.status === 'failed' && (
        <Input
          autoFocus={!x.note}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && mark(x.id, 'failed', note)}
          onBlur={() => note !== x.note && mark(x.id, 'failed', note)}
          placeholder={tr('demo.toTest.notePlaceholder')}
          className="mt-2 ml-[28px] h-8 w-[calc(100%-28px)]"
        />
      )}
    </div>
  )
}
