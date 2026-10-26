import { cn } from 'cn'
import { StateIcon } from './state'

/** A share of the bar: how many, in which state's colour. */
export type BarPart = { n: number; tone: 'done' | 'active' | 'attention' | 'danger' }

/** A named stage of a few (a release's): its word, and where it stands. */
export type Step = { key: string; label: string; state: 'done' | 'active' | 'attention' | 'danger' | 'todo' }

/**
 * The head of every side panel — Démo, Plan, Ticket, Modifs (Theo, 2026-10-21: « uniformiser la structure et la
 * hiérarchie d'info, ramener une cohérence visuelle »): where it stands in one sentence with its state, the one
 * action of the moment on its right; under it, one thin bar and its count; under that, what's secondary, small.
 * No state icon in it (Theo, 2026-10-21: « ambigu, le bloc vert »): the sentence and the bar say where it stands.
 */
export function PanelHead({
  title,
  action,
  parts,
  total,
  meta,
  steps,
}: {
  title: React.ReactNode
  action?: React.ReactNode
  /** the bar, in shares; none: no bar */
  parts?: BarPart[]
  total?: number
  meta?: React.ReactNode
  /** a few named stages, in place of the bar: one segment each, its word under it */
  steps?: Step[]
}): React.JSX.Element {
  const counted = parts?.reduce((n, p) => n + (p.tone === 'done' ? p.n : 0), 0) ?? 0
  return (
    <div className="bureau-bandeau flex shrink-0 flex-col gap-2 px-4 py-3">
      <div className="flex min-h-7 items-center gap-2.5">
        <span className="min-w-0 flex-1 text-[13.5px] font-semibold text-[var(--bureau-ink,var(--strong-foreground))]">{title}</span>
        {action}
      </div>
      {parts && total ? (
        <div className="flex items-center gap-3">
          <div className="bureau-progres flex h-2.5 flex-1 overflow-hidden">
            {parts.map((p, k) =>
              p.n > 0 ? (
                <span
                  key={k}
                  className={cn('h-full', p.tone === 'done' ? 'bg-[image:var(--bureau-brillant-succes)]' : p.tone === 'active' ? 'bg-[image:var(--bureau-brillant-actif)]' : p.tone === 'attention' ? 'bg-[image:var(--bureau-brillant-attention)]' : 'bg-[image:var(--bureau-brillant-danger)]')}
                  style={{ width: `${(p.n / total) * 100}%` }}
                />
              ) : null,
            )}
          </div>
          <span className="shrink-0 text-[12px] font-semibold text-[var(--bureau-ink-muted,inherit)] tabular-nums">
            {counted}/{total}
          </span>
        </div>
      ) : null}
      {steps && steps.length > 0 && <Steps steps={steps} />}
      {meta && <div className="flex items-center gap-2 text-[12px] text-[var(--bureau-ink-muted,inherit)]">{meta}</div>}
    </div>
  )
}

const STEP_FILL: Record<Step['state'], string> = {
  done: 'bg-state-success/80',
  active: 'animate-pulse bg-state-active',
  attention: 'bg-state-attention/80',
  danger: 'bg-state-danger/85',
  todo: 'bg-[var(--bureau-etape-vide)]',
}

/**
 * A few named stages as one bar cut in segments, each word under its own (Theo, 2026-10-21, on a
 * release: « on ne voit pas bien les différentes étapes, c'est une barre continue »). The stage at
 * work reads brighter; a word too long for its segment is cut, whole on hover.
 */
function Steps({ steps }: { steps: Step[] }): React.JSX.Element {
  const done = steps.filter((s) => s.state === 'done').length
  return (
    <div className="flex items-start gap-3">
      <ol className="flex min-w-0 flex-1 gap-1">
        {steps.map((s) => {
          const now = s.state === 'active' || s.state === 'attention' || s.state === 'danger'
          return (
            <li key={s.key} className="flex min-w-0 flex-1 flex-col gap-1.5" title={s.label} aria-current={now ? 'step' : undefined}>
              <span className={cn('h-1.5', STEP_FILL[s.state])} />
              <span
                className={cn(
                  'truncate text-small',
                  now ? 'font-medium text-[var(--strong-foreground)]' : s.state === 'done' ? 'text-muted-foreground' : 'text-muted-foreground/60',
                )}
              >
                {s.label}
              </span>
            </li>
          )
        })}
      </ol>
      <span className="shrink-0 font-mono text-small leading-none text-muted-foreground tabular-nums">
        {done}/{steps.length}
      </span>
    </div>
  )
}

/** A row's state, as a list shows it: the bureau's jewel — ✓ done, ▶ at work, ! waits, × failed, hollow to do. */
export function RowCell({ state, className }: { state: 'done' | 'active' | 'attention' | 'danger' | 'todo'; className?: string }): React.JSX.Element {
  const name = state === 'done' ? 'done' : state === 'active' ? 'active' : state === 'attention' ? 'waitingOnYou' : state === 'danger' ? 'error' : 'todo'
  return <StateIcon state={name} size={14} className={className} />
}
