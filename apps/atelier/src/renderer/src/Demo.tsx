import { useEffect, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Circle, X } from '@/components/design/icons'
import { Inline } from './AskView'
import { cn } from 'cn'
import { PanelHead } from '@/components/design/panel'
import { StateIcon, type StateName } from '@/components/design/state'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { todoOf, type DemoState, type DemoStepStatus } from '../../shared/demo'
import { t as tr } from '../../shared/i18n'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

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
 * A step's mark, round as a checklist's in a task app (Theo, 2026-10-27: « on ne voit pas bien clairement les
 * sous-étapes »): a green disc ticked once passed, a red one crossed failed, an amber ring blocked, a blue ring that
 * turns while it's played, an empty ring to play.
 */
function StepMark({ status, running = false }: { status: DemoStepStatus; running?: boolean }): React.JSX.Element {
  const box = 'grid size-[18px] shrink-0 place-items-center rounded-full'
  if (running && status === 'todo') return <span aria-label={tr('demo.result.running')} className={cn(box, 'animate-spin border-2 border-[var(--state-active)] border-t-transparent motion-reduce:animate-none')} />
  if (status === 'ok') return <span aria-label={DEMO_STEP_STATE.ok.label} className={cn(box, 'bg-[var(--state-success)] text-[var(--shell-main)]')}><Check className="size-3" /></span>
  if (status === 'failed') return <span aria-label={DEMO_STEP_STATE.failed.label} className={cn(box, 'bg-[var(--state-danger)] text-[var(--shell-main)]')}><X className="size-3" /></span>
  if (status === 'blocked') return <span aria-label={DEMO_STEP_STATE.blocked.label} className={cn(box, 'border-2 border-[var(--state-attention)]')}><i className="size-1.5 rounded-full bg-[var(--state-attention)]" /></span>
  return <span aria-label={DEMO_STEP_STATE.todo.label} className={cn(box, 'border-[1.5px] border-[var(--shell-card-line-strong)]')} />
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
type DemoProps = {
  ticket: string
  /** plain (Theo, 2026-10-24: « simplifie vraiment »): its host says where it stands; no head, no group title for one place */
  plain?: boolean
  /** plain, its host saying nothing of it: one line on top, how many steps passed, and a thin line */
  summary?: boolean
}

type DemoStep = DemoAttempt['steps'][number]

/**
 * A test run, as test tools show one (Theo, 2026-10-19: « il faut vraiment que ce soit pratique ») —
 * TestRail's run, Playwright's steps: at the top, the attempt (a menu), a bar of the steps' colours, the
 * counts; then the steps by where they're played, the one at hand unfolded — what to do, what must show,
 * what the AI saw and its screenshot. ↑ ↓ move from one step to the next.
 */
export default function Demo({ ticket, plain = false, summary = false }: DemoProps): React.JSX.Element {
  const [d, setD] = useState<{ attempts: DemoAttempt[] } | null>(null)
  const [attemptId, setAttemptId] = useState<number | null>(null)
  // Each step folded or unfolded by a click; until then, unfolded only when it failed or is blocked.
  const [opened, setOpened] = useState<Record<number, boolean>>({})
  const [output, setOutput] = useState<Record<number, boolean>>({})
  const [zoom, setZoom] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    const read = (): void => void window.atelier.demo(ticket).then((r) => alive && setD(r))
    read()
    const timer = setInterval(read, 1500)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [ticket])

  const attempts = d?.attempts ?? []
  const a = attempts.find((x) => x.id === attemptId) ?? attempts[0]
  const steps = a?.steps ?? []
  const running = a?.state === 'running' ? steps.find((x) => x.status === 'todo')?.id : undefined
  const step = steps.find((x) => x.id === zoom)

  // Read in a moment: nothing until then, then it fades in (no « reading » line swapped out).
  if (!d) return <></>
  if (!a) return <p className="px-4 py-3 text-body text-muted-foreground">{tr('demo.none')}</p>

  const e = ATTEMPT_STATE[a.state]
  const count = (f: (x: DemoStep) => boolean): number => steps.filter(f).length
  const passed = count((x) => x.status === 'ok')
  const failedOnly = count((x) => x.status === 'failed')
  const waiting = count((x) => x.status === 'todo' || x.status === 'blocked')
  const todo = todoOf(a.todo)
  // The steps by where they're played (Theo, 2026-10-21: « très compact et indigeste »).
  const groups = groupBySurface(steps)
  // Where it stands, in a sentence.
  const said = [
    // Passed with a capture: the AI played it.
    passed && tr(steps.some((x) => x.status === 'ok' && x.screenshot) ? 'demo.v3.passedAi' : 'demo.v3.passed', { count: passed }),
    waiting && tr('demo.v3.waiting', { count: waiting }),
    failedOnly && tr('demo.v3.failed', { count: failedOnly }),
  ].filter(Boolean).join(' · ')

  return (
    <div className="anim-fondu flex min-h-0 flex-1 flex-col">
      {/* Where it stands, as every panel's head (PanelHead): a sentence, one bar, the one thing to do. */}
      {!(plain && attempts.length <= 1) && <PanelHead
        title={said || e.label}
        parts={[
          { n: passed, tone: 'done' },
          { n: failedOnly, tone: 'danger' },
          { n: count((x) => x.status === 'blocked'), tone: 'attention' },
        ]}
        total={steps.length}
        meta={
          <>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-1.5 outline-none hover:text-foreground">
                {tr('demo.attempt', { n: a.attempt })}
                {a.origin && <span>· {tr(`demo.origin.${a.origin}`)}</span>}
                {attempts.length > 1 && <ChevronDown className="size-3" />}
              </DropdownMenuTrigger>
              {attempts.length > 1 && (
                <DropdownMenuContent align="start" className="w-64">
                  {attempts.map((x) => (
                    <DropdownMenuItem key={x.id} onSelect={() => { setAttemptId(x.id); setOpened({}) }}>
                      <StateIcon state={ATTEMPT_STATE[x.state].state} size={11} />
                      <span className="flex-1">{tr('demo.attempt', { n: x.attempt })}</span>
                      <span className="text-small text-muted-foreground">{ATTEMPT_STATE[x.state].label}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              )}
            </DropdownMenu>
            <span>· {e.label}</span>
          </>
        }
      />}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {summary && plain && attempts.length <= 1 && steps.length > 0 && (
          <div className="flex flex-col gap-2 px-3 pt-3 pb-2">
            <p className="text-body text-[var(--reading-foreground)]">
              {tr('demo.summary', { count: passed, total: steps.length })}
              {failedOnly > 0 && <span className="text-state-danger-text"> · {tr('demo.v3.failed', { count: failedOnly })}</span>}
            </p>
            <div className="flex h-[3px] overflow-hidden rounded-full bg-[var(--shell-card-line)]" aria-hidden>
              <i className="block h-full bg-[var(--state-success)]" style={{ width: `${(passed / steps.length) * 100}%` }} />
              <i className="block h-full bg-[var(--state-danger)]" style={{ width: `${(failedOnly / steps.length) * 100}%` }} />
            </div>
          </div>
        )}
        {(a.summary || todo.length > 0) && (
          <div className="border-b border-[var(--bureau-filet)] px-4 py-3 text-body leading-relaxed text-[var(--bureau-ink-muted)]">
            {a.summary && <p className="max-w-[70ch] text-[var(--reading-foreground)]">{a.summary}</p>}
            {todo.length > 0 && (
              <ul className="mt-1 flex flex-col">
                {todo.map((line, i) => (
                  <li key={i} className="flex items-start gap-2 py-0.5">
                    <Circle className="mt-[5px] size-2 shrink-0 text-stroke" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {steps.length === 0 ? (
          <p className="px-4 py-3 text-body text-muted-foreground">{a.state === 'running' ? tr('demo.planning') : tr('demo.none')}</p>
        ) : (
          groups.map((g) => (
            <SurfaceGroup key={g.name} name={g.name} steps={g.steps} running={running} current={g.steps.some((x) => x.status === 'failed' || x.id === running)} bare>
              {g.steps.map((x) => {
                const open = opened[x.id] ?? (x.status === 'failed' || x.status === 'blocked')
                const terminal = /terminal|shell|console/i.test(x.surface)
                const result = x.id === running ? tr('demo.result.running') : x.status === 'todo' ? '' : tr(`demo.result.${x.status}`)
                return (
                  <li key={x.id} className="flex flex-col">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpened({ ...opened, [x.id]: !open })}
                      className="flex w-full min-w-0 items-center gap-3 rounded-control px-3 py-2.5 text-left transition-colors duration-120 hover:bg-shell-hover"
                    >
                      <StepMark status={x.status} running={x.id === running} />
                      <span className={cn('min-w-0 flex-1 text-[15px] leading-6 font-medium text-[var(--strong-foreground)]', !x.title && 'line-clamp-2')}>
                        <Inline text={x.title || g.label(x)} />
                      </span>
                      {result && <span className={cn('shrink-0 text-small', x.status === 'failed' ? 'text-state-danger-text' : 'text-[var(--shell-card-meta)]')}>{result}</span>}
                      <ChevronRight className={cn('size-4 shrink-0 text-[var(--shell-card-meta)] transition-transform duration-120', open && 'rotate-90')} />
                    </button>
                    {open && (
                      <div className="flex flex-col gap-3 pt-0.5 pr-3 pb-4 pl-[42px] text-body leading-[1.55]">
                        {x.title && !plain && (
                          <p className="text-[var(--reading-foreground)]">
                            <Inline text={g.label(x)} />
                          </p>
                        )}
                        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-x-8 gap-y-3">
                          {(x.status !== 'ok' || !x.note) && (
                            <div className="flex flex-col gap-1">
                              <span className="text-small text-[var(--shell-card-meta)]">{tr('demo.toTest.see')}</span>
                              <p className="text-[var(--reading-foreground)]">
                                <Inline text={x.expected} />
                              </p>
                            </div>
                          )}
                          {x.note && (
                            <div className="flex flex-col gap-1">
                              <span className="text-small text-[var(--shell-card-meta)]">{tr('demo.seen')}</span>
                              <p className={cn(x.status === 'failed' ? 'text-state-danger-text' : 'text-[var(--reading-foreground)]')}>{x.note}</p>
                            </div>
                          )}
                        </div>
                        {x.screenshot && (
                          <div className="flex flex-col items-start gap-2">
                            <button type="button" aria-expanded={!!output[x.id]} onClick={() => setOutput({ ...output, [x.id]: !output[x.id] })} className="-ml-1.5 flex h-7 items-center gap-1 rounded-control px-1.5 text-small text-[var(--shell-card-meta)] transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
                              <ChevronRight className={cn('size-3.5 transition-transform duration-120', output[x.id] && 'rotate-90')} />
                              {tr(terminal ? 'demo.showOutput' : 'demo.showCapture')}
                            </button>
                            {output[x.id] && (
                              <button type="button" onClick={() => setZoom(x.id)} title={tr('demo.enlarge')} className="max-h-[240px] w-full max-w-[640px] overflow-y-auto rounded-control text-left">
                                <img src={`atelier://demo/${x.id}?v=${encodeURIComponent(x.ended_at ?? '')}`} alt={tr('demo.screenshotAlt', { n: x.n })} className="w-full object-contain object-top" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </SurfaceGroup>
          ))
        )}
      </div>

      <Dialog open={!!step?.screenshot} onOpenChange={(o) => !o && setZoom(null)}>
        <DialogContent className="max-w-[min(92vw,1200px)] sm:max-w-[min(92vw,1200px)]">
          <DialogHeader className="pr-10">
            <DialogTitle className="truncate">{step ? tr('demo.step', { n: step.n, action: step.action }) : ''}</DialogTitle>
            <DialogDescription className="sr-only">{step?.expected}</DialogDescription>
          </DialogHeader>
          {step && <img src={`atelier://demo/${step.id}?v=${encodeURIComponent(step.ended_at ?? '')}`} alt={tr('demo.screenshotAlt', { n: step.n })} className="max-h-[78vh] w-full object-contain" />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
/**
 * Where a step is played: what the session declared with the scenario (`surface`). A scenario written before it
 * declared one is read from how its steps start (« iOS : … », « Au back-office, … ») — a fallback for those
 * only, it guesses (Theo, 2026-10-21: « solide plutôt que bricolé »).
 */
function surfaceOf(x: Pick<DemoStep, 'action' | 'surface'>): { name: string; rest: string } {
  const labelled = /^\s*([A-Za-zÀ-ÿ][\w À-ÿ.+-]{1,24}?)\s*:\s+(.*)$/s.exec(x.action)
  const prefixed = labelled && !/^(fais|vérifie|ouvrir|appeler)$/i.test(labelled[1]) ? labelled : null
  if (x.surface) {
    // Its own name repeated at the start of the gesture says nothing more.
    const rest = prefixed && prefixed[1].trim().toLowerCase() === x.surface.toLowerCase() ? prefixed[2] : x.action
    return { name: x.surface, rest }
  }
  if (prefixed) return { name: prefixed[1].trim(), rest: prefixed[2] }
  if (/back[- ]?office/i.test(x.action)) return { name: 'Back-office', rest: x.action }
  if (/\bAPI\b|\bPOST\b|\bGET\b|endpoint/i.test(x.action)) return { name: 'API', rest: x.action }
  if (/dashboard/i.test(x.action)) return { name: 'Dashboard', rest: x.action }
  return { name: tr('demo.v3.elsewhere'), rest: x.action }
}

type Surface = { name: string; steps: DemoStep[]; label: (x: DemoStep) => string }
/** The steps grouped by surface, the groups in the order they first come. */
function groupBySurface(steps: DemoStep[]): Surface[] {
  const groups = new Map<string, DemoStep[]>()
  for (const x of steps) {
    const { name } = surfaceOf(x)
    groups.set(name, [...(groups.get(name) ?? []), x])
  }
  // Its gesture without the surface's name before it, starting as a sentence does.
  const label = (x: DemoStep): string => {
    const rest = surfaceOf(x).rest
    return rest.charAt(0).toUpperCase() + rest.slice(1)
  }
  return [...groups.entries()].map(([name, list]) => ({ name, steps: list, label }))
}

/**
 * A surface's steps, under its name and how it stands: open while something there waits on you or fails, folded
 * once all passed.
 */
function SurfaceGroup({ name, steps, running, current, children, bare = false }: { name: string; steps: DemoStep[]; running?: number; /** alone: no title, its steps only */ bare?: boolean; /** it holds the step at hand: the one group open (Theo, 2026-10-21: « indigeste ») */ current: boolean; children: React.ReactNode }): React.JSX.Element {
  const waiting = steps.filter((x) => x.status !== 'ok').length
  const failed = steps.filter((x) => x.status === 'failed').length
  const [open, setOpen] = useState(current || steps.some((x) => x.id === running))
  // The step at hand moves to another surface: its group opens.
  useEffect(() => {
    if (current) setOpen(true)
  }, [current])
  if (bare) return <ol className="flex flex-col py-1">{children}</ol>
  return (
    <section className="flex flex-col pb-1">
      {/* The surface's title, as every group of rows: a mono grey word with where it stands, a chevron that folds it. */}
      <button type="button" onClick={() => setOpen(!open)} className="flex h-9 w-full shrink-0 items-center gap-2 px-4 text-left text-body text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--bureau-ink)]">
        <ChevronRight className={cn('size-3.5 shrink-0 text-[var(--bureau-ink-faint)] transition-transform duration-120', open && 'rotate-90')} />
        <span>{tr('demo.playedIn', { where: name })}</span>
        <span className={cn(failed ? 'text-state-danger-text' : waiting ? 'text-state-attention-text' : 'text-[var(--bureau-ink-faint)]')}>
          · {failed ? tr('demo.v3.failed', { count: failed }) : waiting ? tr('demo.v3.waiting', { count: waiting }) : tr('demo.v3.allPassed', { count: steps.length })}
        </span>
      </button>
      {open && <ol>{children}</ol>}
    </section>
  )
}
