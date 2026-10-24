import * as React from "react"
import { cn } from "cn"

/**
 * `bare`: no frame of its own — for a field laid in something that frames it already (a dialog's
 * title, a search row with its icon, the setup's lines). The keyboard, focus and states stay shadcn's.
 */
const BARE = "h-auto rounded-none border-0 bg-transparent px-0 py-0 shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent"

function Input({ className, type, variant = "field", ...props }: React.ComponentProps<"input"> & { variant?: "field" | "bare" }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-[var(--bureau-r-controle)] border border-[var(--bureau-fenetre-bord)] bg-[var(--bureau-fenetre)] text-[13px] shadow-[var(--bureau-ombre-champ)] px-2.5 py-1 transition-[color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-ui file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
        variant === "bare" && BARE,
        className
      )}
      {...props}
    />
  )
}

export { Input }
