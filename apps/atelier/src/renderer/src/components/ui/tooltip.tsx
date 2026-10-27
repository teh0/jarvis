import * as React from "react"
import { Tooltip as TooltipPrimitive } from "radix-ui"

/**
 * The kit's tooltip, as Discord's on its channel head ('Notification settings' under the bell): a small bubble on the
 * lifted surface, under what it names by default, centred, a little arrow pointing at it; its words at 500 in the
 * strong ink, 8 × 12 px of air, radius 8, the menus' shadow. It comes after 300 ms, at once — no fade —, and goes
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
  return (
    <TooltipPrimitive.Provider delayDuration={300} skipDelayDuration={300}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            data-slot="tooltip"
            side={side}
            align="center"
            sideOffset={8}
            collisionPadding={8}
            className="z-50 rounded-control bg-surface-higher px-3 py-2 text-body font-medium whitespace-nowrap text-strong shadow-menu select-none"
          >
            {label}
            <TooltipPrimitive.Arrow width={12} height={6} className="fill-bg-surface-higher" />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}

export { Tooltip }
