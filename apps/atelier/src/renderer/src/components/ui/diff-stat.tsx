import { cn } from 'cn'
import { diffCells } from '../../../../shared/prCard'

/** '+412 −187': the lines added in green, those taken away in red, in mono, each with its sign. */
export function DiffCount({ plus, minus, className }: { plus: number; minus: number; className?: string }): React.JSX.Element {
  return (
    <span className={cn('shrink-0 font-mono text-xs tabular-nums', className)}>
      <span className="text-success-text">+{plus}</span> <span className="text-danger-text">−{minus}</span>
    </span>
  )
}

/**
 * The small bar of a change, as GitHub's — cells, as the app's (shared/prCard.ts, `diffCells`): green for the lines
 * added, red for those taken away, by their share, the empty ones faint. Said in words to a screen reader by the count
 * beside it, never alone.
 */
export function DiffBar({ plus, minus, cells = 10, className }: { plus: number; minus: number; cells?: number; className?: string }): React.JSX.Element {
  const d = diffCells(plus, minus, cells)
  return (
    <span aria-hidden className={cn('flex shrink-0 items-center gap-0.5', className)}>
      {Array.from({ length: cells }, (_, k) => (
        <i key={k} className={cn('size-2.5 rounded-cell', k < d.plus ? 'bg-success' : k < d.plus + d.minus ? 'bg-danger' : 'bg-border-subtle')} />
      ))}
    </span>
  )
}

/** A change weighed: its bar, its count, then what it touched ('23 fichiers'), in grey. */
export function DiffStat({ plus, minus, files, className }: { plus: number; minus: number; files?: string; className?: string }): React.JSX.Element {
  return (
    <span className={cn('flex min-w-0 items-center gap-2', className)}>
      <DiffBar plus={plus} minus={minus} />
      <DiffCount plus={plus} minus={minus} />
      {files && <span className="min-w-0 truncate text-xs text-muted">· {files}</span>}
    </span>
  )
}
