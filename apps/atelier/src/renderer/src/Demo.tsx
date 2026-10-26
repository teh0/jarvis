import { useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, Circle } from '@/components/design/icons'
import { Inline } from './AskView'
import { cn } from 'cn'
import { PanelHead } from '@/components/design/panel'
import { StateIcon, type StateName } from '@/components/design/state'
import { CheckBox, type CheckState } from '@/components/design/checkList'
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
 * A step's mark in a list: the box every list of a ticket draws (`CheckBox`, Theo, 2026-10-26: « pas obligé
 * d'utiliser l'icône de la grille verte 3 × 3, une case cochée ferait l'affaire ») — ticked green passed, a red cross
 * failed, amber blocked, a blue square that breathes while it's the one at hand, hollow to do.
 */
const STEP_BOX: Record<DemoStepStatus, CheckState> = { todo: 'todo', ok: 'done', failed: 'failed', blocked: 'blocked' }
function StepCell({ status, running = false, className }: { status: DemoStepStatus; running?: boolean; className?: string }): React.JSX.Element {
  return (
    <span aria-label={DEMO_STEP_STATE[status].label} className={cn('shrink-0', className)}>
      <CheckBox state={running && status === 'todo' ? 'running' : STEP_BOX[status]} />
    </span>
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
type DemoProps = {
  ticket: string
  /** plain (Theo, 2026-10-24: « simplifie vraiment »): its host says where it stands; no head, no group title for one place */
  plain?: boolean
}

type DemoStep = DemoAttempt['steps'][number]

/**
 * A test run, as test tools show one (Theo, 2026-10-19: « il faut vraiment que ce soit pratique ») —
 * TestRail's run, Playwright's steps: at the top, the attempt (a menu), a bar of the steps' colours, the
 * counts; then the steps by where they're played, the one at hand unfolded — what to do, what must show,
 * what the AI saw and its screenshot. ↑ ↓ move from one step to the next.
 */
export default function Demo({ ticket, plain = false }: DemoProps): React.JSX.Element {
  const [d, setD] = useState<{ attempts: DemoAttempt[] } | null>(null)
  const [attemptId, setAttemptId] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [zoom, setZoom] = useState(false)
  // The step at hand unfolds in place; a click on it folds it back.
  const [opened, setOpened] = useState(true)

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
  // In the order they're shown: by surface.
  const shown = groupBySurface(steps).flatMap((g) => g.steps)
  const running = a?.state === 'running' ? steps.find((x) => x.status === 'todo')?.id : undefined
  const step = steps.find((x) => x.id === selected) ?? steps.find((x) => x.id === running) ?? steps.find((x) => x.status === 'failed') ?? steps.find((x) => x.status === 'todo') ?? steps[0]

  const go = (delta: number): void => {
    const list = shown.length ? shown : steps
    const i = list.findIndex((x) => x.id === step?.id)
    const next = list[Math.min(list.length - 1, Math.max(0, i + delta))]
    if (next) setSelected(next.id)
  }
  // The keyboard, as a test runner's: ↑ ↓ to move — inside the panel only, once you've clicked in it: never the
  // whole window's arrows (the conversation beside it scrolls).
  const onKey = (e: React.KeyboardEvent): void => {
    const typing = (e.target as HTMLElement | null)?.closest?.('textarea, input, [contenteditable="true"]')
    if (typing) return
    if (e.key === 'ArrowDown') { e.preventDefault(); go(1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); go(-1) }
  }

  // Read in a moment: nothing until then, then it fades in (no « reading » line swapped out).
  if (!d) return <></>
  if (!a) return <p className="px-4 py-3 text-body text-muted-foreground">{tr('demo.none')}</p>

  const e = ATTEMPT_STATE[a.state]
  const count = (f: (x: DemoStep) => boolean): number => steps.filter(f).length
  const passed = count((x) => x.status === 'ok')
  const failedOnly = count((x) => x.status === 'failed')
  const waiting = count((x) => x.status === 'todo' || x.status === 'blocked')
  const todo = todoOf(a.todo)
  // The steps by where they're played (Theo, 2026-10-21: « très compact et indigeste »), each numbered once.
  const groups = groupBySurface(steps)
  const numberOf = new Map(groups.flatMap((g) => g.steps).map((x, i) => [x.id, i + 1]))
  // Where it stands, in a sentence.
  const said = [
    // Passed with a capture: the AI played it.
    passed && tr(steps.some((x) => x.status === 'ok' && x.screenshot) ? 'demo.v3.passedAi' : 'demo.v3.passed', { count: passed }),
    waiting && tr('demo.v3.waiting', { count: waiting }),
    failedOnly && tr('demo.v3.failed', { count: failedOnly }),
  ].filter(Boolean).join(' · ')

  return (
    <div tabIndex={-1} onKeyDown={onKey} className="anim-fondu flex min-h-0 flex-1 flex-col outline-none">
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
                    <DropdownMenuItem key={x.id} onSelect={() => { setAttemptId(x.id); setSelected(null) }}>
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
            <SurfaceGroup key={g.name} name={g.name} steps={g.steps} running={running} current={g.steps.some((x) => x.id === step?.id)} bare>
              {g.steps.map((x) =>
                x.id === step?.id && opened ? (
                  <li key={x.id} className="mx-2 my-1 rounded-[var(--bureau-r-controle)] bg-[image:var(--bureau-liste-choisie)] px-3 py-3">
                    <button type="button" onClick={() => setOpened(false)} className="flex w-full items-start gap-3 text-left">
                      <StepCell status={x.status} running={x.id === running} className="mt-[3px]" />
                      <span className="w-5 shrink-0 font-mono text-small text-[var(--bureau-ink-faint)] tabular-nums">{numberOf.get(x.id)}.</span>
                      <span className="min-w-0 flex-1 text-reading leading-snug font-medium text-[var(--strong-foreground)]">
                        <Inline text={x.title || g.label(x)} />
                      </span>
                    </button>
                    <div className="flex flex-col gap-3 pt-2.5 pl-[42px] text-body leading-[1.55]">
                      {x.title && !plain && (
                        <div className="flex flex-col gap-1">
                          <span className="font-mono text-small text-[var(--bureau-ink-faint)]">{tr('demo.toTest.do')}</span>
                          <p className="text-[var(--reading-foreground)]">
                            <Inline text={g.label(x)} />
                          </p>
                        </div>
                      )}
                      <div className="flex flex-col gap-1">
                        <span className="font-mono text-small text-[var(--bureau-ink-faint)]">{tr('demo.toTest.see')}</span>
                        <p className="text-[var(--reading-foreground)]">
                          <Inline text={x.expected} />
                        </p>
                      </div>
                      {x.note && (
                        <div className="flex flex-col gap-1">
                          <span className="font-mono text-small text-[var(--bureau-ink-faint)]">{tr('demo.seen')}</span>
                          <p className={cn('text-body leading-relaxed', x.status === 'failed' ? 'text-state-danger-text' : 'text-[var(--reading-foreground)]')}>{x.note}</p>
                        </div>
                      )}
                      {x.screenshot && (
                        <button type="button" onClick={() => setZoom(true)} className="self-start rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)] bg-[var(--bureau-creux)] p-1 transition-colors duration-120 hover:border-[var(--bureau-filet-fort)]" title={tr('demo.enlarge')}>
                          <img src={`atelier://demo/${x.id}?v=${encodeURIComponent(x.ended_at ?? '')}`} alt={tr('demo.screenshotAlt', { n: x.n })} className="max-h-[300px] w-auto object-contain" />
                        </button>
                      )}
                    </div>
                  </li>
                ) : (
                  <li key={x.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(x.id)
                        setOpened(true)
                      }}
                      className="bureau-rang flex w-full items-start gap-3 px-4 py-2 text-left"
                    >
                      <StepCell status={x.status} running={x.id === running} className="mt-[3px]" />
                      <span className="w-5 shrink-0 pt-px font-mono text-small text-[var(--bureau-ink-faint)] tabular-nums">{numberOf.get(x.id)}.</span>
                      {/* Its name; a step written before names has its gesture, cut to two lines. */}
                      <span className={cn('min-w-0 flex-1 text-body leading-[1.5]', !x.title && 'line-clamp-2', x.status === 'ok' ? 'text-[var(--bureau-ink-muted)]' : 'text-[var(--reading-foreground)]')}>
                        <Inline text={x.title || g.label(x)} />
                      </span>
                    </button>
                  </li>
                ),
              )}
            </SurfaceGroup>
          ))
        )}
      </div>

      <Dialog open={zoom && !!step?.screenshot} onOpenChange={(o) => !o && setZoom(false)}>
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
  if (bare) return <ol className="py-1.5">{children}</ol>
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
