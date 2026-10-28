import * as React from "react"
import { cn } from "cn"

/**
 * `bare`: no frame of its own — for a field laid in something that frames it already (a dialog's
 * title, a search row with its icon, the setup's lines). The keyboard, focus and states stay shadcn's. A `field` is
 * carved in, the logo's relief inverted (`relief-sunken`).
 */
const BARE = "h-auto rounded-none border-0 bg-transparent px-0 py-0 shadow-none focus-visible:border-0 focus-visible:ring-0"

function Input({ className, type, variant = "field", ...props }: React.ComponentProps<"input"> & { variant?: "field" | "bare" }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-md border border-subtle bg-input text-body px-2.5 py-1 transition-[color,border-color] duration-120 outline-none selection:bg-control-primary selection:text-on-accent file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-body file:font-medium file:text-default placeholder:text-faint disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "hover:border-strong focus-visible:border-active",
        "aria-invalid:border-danger aria-invalid:ring-danger/20",
        variant === "bare" ? BARE : "relief-sunken",
        className
      )}
      {...props}
    />
  )
}

/**
 * The frame of a field drawn by its screen (the composer's bar: a bare textarea and its buttons), carved in as a field
 * (`relief-sunken`) on the lifted ground, its corner the controls'.
 */
function InputFrame({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="input-frame" className={cn("relief-sunken rounded-control bg-surface-high", className)} {...props} />
}

export { Input, InputFrame }
