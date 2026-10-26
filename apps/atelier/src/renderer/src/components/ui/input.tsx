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
        "h-8 w-full min-w-0 rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)] bg-[var(--bureau-creux)] text-body shadow-none px-2.5 py-1 transition-[color,border-color] duration-120 outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-body file:font-medium file:text-foreground placeholder:text-[var(--bureau-ink-faint)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "hover:border-[var(--bureau-filet-fort)] focus-visible:border-[var(--bureau-filet-focus)]",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
        variant === "bare" && BARE,
        className
      )}
      {...props}
    />
  )
}

export { Input }
