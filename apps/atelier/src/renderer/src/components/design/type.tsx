import { Box, Bug } from '@/components/design/icons'
import { cn } from 'cn'
import { model, type TicketType } from '../../../../shared/templates'

/**
 * A ticket's type: a neutral icon and a word, the same everywhere — list,
 * board, header, creation, ⌘K. "Feature" and "Bug", the template names
 * (`shared/templates.ts`): one vocabulary, no abbreviation. No color — color is
 * reserved for states, and a bug is not an error of the tool. See
 * docs/design/langage.md, « Type d'un ticket ».
 */
export function TypeIcon({ type, className }: { type: TicketType; className?: string }): React.JSX.Element {
  const I = type === 'bug' ? Bug : Box
  return <I className={cn('size-3.5 shrink-0 text-stroke', className)} aria-hidden />
}

export function TicketTypeLabel({ type, className }: { type: TicketType; className?: string }): React.JSX.Element {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 text-small text-muted-foreground', className)}>
      <TypeIcon type={type} />
      {model(type).name}
    </span>
  )
}
