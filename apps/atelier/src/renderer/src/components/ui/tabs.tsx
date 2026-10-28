import * as React from "react"
import { cn } from "cn"
import { Pressable } from "@/components/ui/pressable"

/** One tab: its id, its word, an optional icon before it and a count after it (nothing at zero). */
export type Tab<T extends string> = { id: T; name: string; icon?: React.ReactNode; count?: number }

/**
 * The kit's one set of tabs, as Discord's (its Friends page: 'Online · All · Pending'): plain words in a row,
 * no track around them; the chosen one a plate in the logo's relief (`relief-selected`), the others grey and lit under the pointer. For a
 * panel's views (`role="tab"`) and for a choice among a few values (`role="radio"`: the language, a filter). A bar
 * that holds them (a rule under it, a way back before them) belongs to the screen, not to the tabs.
 */
function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  role = "tab",
  className,
}: {
  tabs: Tab<T>[]
  value: T | null
  onChange: (id: T) => void
  label: string
  role?: "tab" | "radio"
  className?: string
}): React.JSX.Element {
  return (
    <div
      role={role === "tab" ? "tablist" : "radiogroup"}
      aria-label={label}
      data-slot="tabs"
      className={cn("flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]", className)}
    >
      {tabs.map((x) => {
        const on = value === x.id
        return (
          <Pressable
            key={x.id}
            role={role}
            {...(role === "tab" ? { "aria-selected": on } : { "aria-checked": on })}
            onClick={() => onChange(x.id)}
            className={cn(
              "flex h-8 shrink-0 items-center gap-1.5 rounded-sm px-2.5 text-body font-medium whitespace-nowrap transition-colors duration-120 [&_svg]:size-3.5 [&_svg]:shrink-0",
              on ? "relief-selected active:shadow-none" : "text-muted hover:bg-hover hover:text-default",
            )}
          >
            {x.icon}
            {x.name}
            {x.count !== undefined && x.count > 0 && <span className="text-small font-normal text-subtle tabular-nums">{x.count}</span>}
          </Pressable>
        )
      })}
    </div>
  )
}

export { Tabs }
