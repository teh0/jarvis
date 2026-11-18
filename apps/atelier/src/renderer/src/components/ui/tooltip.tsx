import * as React from "react"
import { Tooltip as TooltipPrimitive } from "radix-ui"

/** Inside a group of tooltips (TooltipGroup), each one leaves the timing to the group's. */
const Grouped = React.createContext(false)

/**
 * A row of icons whose names are tooltips (the sidebar's rail): the first comes after 300 ms, the next ones at once
 * while the pointer goes from icon to icon, as a toolbar's.
 */
function TooltipGroup({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <TooltipPrimitive.Provider delayDuration={300} skipDelayDuration={500}>
      <Grouped.Provider value>{children}</Grouped.Provider>
    </TooltipPrimitive.Provider>
  )
}

/**
 * The kit's tooltip, as Linear's: a small bubble on the lifted surface with its hairline, under what it names by
 * default, centred, no arrow; its words at 12 in the plain ink, 4 × 8 px of air, radius 8, the menus' shadow. It comes after 300 ms, at once — no fade —, and goes
 * as the pointer leaves or a click lands. In place of a native `title`; the button keeps its own `aria-label`.
 */
function Tooltip({
  label,
  side = "bottom",
  children,
}: {
  label: React.ReactNode
  side?: "top" | "bottom" | "left" | "right"
  /** the one element it names; it must take a ref (a kit Button does) */
  children: React.ReactElement
}): React.JSX.Element {
  const grouped = React.useContext(Grouped)
  const tip = (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          data-slot="tooltip"
          side={side}
          align="center"
          sideOffset={8}
          collisionPadding={8}
          className="z-50 rounded-control border border-subtle bg-surface-higher px-2 py-1 text-xs whitespace-nowrap text-default shadow-menu select-none"
        >
          {label}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
  if (grouped) return tip
  return (
    <TooltipPrimitive.Provider delayDuration={300} skipDelayDuration={300}>
      {tip}
    </TooltipPrimitive.Provider>
  )
}

export { Tooltip, TooltipGroup }
