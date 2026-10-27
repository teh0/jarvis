import * as React from "react"
import { cn } from "cn"

/** `bare`: no frame of its own, as Input's — the message box, a ticket's description. */
const BARE = "min-h-0 resize-none rounded-none border-0 bg-transparent px-0 py-0 shadow-none focus-visible:border-0 focus-visible:ring-0"

function Textarea({ className, variant = "field", ...props }: React.ComponentProps<"textarea"> & { variant?: "field" | "bare" }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-[var(--radius-md)] border border-subtle bg-base-lower text-body shadow-none px-2.5 py-2 transition-[color,border-color] duration-120 outline-none placeholder:text-faint hover:border-strong focus-visible:border-active disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-danger/20",
        variant === "bare" && BARE,
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
