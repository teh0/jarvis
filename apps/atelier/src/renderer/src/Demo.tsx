import { useEffect, useState } from 'react'
import { ChevronRight, Play } from 'lucide-react'
import { cn } from 'cn'
import { formatDuration } from '../../shared/format'
import { StateLabel, StateIcon, type StateName } from '@/components/design/state'
import { RelativeTime } from '@/components/design/misc'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ordinal, type DemoState, type DemoStepStatus } from '../../shared/demo'
import { t as tr } from '../../shared/i18n'

type DemoAttempt = Awaited<ReturnType<Window['atelier']['demo']>>['attempts'][number]

/** An attempt's state, in the closed vocabulary of the design language: one icon, one word. */
const ATTEMPT_STATE: Record<DemoState, { state: StateName; label: string }> = {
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
  const [d, setD] = useState<{ queueRank: number | null; attempts: DemoAttempt[] } | null>(null)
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

  const launch = (): void => {
    setRefusal('')
    void window.atelier.startDemo(ticket).then((r) => {
      if (!r.ok) setRefusal(r.reason)
      void window.atelier.demo(ticket).then(setD)
    })
  }

  if (!d) return <p className="px-4 py-3 text-ui text-muted-foreground">{tr('demo.reading')}</p>

  const [current, ...previous] = d.attempts
  const launchButton =
    canLaunch && current?.state !== 'running' ? (
      <Button size="sm" variant="outline" className="h-6 shrink-0 px-2 text-note" onClick={launch}>
        <Play className="size-3" />
        {tr('demo.launchNow')}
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
          action={launchButton}
          zoom={setZoomed}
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
}: {
  t: DemoAttempt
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

  const header = (
    <>
      {toggle && <ChevronRight className={cn('size-3.5 shrink-0 text-trait transition-transform', !collapsed && 'rotate-90')} />}
      <span>{tr('demo.attempt', { n: t.attempt })}</span>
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
          <span className="font-mono tabular-nums text-muted-foreground" title={tr('demo.finishedAt', { date: t.ended_at ? new Date(t.ended_at).toLocaleString('fr-FR') : '' })}>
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
          {t.steps.map((x) => {
            const s = x.id === currentStepId ? { state: 'active' as StateName, label: tr('demo.attemptState.running') } : DEMO_STEP_STATE[x.status]
            return (
              <div
                key={x.id}
                className="grid grid-cols-[104px_16px_minmax(0,1fr)_auto_76px] items-start gap-x-3 px-4 py-1.5 hover:bg-accent/40"
              >
                <span className="flex h-5 items-center">
                  <StateLabel state={s.state} label={s.label} muted />
                </span>
                <span className="flex h-5 items-center font-mono text-note text-muted-foreground tabular-nums">
                  {x.n}
                </span>
                <div className="min-w-0 py-px">
                  <p className="text-ui leading-5">{x.action}</p>
                  <p className="text-note text-muted-foreground">
                    <span className="text-trait">{tr('demo.expected')}</span> {x.expected}
                  </p>
                  {x.note && (
                    <p className={cn('text-note', x.status === 'failed' ? 'text-etat-danger-texte' : 'text-muted-foreground')}>
                      <span className="text-trait">{tr('demo.seen')}</span> {x.note}
                    </p>
                  )}
                </div>
                {x.screenshot ? (
                  <button
                    onClick={() => zoom(x)}
                    title={tr('demo.enlarge')}
                    className="overflow-hidden rounded border bg-muted outline-none hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <img
                      src={`atelier://demo/${x.id}?v=${encodeURIComponent(x.ended_at ?? '')}`}
                      alt={tr('demo.screenshotAlt', { n: x.n })}
                      className="h-12 w-16 object-cover object-top"
                    />
                  </button>
                ) : (
                  <span className="w-16" />
                )}
                <span className="flex h-5 items-center justify-end whitespace-nowrap font-mono text-note tabular-nums text-muted-foreground">
                  {x.duration !== null ? formatDuration(x.duration) : ''}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
