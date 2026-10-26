"use client"

import * as React from "react"
import { cn } from "cn"
import { Progress as ProgressPrimitive } from "radix-ui"

/**
 * shadcn's progress, in Jarvis's cells (2026-10-16): the track a row of faint square cells, the
 * value the same cells filled, in the ink of a state — like the weight bars of the home page. One
 * gauge for the plan's windows, the context, the tasks, the test steps, the music.
 */
type Tone = "neutral" | "active" | "success" | "attention" | "danger"
const INK: Record<Tone, string> = {
  neutral: "color-mix(in oklab, var(--foreground) 55%, transparent)",
  active: "var(--state-active)",
  success: "var(--state-success)",
  attention: "var(--state-attention)",
  danger: "var(--state-danger)",
}
/** The cells, by size: their side and the gap between them, in px. */
const CELLS = { sm: { side: 4, gap: 1 }, md: { side: 6, gap: 2 } } as const

const cells = (color: string, size: keyof typeof CELLS): React.CSSProperties => {
  const { side, gap } = CELLS[size]
  return { backgroundImage: `repeating-linear-gradient(to right, ${color} 0 ${side}px, transparent ${side}px ${side + gap}px)` }
}

function Progress({
  className,
  value,
  tone = "neutral",
  size = "sm",
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root> & {
  tone?: Tone
  size?: keyof typeof CELLS
}) {
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      className={cn("relative w-full overflow-hidden", size === "sm" ? "h-1" : "h-1.5", className)}
      style={cells("color-mix(in oklab, var(--foreground) 10%, transparent)", size)}
      value={value}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className="absolute inset-y-0 left-0 transition-[width] duration-700 ease-out"
        style={{ width: `${Math.min(100, Math.max(0, value ?? 0))}%`, ...cells(INK[tone], size) }}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }
