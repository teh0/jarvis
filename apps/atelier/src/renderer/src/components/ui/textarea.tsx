import * as React from "react"
import { cn } from "cn"

/** `bare`: no frame of its own, as Input's — the message box, a ticket's description. */
const BARE = "min-h-0 resize-none rounded-none border-0 bg-transparent px-0 py-0 shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent"

function Textarea({ className, variant = "field", ...props }: React.ComponentProps<"textarea"> & { variant?: "field" | "bare" }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-[var(--bureau-r-controle)] border border-[var(--bureau-fenetre-bord)] bg-[var(--bureau-fenetre)] text-[13px] shadow-[var(--bureau-ombre-champ)] px-2.5 py-2 transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-input/30 dark:aria-invalid:ring-destructive/40",
        variant === "bare" && BARE,
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
