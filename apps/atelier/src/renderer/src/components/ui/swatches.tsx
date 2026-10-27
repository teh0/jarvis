import * as React from "react"
import { cn } from "cn"
import { Check } from "@/components/design/icons"
import { Pressable } from "@/components/ui/pressable"

/** One swatch: its id, its name under it, and the classes that paint its fill (a theme's class and a ground). */
export type Swatch<T extends string> = { id: T; name: string; fill: string }

/**
 * A choice among a few looks, as Discord's theme swatches: 56 px squares at the 8 px radius, each filled with what it
 * stands for, its name under it. The chosen one carries a 4 px ring in Jarvis's accent, half outside its edge, and a
 * check on the accent at its top right; the others light their name under the pointer. A radio group to the keyboard
 * and to a screen reader.
 */
function Swatches<T extends string>({
  items,
  value,
  onChange,
  label,
  className,
}: {
  items: Swatch<T>[]
  value: T
  onChange: (id: T) => void
  label: string
  className?: string
}): React.JSX.Element {
  return (
    <div role="radiogroup" aria-label={label} data-slot="swatches" className={cn("flex items-start gap-4", className)}>
      {items.map((x) => {
        const on = x.id === value
        return (
          <Pressable key={x.id} role="radio" aria-checked={on} aria-label={x.name} onClick={() => onChange(x.id)} className="group/swatch flex w-14 flex-col items-center gap-1.5 outline-none">
            <span
              className={cn(
                "relative size-14 rounded-control -outline-offset-2 group-focus-visible/swatch:ring-2 group-focus-visible/swatch:ring-focus",
                on && "outline-4 outline-accent",
              )}
            >
              <span className={cn("block size-full rounded-control border border-normal", x.fill)} />
              {on && (
                <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-accent text-on-accent">
                  <Check className="size-3.5" aria-hidden />
                </span>
              )}
            </span>
            <span className={cn("text-small transition-colors duration-120", on ? "font-medium text-default" : "text-muted group-hover/swatch:text-default")}>{x.name}</span>
          </Pressable>
        )
      })}
    </div>
  )
}

export { Swatches }
