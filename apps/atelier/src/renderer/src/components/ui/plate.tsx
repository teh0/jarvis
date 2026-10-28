import { cn } from 'cn'

/**
 * A tile in the logo's relief (components/ui/jarvis-mark.tsx): a project's square, the rail's '+'. Its size, corner and
 * ground are the caller's; the relief is drawn over what fills it, a picture included. `selected`: lifted a little
 * higher (the project on screen).
 */
export function Plate({ selected = false, className, ...props }: React.ComponentProps<'span'> & { selected?: boolean }): React.JSX.Element {
  return <span data-slot="plate" data-selected={selected || undefined} className={cn('relief-over grid shrink-0 place-items-center', className)} {...props} />
}
