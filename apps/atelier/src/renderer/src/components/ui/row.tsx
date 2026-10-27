import * as React from "react"
import { cn } from "cn"
import { Pressable } from "@/components/ui/pressable"

const HEIGHT = { sm: "h-row-sm", md: "h-row-md", lg: "h-row-lg", xl: "h-row-xl" } as const

/**
 * The kit's one row of a list, as Discord's channels: radius 8, its states as layers over any ground — hovered,
 * pressed, selected (`bg-hover`, `bg-active`, `bg-selected`) —, the muted ink turned default under the pointer and
 * when chosen. An optional mark before it (an icon, a disc), its name on one line, or a second small grey line
 * (`sub`, 44 px then), what stands at its right (`trailing`: a count, a dot). Heights: `sm` 32, `md` 34, `lg` 36,
 * `xl` 40 at the normal density — the density classes move them (density.css); its text size and side padding follow
 * the list (`className`).
 */
function Row({
  mark,
  sub,
  trailing,
  selected = false,
  size = "md",
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"button">, "children"> & {
  mark?: React.ReactNode
  sub?: React.ReactNode
  trailing?: React.ReactNode
  selected?: boolean
  size?: keyof typeof HEIGHT
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Pressable
      data-slot="row"
      aria-current={selected ? "page" : undefined}
      className={cn(
        "flex w-full min-w-0 items-center rounded-control px-2 text-left transition-colors duration-120",
        sub ? "h-row-sub gap-3" : cn(HEIGHT[size], "gap-2.5"),
        selected ? "bg-selected text-default" : "text-muted hover:bg-hover hover:text-default active:bg-active",
        className,
      )}
      {...props}
    >
      {mark && <span className={cn("grid shrink-0 place-items-center [&_svg]:size-4", sub ? "size-8" : "size-5")}>{mark}</span>}
      {sub ? (
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate leading-5">{children}</span>
          <span className="flex min-w-0 items-center gap-1 text-small font-normal text-faint [&_svg]:size-3 [&_svg]:shrink-0">{sub}</span>
        </span>
      ) : (
        <span className="min-w-0 flex-1 truncate">{children}</span>
      )}
      {trailing}
    </Pressable>
  )
}

export { Row }
