import * as React from "react"
import { cn } from "cn"

/**
 * shadcn's card in the bureau (langage.md, « Le bureau »): a white frame of the window's blue, barely rounded, a
 * hairline shadow — no glass any more, the terrain under it is gone.
 */
/** The frame itself, for what must stay its own element (a clickable card, an article). */
const cardClass = "rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)] bg-[var(--bureau-fenetre)] text-card-foreground shadow-[var(--bureau-ombre-carte)]"
/** A whole panel's ground (the tool area, a column of the board): the window's pale blue. */
const glassClass = "bg-[var(--bureau-panneau)]"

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
  return <h2 data-slot="card-title" className={cn("text-body font-semibold", className)} {...props} />
}

function CardDescription({ className, ...props }: React.ComponentProps<"span">) {
  return <span data-slot="card-description" className={cn("truncate text-small text-muted-foreground", className)} {...props} />
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("flex flex-col pb-2", className)} {...props} />
}

export { cardClass, glassClass, Card, CardHeader, CardTitle, CardDescription, CardContent }
