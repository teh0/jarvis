import * as React from "react"
import { cn } from "cn"
import { ChevronRight, type LucideIcon } from "@/components/ui/icons"

/**
 * The kit's title over a group (a recap's section, a pane's breakdown, a page of the installer): its words at 15 px
 * and 600 in the default ink, how many after them in grey mono (nothing at zero; '3/8' too), the section's gesture
 * at the right. Never small capitals with a dash: those are the side column's categories alone.
 */
function SectionHeader({
  children,
  count,
  action,
  className,
}: {
  children: React.ReactNode
  count?: number | string
  action?: React.ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <h3 data-slot="section-header" className={cn("flex items-baseline gap-2 px-1 heading-md text-default", className)}>
      {children}
      {(typeof count === "string" || (count !== undefined && count > 0)) && <span className="font-mono text-xs font-normal text-muted tabular-nums">{count}</span>}
      {action && <span className="ml-auto flex shrink-0 items-center gap-2 self-center">{action}</span>}
    </h3>
  )
}

/**
 * The kit's head of a page or a pane: a bar of 40 px on its rule — its icon, its name at 600 in the default ink, what
 * stands at its right ('Review the foundation'). The lead, when given, is the bar's tooltip: the page says what it
 * holds by what it shows.
 *
 * `size="shell"`: the main area's head, 44 px, a breadcrumb as Linear's — its `sub` in grey (the project), a chevron,
 * its `mark` at 16 px (any node: the Jarvis mark, an app's icon), its name.
 */
function PageHeader({
  size = "pane",
  icon: Icon,
  mark,
  title,
  sub,
  lead,
  right,
  className,
}: {
  size?: "pane" | "shell"
  icon?: LucideIcon
  /** the shell head's mark, 20 px */
  mark?: React.ReactNode
  title: React.ReactNode
  /** the shell head's grey words after a hairline */
  sub?: React.ReactNode
  /** one grey line of what the page holds: said on hover */
  lead?: React.ReactNode
  /** the page's action, right of the title */
  right?: React.ReactNode
  className?: string
}): React.JSX.Element {
  if (size === "shell")
    return (
      <header data-slot="page-header" className={cn("flex h-11 shrink-0 items-center gap-2 border-b border-region px-4 select-none", className)} title={typeof lead === "string" ? lead : undefined}>
        {/* A breadcrumb, as Linear's: where it is (the project) in grey, a chevron, then the page. */}
        {sub && (
          <>
            <span className="truncate text-sm text-muted">{sub}</span>
            <ChevronRight aria-hidden className="size-3.5 shrink-0 text-faint" />
          </>
        )}
        {mark && <span className="grid size-4 shrink-0 place-items-center text-muted [&_svg]:size-4">{mark}</span>}
        <h1 className="truncate text-sm font-medium text-strong">{title}</h1>
        {right && <span className="ml-auto flex shrink-0 items-center gap-2">{right}</span>}
      </header>
    )
  return (
    <header data-slot="page-header" className={cn("flex h-10 shrink-0 items-center gap-2 border-b border-subtle px-4", className)} title={typeof lead === "string" ? lead : undefined}>
      {Icon && <Icon className="size-3.5 shrink-0 text-muted" aria-hidden />}
      <h2 className="min-w-0 flex-1 truncate heading-sm text-default">{title}</h2>
      {right && <span className="flex shrink-0 items-center gap-2 [&_[data-slot=button]]:h-7 [&_[data-slot=button]]:px-2.5 [&_[data-slot=button]]:text-xs">{right}</span>}
    </header>
  )
}

export { SectionHeader, PageHeader }
