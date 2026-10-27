import { cn } from 'cn'
import type { LucideIcon } from '@/components/design/icons'

/**
 * One row of a pane's list, 40 px (langage.md, « Aucun filet dans une liste »): a 16 px icon of its kind in the soft
 * ink when it has one, its words, what stands at its right. Lit under the pointer; chosen on the lifted surface.
 */
export const PANE_ROW = 'bureau-rang flex h-10 w-full min-w-0 items-center gap-3 rounded-sm px-3 text-left outline-none focus-visible:bg-hover'

/** The icon of a row's kind: 16 px in the soft ink, turned plain when the row is chosen. */
export function RowIcon({ icon: Icon, className }: { icon: LucideIcon; className?: string }): React.JSX.Element {
  return <Icon className={cn('size-4 shrink-0 text-muted', className)} aria-hidden />
}
