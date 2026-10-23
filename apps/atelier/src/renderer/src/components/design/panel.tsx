import { cn } from 'cn'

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
        <span className="min-w-0 flex-1 text-[13.5px] font-semibold text-[var(--bureau-encre,var(--texte-fort))]">{title}</span>
        {action}
      </div>
      {parts && total ? (
        <div className="flex items-center gap-3">
          <div className="bureau-progres flex h-2.5 flex-1 overflow-hidden">
            {parts.map((p, k) =>
              p.n > 0 ? (
                <span
                  key={k}
                  className={cn('h-full', p.tone === 'done' ? 'bg-[linear-gradient(#a6e98f,#3fb53b_55%,#2c8f28)]' : p.tone === 'active' ? 'bg-[linear-gradient(#a9cff6,#3d84e8_55%,#1d5bc6)]' : p.tone === 'attention' ? 'bg-[linear-gradient(#ffe39a,#f0a21b_55%,#c47c08)]' : 'bg-[linear-gradient(#f6b7ae,#d4472d_55%,#a8251c)]')}
                  style={{ width: `${(p.n / total) * 100}%` }}
                />
              ) : null,
            )}
          </div>
          <span className="shrink-0 text-[12px] font-semibold text-[var(--bureau-encre-douce,inherit)] tabular-nums">
            {counted}/{total}
          </span>
        </div>
      ) : null}
      {steps && steps.length > 0 && <Steps steps={steps} />}
      {meta && <div className="flex items-center gap-2 text-[12px] text-[var(--bureau-encre-douce,inherit)]">{meta}</div>}
    </div>
  )
}

const STEP_FILL: Record<Step['state'], string> = {
  done: 'bg-etat-succes/80',
  active: 'animate-pulse bg-etat-actif',
  attention: 'bg-etat-attention/80',
  danger: 'bg-etat-danger/85',
  todo: 'bg-[#e2e8ef]',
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
                  'truncate text-note',
                  now ? 'font-medium text-[var(--texte-fort)]' : s.state === 'done' ? 'text-muted-foreground' : 'text-muted-foreground/60',
                )}
              >
                {s.label}
              </span>
            </li>
          )
        })}
      </ol>
      <span className="shrink-0 font-mono text-note leading-none text-muted-foreground tabular-nums">
        {done}/{steps.length}
      </span>
    </div>
  )
}

/** A panel's body: the same margins and reading text everywhere. */
export const PANEL_BODY = 'px-4 py-4 text-[14px] leading-[1.6] text-[var(--texte-lecture)]'

/** A row's state, as a list shows it: one small square — green done, blue at work, amber waits, red failed, grey to do. */
export function RowCell({ state, className }: { state: 'done' | 'active' | 'attention' | 'danger' | 'todo'; className?: string }): React.JSX.Element {
  return (
    <span
      className={cn(
        'size-[7px] shrink-0',
        state === 'done' ? 'bg-etat-succes/80' : state === 'danger' ? 'bg-etat-danger/85' : state === 'attention' ? 'bg-etat-attention/80' : state === 'active' ? 'animate-pulse bg-etat-actif' : 'bg-white/[0.16]',
        className,
      )}
    />
  )
}
