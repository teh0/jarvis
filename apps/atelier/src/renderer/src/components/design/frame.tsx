import { cn } from 'cn'

const CORNERS = ['-top-[6px] -left-[4px]', '-top-[6px] -right-[4px]', '-bottom-[5px] -left-[4px]', '-bottom-[5px] -right-[4px]'] as const

/**
 * A frame with sights (Theo, 2026-10-16: the setup's open chapter, « la card avec les + dans les
 * coins »): a thin square line and a « + » at each corner, the mark of what is in focus — not a
 * rounded card. `thinking`: a light runs round its edge while Jarvis thinks (`.contour-actif`).
 * One frame for every place that needs it, so it changes everywhere at once.
 */
export function Frame({
  thinking = false,
  className,
  children,
}: {
  thinking?: boolean
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section className={cn('relative border border-white/[0.06] bg-white/[0.015] p-4', thinking && 'contour-actif', className)}>
      {CORNERS.map((at) => (
        <span key={at} aria-hidden className={cn('pointer-events-none absolute font-mono text-[11px] leading-[11px] text-foreground/40', at)}>
          +
        </span>
      ))}
      {children}
    </section>
  )
}
