import { useEffect, useState } from 'react'
import { Camera, Check, ChevronRight, Circle, Play, Send, X } from '@/components/design/icons'
import { Progress } from '@/components/ui/progress'
import { cn } from 'cn'
import { formatDuration } from '../../shared/format'
import { StateLabel, StateIcon, type StateName } from '@/components/design/state'
import { RelativeTime } from '@/components/design/misc'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { todoOf, type DemoState, type DemoStepStatus } from '../../shared/demo'
import { t as tr } from '../../shared/i18n'
import { cardClass } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

type DemoAttempt = Awaited<ReturnType<Window['atelier']['demo']>>['attempts'][number]

/** An attempt's state, in the closed vocabulary of the design language: one icon, one word. */
const ATTEMPT_STATE: Record<DemoState, { state: StateName; label: string }> = {
  toTest: { state: 'waitingOnYou', label: tr('demo.attemptState.toTest') },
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
  beforeTest = '',
}: {
  ticket: string
  /** what the session said when it declared the ticket to test: what to know or do first */
  beforeTest?: string
}): React.JSX.Element {
  const [d, setD] = useState<{ skill: boolean; attempts: DemoAttempt[] } | null>(null)
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [zoomed, setZoomed] = useState<DemoAttempt['steps'][number] | null>(null)
  const [refusal, setRefusal] = useState('')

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

  if (!d) return <p className="px-4 py-3 text-ui text-muted-foreground">{tr('demo.reading')}</p>

  const [current, ...previous] = d.attempts
  // A ticket carried by jarvis:ticket: its session reads the outcome; the person tests or sends the AI.
  const testing = d.skill && current?.state === 'toTest'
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
  return (
    <ScrollArea className="min-h-0 w-full flex-1">
      {!current && <p className="px-4 py-3 text-ui text-muted-foreground">{tr('demo.none')}</p>}
      {refusal && <p className="px-4 py-2 text-note text-etat-danger-texte">{refusal}</p>}

      {current && (
        <Attempt
          t={current}
          action={testButtons}
          zoom={setZoomed}
          mark={testing ? (stepId, status, note) => void window.atelier.demoMark(ticket, stepId, status, note).then(after) : undefined}
          beforeTest={testing ? beforeTest : ''}
        />
      )}
      {previous.map((t) => (
        <Attempt
          key={t.id}
          t={t}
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
                className="max-h-[72vh] w-full rounded-none border bg-muted object-contain"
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
  action,
  collapsed,
  toggle,
  zoom,
  mark,
  beforeTest = '',
}: {
  /** the session's sentence for the person about to test, shown above the steps */
  beforeTest?: string
  t: DemoAttempt
  /** the plan to test by hand: the person ticks each step */
  mark?: (stepId: number, status: 'ok' | 'failed' | 'todo', note: string) => void
  action?: React.ReactNode
  /** earlier attempts are collapsed; the current one never is */
  collapsed?: boolean
  toggle?: () => void
  zoom: (e: DemoAttempt['steps'][number]) => void
}): React.JSX.Element {
  const e = ATTEMPT_STATE[t.state]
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
      <StateLabel state={e.state} label={e.label} muted />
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
    <Collapsible asChild open={!collapsed} onOpenChange={() => toggle?.()}>
      <section>
        {toggle ? (
          <CollapsibleTrigger className="sticky top-0 z-10 flex h-8 w-full items-center gap-2 border-b bg-muted px-4 text-left text-note font-medium hover:bg-accent">
            {header}
          </CollapsibleTrigger>
        ) : (
          <h3 className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b bg-muted px-4 text-note font-medium">
            {header}
          </h3>
        )}

        <CollapsibleContent>
          <div className="flex flex-col border-b last:border-b-0">
            {t.reason && (
              <div className="flex min-h-8 items-center gap-2.5 px-4 py-1.5 text-ui">
                <StateIcon state={e.state} muted />
                <span className="text-muted-foreground">{t.reason}</span>
              </div>
            )}
            {(t.summary || todo.length > 0) && (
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
              </div>
            )}
            {t.steps.length > 0 && (t.summary || todo.length > 0) && (
              <div className="flex h-8 items-center px-4 text-note text-muted-foreground">{tr('demo.scenario')}</div>
            )}
            {t.state === 'running' && t.steps.length === 0 && (
              <p className="px-4 py-2 text-ui text-muted-foreground">
                {tr('demo.planning')}
              </p>
            )}
            {mark && beforeTest && (
              <div className={cn(cardClass, 'mesure mx-4 mt-3 px-3 py-2.5')}>
                <p className="mb-1 text-note font-medium text-muted-foreground">{tr('demo.toTest.before')}</p>
                <p className="text-lecture">{beforeTest}</p>
              </div>
            )}
            {mark && <HandTest steps={t.steps} mark={mark} />}
            {!mark && t.steps.map((x) => (
              <StepRow
                key={x.id}
                x={x}
                running={x.id === currentStepId}
                open={openSteps[x.id] ?? x.status === 'failed'}
                toggle={() => setOpenSteps((o) => ({ ...o, [x.id]: !(o[x.id] ?? x.status === 'failed') }))}
                zoom={zoom}
              />
            ))}
          </div>
        </CollapsibleContent>
      </section>
    </Collapsible>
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
}: {
  x: DemoStep
  running: boolean
  open: boolean
  toggle: () => void
  zoom: (e: DemoStep) => void
}): React.JSX.Element {
  const s = running ? { state: 'active' as StateName, label: tr('demo.attemptState.running') } : DEMO_STEP_STATE[x.status]
  const shot = `atelier://demo/${x.id}?v=${encodeURIComponent(x.ended_at ?? '')}`
  return (
    <Collapsible open={open} onOpenChange={toggle} className={cn('border-b last:border-b-0', open && 'bg-accent/30')}>
      <CollapsibleTrigger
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
      </CollapsibleTrigger>
      <CollapsibleContent>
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
      </CollapsibleContent>
    </Collapsible>
  )
}

type Mark = (stepId: number, status: 'ok' | 'failed' | 'todo', note: string) => void

/**
 * The test plan, followed by hand: one step at a time, large — the gesture, then what must show —,
 * answered in one click. « Ça marche » folds it and opens the next; « Ça ne marche pas » asks what
 * was seen. The other steps stay one line each; a click reopens one to change the answer.
 */
function HandTest({ steps, mark }: { steps: DemoStep[]; mark: Mark }): React.JSX.Element {
  const firstTodo = steps.find((x) => x.status === 'todo')?.id ?? null
  const [openId, setOpenId] = useState<number | null>(firstTodo)
  // A step just answered « ça marche »: the next one to do opens.
  const answer = (x: DemoStep, status: 'ok' | 'failed', note: string): void => {
    mark(x.id, x.status === status && status === 'ok' ? 'todo' : status, note)
    if (status === 'ok') setOpenId(steps.find((y) => y.id !== x.id && y.status === 'todo')?.id ?? null)
  }
  const done = steps.filter((x) => x.status !== 'todo').length
  const current = steps.findIndex((x) => x.id === (openId ?? firstTodo))
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 border-b px-4 py-2">
        <span className="text-ui font-medium">
          {done === steps.length ? tr('demo.toTest.allDone') : tr('demo.toTest.stepOf', { n: current + 1, total: steps.length })}
        </span>
        <Progress value={(done / steps.length) * 100} className="flex-1" />
        <span className="font-mono text-note tabular-nums text-muted-foreground">
          {done}/{steps.length}
        </span>
      </div>
      {steps.map((x) =>
        x.id === openId ? (
          <OpenStep key={x.id} x={x} onAnswer={(status, note) => answer(x, status, note)} onFold={() => setOpenId(null)} />
        ) : (
          <button
            key={x.id}
            onClick={() => setOpenId(x.id)}
            className="grid h-9 w-full grid-cols-[14px_18px_minmax(0,1fr)] items-center gap-x-2.5 border-b px-4 text-left hover:bg-accent/50"
          >
            <StateIcon state={DEMO_STEP_STATE[x.status].state} muted={x.status === 'ok'} />
            <span className="font-mono text-note tabular-nums text-muted-foreground">{x.n}</span>
            <span className={cn('truncate text-ui', x.status === 'ok' && 'text-muted-foreground')} title={x.action}>
              {x.action}
            </span>
          </button>
        ),
      )}
    </div>
  )
}

/** The step being tested: what to do, what must show, and the two answers. */
function OpenStep({
  x,
  onAnswer,
  onFold,
}: {
  x: DemoStep
  onAnswer: (status: 'ok' | 'failed', note: string) => void
  onFold: () => void
}): React.JSX.Element {
  const [failing, setFailing] = useState(x.status === 'failed')
  const [note, setNote] = useState(x.note)
  return (
    <div className="border-b bg-accent/20 px-4 py-4">
      <button onClick={onFold} className="mb-3 flex items-center gap-2 text-note text-muted-foreground hover:text-foreground">
        <span className="font-mono tabular-nums">{tr('demo.toTest.step', { n: x.n })}</span>
        <ChevronRight className="size-3 rotate-90" />
      </button>
      <div className="mesure flex flex-col gap-3">
        <div>
          <p className="mb-1 text-note font-medium text-muted-foreground">{tr('demo.toTest.do')}</p>
          <p className="text-lecture">{x.action}</p>
        </div>
        <div className={cn(cardClass, 'px-3 py-2.5')}>
          <p className="mb-1 text-note font-medium text-muted-foreground">{tr('demo.toTest.see')}</p>
          <p className="text-lecture">{x.expected}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={x.status === 'ok' ? 'default' : 'outline'}
            className="h-9 gap-2"
            onClick={() => {
              setFailing(false)
              onAnswer('ok', '')
            }}
          >
            <Check className="size-4" />
            {tr('demo.toTest.works')}
          </Button>
          <Button
            variant={failing ? 'default' : 'outline'}
            className="h-9 gap-2"
            onClick={() => {
              setFailing(true)
              onAnswer('failed', note)
            }}
          >
            <X className="size-4" />
            {tr('demo.toTest.broken')}
          </Button>
        </div>
        {failing && (
          <Textarea
            autoFocus={!x.note}
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => note !== x.note && onAnswer('failed', note)}
            onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && onAnswer('failed', note)}
            placeholder={tr('demo.toTest.notePlaceholder')}
          />
        )}
      </div>
    </div>
  )
}
