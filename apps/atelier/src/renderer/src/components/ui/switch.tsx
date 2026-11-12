"use client"

import * as React from "react"
import { cn } from "cn"
import { Switch as SwitchPrimitive } from "radix-ui"

/**
 * shadcn's switch: on or off at once, no saving after it — a server for every project. Radix holds its semantics
 * (role switch, Space, aria-checked); on, it takes the primary control's ground, as the filled button; off, the field's.
 */
function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer inline-flex h-4.5 w-8 shrink-0 items-center rounded-full border border-subtle bg-input p-px transition-colors duration-120 outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-control-primary data-[state=checked]:bg-control-primary motion-reduce:transition-none",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-3.5 rounded-full bg-text-muted transition-transform duration-120 data-[state=checked]:translate-x-3.5 data-[state=checked]:bg-frame motion-reduce:transition-none"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
