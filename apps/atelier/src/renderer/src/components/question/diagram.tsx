// A preview of a choice of architecture: its layers as boxes holding boxes, and which depends on which.
import { cn } from 'cn'
import { DIAGRAM_ARROWS, type Diagram } from '../../../../shared/questionPreviews.mjs'
import { t, type MessageKey } from '../../../../shared/i18n'

/**
 * How an architecture lays out its code (`questionPreviews.mjs`, `architecture/…`): each box its word, the one everything
 * depends on in the accent, an arrow between two boxes for the way a dependency goes. Still: nothing moves.
 */
export function DiagramPreview({ diagram, className }: { diagram: Diagram; className?: string }): React.JSX.Element {
  return (
    <div className={cn('flex flex-col gap-2', className)} aria-hidden>
      <Node d={diagram} depth={0} />
    </div>
  )
}

const word = (w: string): string => t(`questionCard.layer.${w}` as MessageKey)

function Node({ d, depth }: { d: Diagram; depth: number }): React.JSX.Element {
  if (typeof d === 'string') {
    if (DIAGRAM_ARROWS.includes(d)) return <span className="self-center text-sm text-muted">{d}</span>
    const core = d.endsWith('*')
    return (
      <span className={cn('flex min-h-8 min-w-0 flex-1 items-center justify-center rounded-control border px-1.5 py-1.5 text-center text-xs break-words', core ? 'border-accent bg-accent/15 font-medium text-default' : 'border-muted bg-input text-subtle')}>
        {word(core ? d.slice(0, -1) : d)}
      </span>
    )
  }
  const inner = (
    <div className={cn('flex gap-1.5', d.col ? 'flex-col' : 'flex-row items-stretch')}>
      {(d.in ?? []).map((c, k) => (
        <Node key={k} d={c} depth={depth + 1} />
      ))}
    </div>
  )
  if (!d.box) return inner
  return (
    <div className={cn('flex min-w-0 flex-1 flex-col gap-1.5 rounded-card border border-subtle p-2', depth % 2 === 0 ? 'bg-base-lower' : 'bg-surface-high')}>
      <span className="text-xs font-medium text-muted">{word(d.box)}</span>
      {inner}
    </div>
  )
}
