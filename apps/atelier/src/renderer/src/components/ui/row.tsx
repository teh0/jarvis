import * as React from "react"
import { cn } from "cn"
import { Pressable } from "@/components/ui/pressable"
import type { LucideIcon } from "@/components/ui/icons"
import "./skin.css"

const HEIGHT = { sm: "h-row-sm", md: "h-row-md", lg: "h-row-lg", xl: "h-row-xl" } as const

/** A phase of a ticket's work, as the phase roles name them. */
export type Phase = "plan" | "implement" | "review" | "demo" | "release"
/** A row's skin, flat as Linear's (2026-11-04): only its second line takes the colour of what waits on you or of the phase at work. */
type RowSkin = "attention" | Phase
const SKIN: Record<RowSkin, string> = {
  attention: "text-warning-text",
  plan: "text-phase-plan",
  implement: "text-phase-implement",
  review: "text-phase-review",
  demo: "text-phase-demo",
  release: "text-phase-release",
}

/**
 * A row's states, said once: lit under the pointer (`bg-hover`); the chosen, the open or the current one on the
 * selection plate (`relief-selected`), flat. Row draws with it; a list whose rows hold what Row
 * can't (a grid of columns, a checkbox, a disclosure of its own) puts it on them, its layout, height and corners its own.
 */
function rowStates(selected = false): string {
  return cn("transition-colors duration-120", selected ? "relief-selected" : "hover:bg-hover")
}

/**
 * The kit's one row of a list, as Discord's channels: radius 8, its states as layers over any ground — hovered,
 * pressed (`bg-hover`, `bg-active`) —, the muted ink turned default under the pointer; the chosen one a plate in the
 * flat plate (`relief-selected`: a step lighter, the strong ink). An optional mark before it (an icon, a disc), its name on one line, or a second small grey line
 * (`sub`, 44 px then), what stands at its right (`trailing`: a count, a dot). Heights: `sm` 32, `md` 34, `lg` 36,
 * `xl` 40 at the normal density — the density classes move them (density.css); its text size and side padding follow
 * the list (`className`). `skin`: its second line in the colour of what waits on you (amber) or of the phase at work —
 * the row itself stays flat, no wash.
 *
 * `variant="rich"`: a recap's row — a large mark (a project's square, a dot), its title at 500 in the default ink over
 * one grey line of `detail`, then what stands at its right; 56 px at least (`min-h-row-rich`), lit under the pointer.
 *
 * `variant="pane"`: a pane's row (a page of settings, a project's documents, its secrets): 40 px at least
 * (`min-h-row-xl`), 44 with a `detail` (`min-h-row-sub`), a 16 px `icon` of its kind in the soft ink, then its content
 * laid out by the page — or, with a `detail`, its title at 500 over that grey line —, `trailing` at its right. `as="div"`
 * for a row that holds its own controls (a checkbox, a button), lit under the pointer all the same.
 */
function Row({
  variant = "list",
  as = "button",
  icon: Icon,
  mark,
  sub,
  detail,
  trailing,
  selected = false,
  size = "md",
  skin,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"button">, "children"> & {
  variant?: "list" | "rich" | "pane"
  /** the pane row's element: a `div` when it holds its own controls */
  as?: "button" | "div"
  /** the pane row's kind */
  icon?: LucideIcon
  mark?: React.ReactNode
  sub?: React.ReactNode
  /** the rich row's grey line under its title */
  detail?: React.ReactNode
  trailing?: React.ReactNode
  selected?: boolean
  size?: keyof typeof HEIGHT
  skin?: RowSkin
  children: React.ReactNode
}): React.JSX.Element {
  if (variant === "pane") {
    const pane = cn("flex w-full min-w-0 items-center gap-3 rounded-control px-3 py-1.5 text-left", detail ? "min-h-row-sub" : "min-h-row-xl", rowStates(selected), className)
    const content = (
      <>
        {Icon && <Icon className={cn("size-4 shrink-0", !selected && "text-muted")} aria-hidden />}
        {mark}
        {detail ? (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-default">{children}</span>
            <span className="block truncate text-xs text-muted">{detail}</span>
          </span>
        ) : (
          children
        )}
        {trailing}
      </>
    )
    if (as === "div")
      return (
        <div data-slot="row" className={pane} {...(props as React.ComponentProps<"div">)}>
          {content}
        </div>
      )
    return (
      <Pressable data-slot="row" aria-current={selected ? "page" : undefined} className={cn(pane, "outline-none focus-visible:bg-hover")} {...props}>
        {content}
      </Pressable>
    )
  }
  if (variant === "rich")
    return (
      <Pressable
        data-slot="row"
        aria-current={selected ? "page" : undefined}
        className={cn("group flex min-h-row-rich w-full min-w-0 items-center gap-3 rounded-control px-2.5 py-2 text-left", rowStates(selected), className)}
        {...props}
      >
        {mark}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium text-default">{children}</span>
          {detail && <span className="truncate text-xs text-muted">{detail}</span>}
        </span>
        {trailing}
      </Pressable>
    )
  return (
    <Pressable
      data-slot="row"
      data-skin={skin}
      aria-current={selected ? "page" : undefined}
      className={cn(
        "flex w-full min-w-0 items-center rounded-control px-2 text-left",
        sub ? "h-row-sub gap-3" : cn(HEIGHT[size], "gap-2.5"),
        rowStates(selected),
        !selected && "text-muted hover:text-default active:bg-active",
        className,
      )}
      {...props}
    >
      {mark && <span className={cn("grid shrink-0 place-items-center [&_svg]:size-4", sub ? "size-8" : "size-5")}>{mark}</span>}
      {sub ? (
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate leading-5">{children}</span>
          <span className={cn("flex min-w-0 items-center gap-1 text-xs font-normal text-faint [&_svg]:size-3 [&_svg]:shrink-0", skin && SKIN[skin])}>{sub}</span>
        </span>
      ) : (
        <span className="min-w-0 flex-1 truncate">{children}</span>
      )}
      {trailing}
    </Pressable>
  )
}

export { Row, rowStates }
