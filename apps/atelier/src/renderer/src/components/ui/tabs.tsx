import * as React from "react"
import { useLayoutEffect, useRef } from "react"
import { cn } from "cn"
import { Pressable } from "@/components/ui/pressable"
import "./tabs.css"

/** One tab: its id, its word, an optional icon before it and a count after it (nothing at zero). */
export type Tab<T extends string> = { id: T; name: string; icon?: React.ReactNode; count?: number }

/**
 * The kit's one set of tabs, as Discord's (its Friends page: 'Online · All · Pending'): plain words in a row,
 * no track around them; the chosen one on a flat plate a step lighter (`relief-selected`), the others grey and lit under the pointer. For a
 * panel's views (`role="tab"`) and for a choice among a few values (`role="radio"`: the language, a filter). A bar
 * that holds them (a rule under it, a way back before them) belongs to the screen, not to the tabs. `glide`: the plate is
 * one, sliding from the tab left to the one chosen (a store's segments, the Catalogue) — still under reduced motion.
 */
function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  role = "tab",
  glide = false,
  className,
}: {
  tabs: Tab<T>[]
  value: T | null
  onChange: (id: T) => void
  label: string
  role?: "tab" | "radio"
  glide?: boolean
  className?: string
}): React.JSX.Element {
  const plate = useGlide(glide, value)
  return (
    <div
      ref={plate.bar}
      role={role === "tab" ? "tablist" : "radiogroup"}
      aria-label={label}
      data-slot="tabs"
      className={cn("flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]", glide && "relative isolate", className)}
    >
      {glide && <span ref={plate.plate} data-slot="tabs-plate" aria-hidden className="tabs-plate" />}
      {tabs.map((x) => {
        const on = value === x.id
        return (
          <Pressable
            key={x.id}
            role={role}
            {...(role === "tab" ? { "aria-selected": on } : { "aria-checked": on })}
            onClick={() => onChange(x.id)}
            className={cn(
              "flex h-7 shrink-0 items-center gap-1.5 rounded-control px-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-120 [&_svg]:size-3.5 [&_svg]:shrink-0",
              on ? (glide ? "text-strong" : "relief-selected") : "text-muted hover:bg-hover hover:text-default",
            )}
          >
            {x.icon}
            {x.name}
            {x.count !== undefined && x.count > 0 && <span className="text-xs font-normal text-subtle tabular-nums">{x.count}</span>}
          </Pressable>
        )
      })}
    </div>
  )
}

/** Where a glide finds the chosen item, the items it watches, and whether the plate also follows them down a column. */
type GlideAt = { chosen?: string; items?: string; column?: boolean }

/**
 * The sliding plate of `glide` tabs: set under the chosen tab — at once the first time, then sliding (tabs.css) — and
 * again when a tab's width changes (a count that grows). `column`: the plate of a column's entries (the settings'),
 * taking the chosen one's height and sliding up or down to it; its owner draws it (`tabs-plate` `data-axis="column"`).
 */
function useGlide<T extends HTMLElement = HTMLDivElement>(on: boolean, value: string | null, at: GlideAt = {}): { bar: React.RefObject<T | null>; plate: React.RefObject<HTMLSpanElement | null> } {
  const { chosen: pick = '[aria-selected="true"], [aria-checked="true"]', items = "[role=tab], [role=radio]", column = false } = at
  const bar = useRef<T>(null)
  const plate = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const box = bar.current
    const el = plate.current
    if (!on || !box || !el) return
    const place = (): void => {
      const chosen = box.querySelector<HTMLElement>(pick)
      el.style.opacity = chosen ? "1" : "0"
      if (!chosen) return
      el.style.width = `${chosen.offsetWidth}px`
      if (column) el.style.height = `${chosen.offsetHeight}px`
      el.style.transform = column ? `translate(${chosen.offsetLeft}px, ${chosen.offsetTop}px)` : `translateX(${chosen.offsetLeft}px)`
    }
    place()
    // Placed: from now on it slides.
    requestAnimationFrame(() => el.setAttribute("data-ready", ""))
    if (typeof ResizeObserver === "undefined") return
    const watch = new ResizeObserver(place)
    box.querySelectorAll(items).forEach((t) => watch.observe(t))
    return () => watch.disconnect()
  }, [on, value, pick, items, column])
  return { bar, plate }
}

export { Tabs, useGlide }
