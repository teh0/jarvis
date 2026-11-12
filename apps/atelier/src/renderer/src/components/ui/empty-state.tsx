import * as React from "react"
import { cn } from "cn"
import type { LucideIcon } from "@/components/ui/icons"

/**
 * The kit's one empty state. By default a composition centred in what is left of the pane (Theo: a dense pane puts
 * people off reading): its icon at 32 px in the pale ink, one sentence in grey on a reading measure, the one gesture under it.
 * `mark` in place of the icon: a face drawn at its own size (my mascot on a list with nothing yet).
 * `inline`: a list with nothing yet, or a message, as one grey line at a row's height, its gesture at the right;
 * its side padding follows the list it sits in (`className`).
 */
function EmptyState({
  icon: Icon,
  mark,
  children,
  action,
  inline = false,
  className,
}: {
  icon?: LucideIcon
  mark?: React.ReactNode
  children: React.ReactNode
  action?: React.ReactNode
  inline?: boolean
  className?: string
}): React.JSX.Element {
  if (inline)
    return (
      <div data-slot="empty-state" className={cn("flex min-h-10 items-center gap-3 px-3 py-1.5 text-sm text-muted", className)}>
        <span className="min-w-0 flex-1">{children}</span>
        {action}
      </div>
    )
  return (
    <div data-slot="empty-state" className={cn("flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 py-12 text-center", className)}>
      {mark ?? (Icon && <Icon className="size-8 shrink-0 text-faint" aria-hidden />)}
      <p className="max-w-[44ch] text-sm text-muted">{children}</p>
      {action}
    </div>
  )
}

export { EmptyState }
