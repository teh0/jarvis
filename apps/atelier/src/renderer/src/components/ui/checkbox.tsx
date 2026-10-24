"use client"

import * as React from "react"
import { cn } from "cn"
import { CheckIcon } from "@/components/design/icons"
import { Checkbox as CheckboxPrimitive } from "radix-ui"

function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        // XP's box: a white square with its navy edge, a green tick in it once checked — never filled (Theo,
        // 2026-10-20: « garde le carré mais pas plein »).
        "peer size-[14px] shrink-0 rounded-[var(--bureau-r-item)] border border-[var(--bureau-case-bord)] bg-[image:var(--bureau-case)] shadow-none transition-colors outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 data-[state=checked]:text-[var(--bureau-coche)] dark:aria-invalid:ring-destructive/40 [&_svg]:size-3",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current transition-none"
      >
        <CheckIcon className="size-3 stroke-[3]" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
