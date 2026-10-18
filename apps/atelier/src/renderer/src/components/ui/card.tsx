import * as React from "react"
import { cn } from "cn"

/**
 * shadcn's card, in Jarvis's glass (2026-10-16): almost transparent, a fine outline, a little blur —
 * what lives beneath (the tissue, the shape) shows through. No shadow, no big radius: the structure
 * is felt, it doesn't show (langage.md, « Densité »).
 */
/** The glass itself, for what must stay its own element (a clickable card, an article). */
const cardClass =
  "rounded-none border border-black/[0.07] bg-black/[0.015] text-card-foreground backdrop-blur-md dark:border-white/[0.07] dark:bg-white/[0.025]"
/**
 * A whole panel over the frame's terrain (the tool area, a ticket's side panel): a thinner glass,
 * barely blurred, so the cells still read as cells, faint and dimmed under the words (Theo,
 * 2026-10-18: the living cells behind the side panels too).
 */
const glassClass = "bg-white/40 backdrop-blur-[1.5px] dark:bg-black/30"

/**
 * The panel: the glass, square. `thinking`: while Jarvis thinks, a very light pulse inside it, on the
 * terrain's beat (`.pouls-interne`) — the light running round its edge made one dizzy (Theo). One card for every panel of Jarvis.
 */
function Card({ className, thinking = false, children, ...props }: React.ComponentProps<"div"> & { thinking?: boolean }) {
  return (
    <div
      data-slot="card"
      className={cn("relative flex flex-col", cardClass, thinking && "pouls-interne", className)}
      {...props}
    >
      {children}
    </div>
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn("flex items-baseline gap-2 px-4 pt-3.5 pb-2", className)} {...props} />
}

function CardTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 data-slot="card-title" className={cn("text-ui font-semibold", className)} {...props} />
}

function CardDescription({ className, ...props }: React.ComponentProps<"span">) {
  return <span data-slot="card-description" className={cn("truncate text-note text-muted-foreground", className)} {...props} />
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("flex flex-col pb-2", className)} {...props} />
}

export { cardClass, glassClass, Card, CardHeader, CardTitle, CardDescription, CardContent }
