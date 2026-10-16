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

const CORNERS = ["-top-[6px] -left-[4px]", "-top-[6px] -right-[4px]", "-bottom-[5px] -left-[4px]", "-bottom-[5px] -right-[4px]"] as const

/**
 * A « + » at each corner: what is in focus (the setup's open chapter). Only there — on every card
 * they read as noise (Theo, 2026-10-16: « ça fait bizarre les + de partout »).
 */
function Sights() {
  return CORNERS.map((at) => (
    <span key={at} aria-hidden className={cn("pointer-events-none absolute z-10 font-mono text-[11px] leading-[11px] text-foreground/40", at)}>
      +
    </span>
  ))
}

/**
 * The panel: the glass, square. `sights`: a cross at each corner, for what is in focus; `thinking`:
 * a light runs round its edge while Jarvis thinks (`.contour-actif`).
 */
function Card({ className, sights = false, thinking = false, children, ...props }: React.ComponentProps<"div"> & { sights?: boolean; thinking?: boolean }) {
  return (
    <div
      data-slot="card"
      className={cn("relative flex flex-col", cardClass, thinking && "contour-actif", className)}
      {...props}
    >
      {sights && <Sights />}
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

export { cardClass, Card, CardHeader, CardTitle, CardDescription, CardContent }
