import { Progress } from '@/components/ui/progress'

/** A share of the bar: how many, in which state's colour. */
export type BarPart = { n: number; tone: 'done' | 'active' | 'attention' | 'danger' }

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
}: {
  title: React.ReactNode
  action?: React.ReactNode
  /** the bar, in shares; none: no bar */
  parts?: BarPart[]
  total?: number
  meta?: React.ReactNode
}): React.JSX.Element {
  const counted = parts?.reduce((n, p) => n + (p.tone === 'done' ? p.n : 0), 0) ?? 0
  return (
    <div className="bureau-bandeau flex shrink-0 flex-col gap-2 px-4 py-3">
      <div className="flex min-h-7 items-center gap-2.5">
        <span className="min-w-0 flex-1 text-[13.5px] font-semibold text-default">{title}</span>
        {action}
      </div>
      {parts && total ? (
        <div className="flex items-center gap-3">
          <Progress className="flex-1" parts={parts.map((p) => ({ value: (p.n / total) * 100, tone: p.tone === 'done' ? 'success' : p.tone }))} />
          <span className="shrink-0 text-[12px] font-semibold text-muted tabular-nums">
            {counted}/{total}
          </span>
        </div>
      ) : null}
      {meta && <div className="flex items-center gap-2 text-[12px] text-muted">{meta}</div>}
    </div>
  )
}

