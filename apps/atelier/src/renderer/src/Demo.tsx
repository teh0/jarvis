import { useEffect, useState } from 'react'
import { Check, ChevronRight, Circle, Play, Send, X } from '@/components/design/icons'
import { Inline } from './AskView'
import { targetOf, verbOf } from './ChatThread'
import { useChat } from './useChat'
import type { ChatItem } from '../../shared/chat'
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
 * A step's mark in a list: one small square, as the plan's steps (Theo, 2026-10-17: the 9-cell icon
 * repeated on every row was « trop lourd ») — green passed, red failed, amber blocked, pulsing while
 * it's the one at hand, grey to do.
 */
function StepCell({ status, running = false, className }: { status: DemoStepStatus; running?: boolean; className?: string }): React.JSX.Element {
  return (
    <span
      aria-label={DEMO_STEP_STATE[status].label}
      className={cn(
        'size-[7px] shrink-0',
        status === 'ok' ? 'bg-etat-succes/80' : status === 'failed' ? 'bg-etat-danger/85' : status === 'blocked' ? 'bg-etat-attention/80' : running ? 'animate-pulse bg-etat-actif' : 'bg-white/[0.14]',
        className,
      )}
    />
  )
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
  live,
}: {
  ticket: string
  /** the ticket's session, to show what its demo subagent does while the demo runs */
  live?: { chatKey: string; project: string; cwd: string }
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
  // The AI demo passed and the ticket waits on you: you validate it as played, nothing to tick again.
  const approvable = d.skill && current?.state === 'passed' && beforeTest !== ''
  const approveButton = approvable ? (
    <Button size="sm" className="h-6 shrink-0 px-2 text-note" title={tr('demo.toTest.approveTitle')} onClick={() => void window.atelier.ticketApproveDemo(ticket).then(after)}>
      <Check className="size-3" />
      {tr('demo.toTest.approve')}
    </Button>
  ) : null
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
          live={live}
          action={testButtons ?? approveButton}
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
                <DialogDescription className="sr-only">{zoomed.expected}</DialogDescription>
              </DialogHeader>
              <div className="flex gap-6">
                {zoomed.screenshot && (
                  <img
                    src={`atelier://demo/${zoomed.id}?v=${encodeURIComponent(zoomed.ended_at ?? '')}`}
                    alt={tr('demo.screenshotAlt', { n: zoomed.n })}
                    className="max-h-[72vh] w-auto max-w-[55%] border bg-muted object-contain"
                  />
                )}
                <dl className="flex min-w-0 flex-1 flex-col gap-4 text-ui">
                  <div className="flex items-center gap-2">
                    <StateLabel state={DEMO_STEP_STATE[zoomed.status].state} label={DEMO_STEP_STATE[zoomed.status].label} />
                    {zoomed.duration !== null && <span className="font-mono text-note text-muted-foreground">{formatDuration(zoomed.duration)}</span>}
                  </div>
                  <div>
                    <dt className="text-note text-muted-foreground">{tr('demo.expected')}</dt>
                    <dd className="text-lecture">{zoomed.expected}</dd>
                  </div>
                  {zoomed.note && (
                    <div>
                      <dt className="text-note text-muted-foreground">{tr('demo.seen')}</dt>
                      <dd className={cn('text-lecture', zoomed.status === 'failed' && 'text-etat-danger-texte')}>{zoomed.note}</dd>
                    </div>
                  )}
                </dl>
              </div>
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
  live,
}: {
  live?: { chatKey: string; project: string; cwd: string }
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
          // The current attempt, its verdict large: the state, the count, how long, what to do.
          <div className="flex flex-col gap-2 border-b border-white/[0.06] px-4 pt-5 pb-4">
            <span className="flex items-center gap-2 font-mono text-note text-muted-foreground">
              {tr('demo.attempt', { n: t.attempt })}
              {t.origin && <span className="font-sans">· {tr(`demo.origin.${t.origin}`)}</span>}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <StateIcon state={e.state} size={18} />
              <span className="text-[26px] leading-none font-medium tracking-[-0.01em]">{e.label}</span>
              {t.steps.length > 0 && (
                <span className="font-mono text-[18px] text-muted-foreground tabular-nums">
                  {doneCount}/{t.steps.length}
                </span>
              )}
              <span className="flex-1" />
              {total !== null && Number.isFinite(total) && total > 0 ? (
                <span className="font-mono text-note text-muted-foreground tabular-nums">{formatDuration(total)}</span>
              ) : (
                <RelativeTime date={t.started_at ?? t.queued_at} />
              )}
              {action}
            </div>
          </div>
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
              <p className="plat mesure px-4 pt-4 text-ui text-muted-foreground">
                <Inline text={beforeTest} />
              </p>
            )}
            {mark && <HandTest steps={t.steps} mark={mark} />}
            {t.state === 'running' && live && <DemoLive {...live} />}
            {!mark && t.steps.length > 0 && <Storyboard steps={t.steps} currentId={currentStepId} zoom={zoom} />}
          </div>
        </CollapsibleContent>
      </section>
    </Collapsible>
  )
}

type DemoStep = DemoAttempt['steps'][number]

/**
 * The scenario the AI played, as a list in the plan's language (Theo, 2026-10-17: the storyboard's
 * grid of cropped screenshots was « très cafouilli »): one line per step, its own cell in its colour
 * rather than a gauge above (« ça alourdit ») — its state, its number, the gesture, its time; what Jarvis saw when it failed. A step
 * opens in place: what was expected, what was seen, and its screenshot at a size you can read, which
 * a click enlarges.
 */
function Storyboard({ steps, currentId, zoom }: { steps: DemoStep[]; currentId?: number; zoom: (e: DemoStep) => void }): React.JSX.Element {
  const [openId, setOpenId] = useState<number | null>(null)
  return (
    <div className="plat flex flex-col">
      <ol className="divide-y divide-white/[0.06]">
        {steps.map((x) => {
          const open = openId === x.id
          return (
            <li key={x.id} className={cn(open && 'bg-white/[0.025]')}>
              <button
                type="button"
                onClick={() => setOpenId(open ? null : x.id)}
                className="grid w-full grid-cols-[14px_22px_minmax(0,1fr)_auto] items-start gap-x-2.5 px-4 py-2.5 text-left hover:bg-accent/40"
              >
                <StepCell status={x.status} running={x.id === currentId} className="mt-[7px]" />
                <span className="font-mono text-note tabular-nums text-muted-foreground">{String(x.n).padStart(2, '0')}</span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className={cn('text-ui', !open && 'line-clamp-2')}>
                    <Inline text={x.action} />
                  </span>
                  {x.status === 'failed' && x.note && !open && <span className="line-clamp-1 text-note text-etat-danger-texte">{x.note}</span>}
                </span>
                {x.duration !== null && <span className="font-mono text-note text-muted-foreground tabular-nums">{formatDuration(x.duration)}</span>}
              </button>
              {open && (
                <div className="flex flex-col gap-3 pr-4 pb-4 pl-[50px]">
                  <div className="mesure flex flex-col gap-1 border-l-2 border-foreground/25 pl-3">
                    <span className="text-note text-muted-foreground">{tr('demo.expected')}</span>
                    <p className="text-ui leading-relaxed">
                      <Inline text={x.expected} />
                    </p>
                  </div>
                  {x.note && (
                    <div className={cn('mesure flex flex-col gap-1 border-l-2 pl-3', x.status === 'failed' ? 'border-etat-danger/60' : 'border-etat-succes/50')}>
                      <span className="text-note text-muted-foreground">{tr('demo.seen')}</span>
                      <p className={cn('text-ui leading-relaxed', x.status === 'failed' && 'text-etat-danger-texte')}>
                        <Inline text={x.note} />
                      </p>
                    </div>
                  )}
                  {x.screenshot && (
                    <button type="button" onClick={() => zoom(x)} title={tr('demo.enlarge')} className="self-start">
                      <img
                        src={`atelier://demo/${x.id}?v=${encodeURIComponent(x.ended_at ?? '')}`}
                        alt={tr('demo.screenshotAlt', { n: x.n })}
                        className="max-h-[420px] max-w-full border border-white/[0.08] object-contain"
                      />
                    </button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/**
 * What Jarvis does while the demo runs (Theo, 2026-10-17: « je ne vois pas trop ce qu'elle fait »):
 * the demo subagent's last gestures and words, live — a command and what it's for, a file read, what
 * it concluded —, the newest at the bottom, the running one pulsing.
 */
function DemoLive({ chatKey, project, cwd }: { chatKey: string; project: string; cwd: string }): React.JSX.Element | null {
  const { s } = useChat(chatKey, project)
  const agents = s.items.filter((i): i is Extract<ChatItem, { kind: 'agent' }> => i.kind === 'agent')
  const agent = agents.findLast((a) => a.working) ?? agents.at(-1)
  if (!agent) return null
  const lines: { key: string; text: string; running: boolean; said: boolean }[] = []
  for (const i of agent.items) {
    if (i.kind === 'ai') lines.push({ key: i.id, text: i.text.split('\n').find((l) => l.trim()) ?? '', running: false, said: true })
    if (i.kind === 'tools')
      for (const c of i.calls) {
        if (/^(Skill|ToolSearch|TodoWrite)$/.test(c.name)) continue
        const why = String((c.input as Record<string, unknown> | undefined)?.description ?? '').trim()
        lines.push({ key: c.id, text: why || [verbOf(c.name), targetOf(c, cwd)].filter(Boolean).join(' '), running: c.status === 'running', said: false })
      }
  }
  const shown = lines.slice(-8)
  return (
    <div className="mx-4 mt-4 flex flex-col gap-2">
      <span className="flex items-center gap-2 text-note text-muted-foreground">
        <StateIcon state={agent.working ? 'active' : 'done'} size={11} />
        {tr('demo.live')}
      </span>
      {shown.length === 0 ? (
        <span className="text-ui text-muted-foreground">{agent.progress?.lastTool ? verbOf(agent.progress.lastTool) : tr('demo.planning')}</span>
      ) : (
        <div className="plat flex flex-col gap-1.5 border-l border-etat-actif/40 pl-3">
          {shown.map((l, k) => (
            <span key={l.key} className="anim-arrive flex min-w-0 items-start gap-2 text-ui" style={{ opacity: 0.4 + (0.6 * (k + 1)) / shown.length }}>
              {!l.said && <StateIcon state={l.running ? 'active' : 'done'} size={10} muted={!l.running} className="mt-[5px] shrink-0" />}
              <span className={cn('min-w-0', l.said ? 'text-foreground' : 'truncate text-foreground/80')} title={l.text}>
                {l.said ? <Inline text={l.text} /> : l.text}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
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
    <div className="plat flex flex-col">
      {/* Where you are; each step's own cell says how it went. */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-2">
        <span className="text-ui font-medium">
          {done === steps.length ? tr('demo.toTest.allDone') : tr('demo.toTest.stepOf', { n: current + 1, total: steps.length })}
        </span>
      </div>
      <ol className="divide-y divide-white/[0.06]">
        {steps.map((x) =>
          x.id === openId ? (
            <OpenStep key={x.id} x={x} onAnswer={(status, note) => answer(x, status, note)} onFold={() => setOpenId(null)} />
          ) : (
            <li key={x.id}>
              <button
                onClick={() => setOpenId(x.id)}
                className="grid w-full grid-cols-[14px_22px_minmax(0,1fr)] items-start gap-x-2.5 px-4 py-2.5 text-left hover:bg-accent/40"
              >
                <StepCell status={x.status} className="mt-[7px]" />
                <span className="font-mono text-note tabular-nums text-muted-foreground">{String(x.n).padStart(2, '0')}</span>
                <span className={cn('line-clamp-2 text-ui', x.status === 'ok' && 'text-muted-foreground')}>
                  <Inline text={x.action} />
                </span>
              </button>
            </li>
          ),
        )}
      </ol>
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
    <li className="bg-white/[0.025] px-4 py-4">
      <button onClick={onFold} className="grid w-full grid-cols-[14px_22px_minmax(0,1fr)] items-start gap-x-2.5 text-left">
        <StepCell status={x.status} running className="mt-[9px]" />
        <span className="mt-[2px] font-mono text-note tabular-nums text-muted-foreground">{String(x.n).padStart(2, '0')}</span>
        <span className="text-[16px] leading-[24px] font-medium">
          <Inline text={x.action} />
        </span>
      </button>
      <div className="mesure flex flex-col gap-4 pt-3 pl-[46px]">
        <div className="flex flex-col gap-1 border-l-2 border-foreground/25 pl-3">
          <span className="text-note text-muted-foreground">{tr('demo.toTest.see')}</span>
          <p className="text-ui leading-relaxed">
            <Inline text={x.expected} />
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={x.status === 'ok' ? 'default' : 'outline'}
            className="h-8 gap-2"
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
            className="h-8 gap-2"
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
    </li>
  )
}
