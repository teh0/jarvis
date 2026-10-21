import { cn } from 'cn'
import type { StateName } from './state'

/** A share of the bar: how many, in which state's colour. */
export type BarPart = { n: number; tone: 'done' | 'active' | 'attention' | 'danger' }

/**
 * The head of every side panel — Démo, Plan, Ticket, Modifs (Theo, 2026-10-21: « uniformiser la structure et la
 * hiérarchie d'info, ramener une cohérence visuelle »): where it stands in one sentence with its state, the one
 * action of the moment on its right; under it, one thin bar and its count; under that, what's secondary, small.
 * No state icon in it (Theo, 2026-10-21: « ambigu, le bloc vert ») — the sentence and the bar say where it stands;
 * `state` is kept for what reads the panel, not drawn.
 */
export function PanelHead({
  state: _state,
  title,
  action,
  parts,
  total,
  meta,
}: {
  state: StateName
  title: React.ReactNode
  action?: React.ReactNode
  /** the bar, in shares; none: no bar */
  parts?: BarPart[]
  total?: number
  meta?: React.ReactNode
}): React.JSX.Element {
  const counted = parts?.reduce((n, p) => n + (p.tone === 'done' ? p.n : 0), 0) ?? 0
  return (
    <div className="flex shrink-0 flex-col gap-2.5 border-b px-4 py-3.5">
      <div className="flex min-h-7 items-center gap-2.5">
        <span className="min-w-0 flex-1 text-ui font-medium text-[var(--texte-fort)]">{title}</span>
        {action}
      </div>
      {parts && total ? (
        <div className="flex items-center gap-3">
          <div className="flex h-1.5 flex-1 overflow-hidden bg-white/[0.08]">
            {parts.map((p, k) =>
              p.n > 0 ? (
                <span
                  key={k}
                  className={cn('h-full', p.tone === 'done' ? 'bg-etat-succes/80' : p.tone === 'active' ? 'bg-etat-actif/80' : p.tone === 'attention' ? 'bg-etat-attention/80' : 'bg-etat-danger/85')}
                  style={{ width: `${(p.n / total) * 100}%` }}
                />
              ) : null,
            )}
          </div>
          <span className="shrink-0 font-mono text-note text-muted-foreground tabular-nums">
            {counted}/{total}
          </span>
        </div>
      ) : null}
      {meta && <div className="flex items-center gap-2 text-note text-muted-foreground">{meta}</div>}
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
