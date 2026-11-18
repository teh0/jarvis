import { useEffect, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Circle, X } from '@/components/ui/icons'
import { Inline } from '../question/ask'
import { cn } from 'cn'
import { PanelHead } from '@/components/mission/panelHead'
import { StateIcon, type StateName } from '@/components/ui/state'
import { MediaViewer, type Media } from '@/components/ui/media-viewer'
import { todoOf, type DemoState, type DemoStepStatus } from '../../../../shared/demo'
import { t as tr } from '../../../../shared/i18n'
import { capitalize } from '../../../../shared/format'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { useJustTurned } from './motion'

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
 * A step's mark, round as a checklist's in a task app (Theo, 2026-10-27: the sub-steps
 * must read clearly): a green disc ticked once passed, a red one crossed failed, an amber ring blocked, a blue ring that
 * turns while it's played, an empty ring to play; the tick pops when it passes while on screen.
 */
function StepMark({ status, running = false }: { status: DemoStepStatus; running?: boolean }): React.JSX.Element {
  // Passed while you look: its tick pops (Theo, 2026-11-18: « la vie vient du mouvement »).
  const passed = useJustTurned(status === 'ok')
  const box = 'grid size-4.5 shrink-0 place-items-center rounded-full'
  if (running && status === 'todo') return <span aria-label={tr('demo.result.running')} className={cn(box, 'animate-spin border-2 border-accent border-t-transparent motion-reduce:animate-none')} />
  if (status === 'ok') return <span aria-label={DEMO_STEP_STATE.ok.label} className={cn(box, 'bg-success text-bg-base-low', passed && 'anim-check')}><Check className="size-3" /></span>
  if (status === 'failed') return <span aria-label={DEMO_STEP_STATE.failed.label} className={cn(box, 'bg-danger text-bg-base-low')}><X className="size-3" /></span>
  if (status === 'blocked') return <span aria-label={DEMO_STEP_STATE.blocked.label} className={cn(box, 'border-2 border-warning')}><i className="size-1.5 rounded-full bg-warning" /></span>
  return <span aria-label={DEMO_STEP_STATE.todo.label} className={cn(box, 'border-2 border-active')} />
}

/**
 * A ticket's Demo tab (decision 015): the current attempt as step rows — the
 * state, the action, the expected result, the duration, the screenshot —, then
 * earlier attempts, collapsed. Screenshots come from the database
 * (`atelier://demo/<step>`), and enlarge on click.
 *
 * During the demo, the device stays in its tab alongside: you watch it
 * happen, and you can touch it.
 */
type DemoProps = {
  ticket: string
  /** plain (Theo, 2026-10-24: keep it really simple): its host says where it stands; no head, no group title for one place */
  plain?: boolean
  /** plain, its host saying nothing of it: one line on top, how many steps passed, and a thin line */
  summary?: boolean
}

type DemoStep = DemoAttempt['steps'][number]

/**
 * A test run, as test tools show one (Theo, 2026-10-19: it must be truly practical) —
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
  // Every step's capture, to go through in the viewer from the one clicked.
  const shots = steps.filter((x) => x.screenshot)
  const media: Media[] = shots.map((x) => ({
    kind: 'image',
    src: `atelier://demo/${x.id}?v=${encodeURIComponent(x.ended_at ?? '')}`,
    alt: tr('demo.screenshotAlt', { n: x.n }),
    title: tr('demo.step', { n: x.n, where: surfaceOf(x).name }),
    caption: [x.title, surfaceOf(x).rest].filter(Boolean).join('\n'),
    path: x.screenshot_path || undefined,
  }))
  const shown = shots.findIndex((x) => x.id === zoom)

  // Read in a moment: nothing until then, then it fades in (no 'reading' line swapped out).
  if (!d) return <></>
  if (!a) return <p className="px-4 py-3 text-sm text-muted">{tr('demo.none')}</p>

  const e = ATTEMPT_STATE[a.state]
  const count = (f: (x: DemoStep) => boolean): number => steps.filter(f).length
  const passed = count((x) => x.status === 'ok')
  const failedOnly = count((x) => x.status === 'failed')
  const waiting = count((x) => x.status === 'todo' || x.status === 'blocked')
  const todo = todoOf(a.todo)
  // The steps by where they're played (Theo, 2026-10-21: it was too compact and hard to digest).
  const groups = groupBySurface(steps)
  // Where it stands, in a sentence.
  const said = [
    // Passed with a capture: the AI played it.
    passed && tr(steps.some((x) => x.status === 'ok' && x.screenshot) ? 'demo.v3.passedAi' : 'demo.v3.passed', { count: passed }),
    waiting && tr('demo.v3.waiting', { count: waiting }),
    failedOnly && tr('demo.v3.failed', { count: failedOnly }),
  ].filter(Boolean).join(' · ')

  return (
    <div className="anim-fade flex min-h-0 flex-1 flex-col">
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
              <DropdownMenuTrigger className="flex items-center gap-1.5 outline-none hover:text-default">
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
                      <span className="text-xs text-muted">{ATTEMPT_STATE[x.state].label}</span>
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
            <p className="text-sm text-default">
              {tr('demo.summary', { count: passed, total: steps.length })}
              {failedOnly > 0 && <span className="text-danger-text"> · {tr('demo.v3.failed', { count: failedOnly })}</span>}
            </p>
            <div className="flex h-1 overflow-hidden rounded-full bg-border-normal" aria-hidden>
              <i className="block h-full bg-success" style={{ width: `${(passed / steps.length) * 100}%` }} />
              <i className="block h-full bg-danger" style={{ width: `${(failedOnly / steps.length) * 100}%` }} />
            </div>
          </div>
        )}
        {(a.summary || todo.length > 0) && (
          <div className="border-b border-subtle px-4 py-3 text-sm leading-relaxed text-muted">
            {a.summary && <p className="max-w-[70ch] text-default">{a.summary}</p>}
            {todo.length > 0 && (
              <ul className="mt-1 flex flex-col">
                {todo.map((line, i) => (
                  <li key={i} className="flex items-start gap-2 py-0.5">
                    <Circle className="mt-1.5 size-2 shrink-0 text-faint" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {steps.length === 0 ? (
          <p className="px-4 py-3 text-sm text-muted">{a.state === 'running' ? tr('demo.planning') : tr('demo.none')}</p>
        ) : (
          groups.map((g) => (
            <SurfaceGroup key={g.name} name={g.name} steps={g.steps} running={running} current={g.steps.some((x) => x.status === 'failed' || x.id === running)} bare>
              {g.steps.map((x) => {
                const open = opened[x.id] ?? (x.status === 'failed' || x.status === 'blocked')
                const terminal = /terminal|shell|console/i.test(x.surface)
                const result = x.id === running ? tr('demo.result.running') : x.status === 'todo' ? '' : tr(`demo.result.${x.status}`)
                return (
                  <li key={x.id} className="flex flex-col">
                    <Pressable
                      aria-expanded={open}
                      onClick={() => setOpened({ ...opened, [x.id]: !open })}
                      className="flex w-full min-w-0 items-center gap-3 rounded-control px-3 py-2.5 text-left transition-colors duration-120 hover:bg-hover"
                    >
                      <StepMark status={x.status} running={x.id === running} />
                      <span className={cn('min-w-0 flex-1 text-sm font-medium text-default', !x.title && 'line-clamp-2')}>
                        <Inline text={x.title || g.label(x)} />
                      </span>
                      {result && <span className={cn('shrink-0 text-xs', x.status === 'failed' ? 'text-danger-text' : 'text-subtle')}>{result}</span>}
                      <ChevronRight className={cn('size-4 shrink-0 text-subtle transition-transform duration-120', open && 'rotate-90')} />
                    </Pressable>
                    {open && (
                      <div className="flex flex-col gap-3 pt-0.5 pr-3 pb-4 pl-10.5 text-sm leading-[1.55]">
                        {x.title && !plain && (
                          <p className="text-default">
                            <Inline text={g.label(x)} />
                          </p>
                        )}
                        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-x-8 gap-y-3">
                          {(x.status !== 'ok' || !x.note) && (
                            <div className="flex flex-col gap-1">
                              <span className="text-xs text-subtle">{tr('demo.toTest.see')}</span>
                              <p className="text-default">
                                <Inline text={x.expected} />
                              </p>
                            </div>
                          )}
                          {x.note && (
                            <div className="flex flex-col gap-1">
                              <span className="text-xs text-subtle">{tr('demo.seen')}</span>
                              <p className={cn(x.status === 'failed' ? 'text-danger-text' : 'text-default')}>{x.note}</p>
                            </div>
                          )}
                        </div>
                        {x.screenshot && (
                          <div className="flex flex-col items-start gap-2">
                            <Button variant="quiet" size="xs" type="button" aria-expanded={!!output[x.id]} onClick={() => setOutput({ ...output, [x.id]: !output[x.id] })} className="-ml-1.5 gap-1 px-1.5 font-normal text-subtle has-[>svg]:px-1.5">
                              <ChevronRight className={cn('size-3.5 transition-transform duration-120', output[x.id] && 'rotate-90')} />
                              {tr(terminal ? 'demo.showOutput' : 'demo.showCapture')}
                            </Button>
                            {output[x.id] && (
                              <Pressable onClick={() => setZoom(x.id)} title={tr('demo.enlarge')} className="max-h-60 w-full max-w-thread overflow-y-auto rounded-control text-left">
                                <img src={`atelier://demo/${x.id}?v=${encodeURIComponent(x.ended_at ?? '')}`} alt={tr('demo.screenshotAlt', { n: x.n })} className="w-full object-contain object-top" />
                              </Pressable>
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

      <MediaViewer items={media} index={shown === -1 ? null : shown} onIndex={(k) => setZoom(k === null ? null : (shots[k]?.id ?? null))} />
    </div>
  )
}
/**
 * Where a step is played: what the session declared with the scenario (`surface`). A scenario written before it
 * declared one is read from how its steps start ('iOS: …', 'In the back office, …') — a fallback for those
 * only, it guesses (Theo, 2026-10-21: solid rather than hacked together).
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
/** A demo's steps, one card: the scenes' surface and hairline, a breath around it. */
const STEPS_CARD = 'mx-3 my-2 flex flex-col overflow-hidden rounded-card border border-subtle bg-base-low p-1'
/** The steps grouped by surface, the groups in the order they first come. */
function groupBySurface(steps: DemoStep[]): Surface[] {
  const groups = new Map<string, DemoStep[]>()
  for (const x of steps) {
    const { name } = surfaceOf(x)
    groups.set(name, [...(groups.get(name) ?? []), x])
  }
  // Its gesture without the surface's name before it, starting as a sentence does.
  const label = (x: DemoStep): string => capitalize(surfaceOf(x).rest)
  return [...groups.entries()].map(([name, list]) => ({ name, steps: list, label }))
}

/**
 * A surface's steps, under its name and how it stands: open while something there waits on you or fails, folded
 * once all passed.
 */
function SurfaceGroup({ name, steps, running, current, children, bare = false }: { name: string; steps: DemoStep[]; running?: number; /** alone: no title, its steps only */ bare?: boolean; /** it holds the step at hand: the one group open (Theo, 2026-10-21: all open was hard to digest) */ current: boolean; children: React.ReactNode }): React.JSX.Element {
  const waiting = steps.filter((x) => x.status !== 'ok').length
  const failed = steps.filter((x) => x.status === 'failed').length
  const [open, setOpen] = useState(current || steps.some((x) => x.id === running))
  // The step at hand moves to another surface: its group opens.
  useEffect(() => {
    if (current) setOpen(true)
  }, [current])
  // Its steps as one card, the scenes' (ui/scene.css): the checklist reads as one thing.
  if (bare) return <ol className={STEPS_CARD}>{children}</ol>
  return (
    <section className="flex flex-col pb-1">
      {/* The surface's title, as every group of rows: a mono grey word with where it stands, a chevron that folds it. */}
      <Pressable onClick={() => setOpen(!open)} className="flex h-9 w-full shrink-0 items-center gap-2 px-4 text-left text-sm text-muted transition-colors duration-120 hover:text-default">
        <ChevronRight className={cn('size-3.5 shrink-0 text-faint transition-transform duration-120', open && 'rotate-90')} />
        <span>{tr('demo.playedIn', { where: name })}</span>
        <span className={cn(failed ? 'text-danger-text' : waiting ? 'text-warning-text' : 'text-faint')}>
          · {failed ? tr('demo.v3.failed', { count: failed }) : waiting ? tr('demo.v3.waiting', { count: waiting }) : tr('demo.v3.allPassed', { count: steps.length })}
        </span>
      </Pressable>
      {open && <ol className={STEPS_CARD}>{children}</ol>}
    </section>
  )
}
