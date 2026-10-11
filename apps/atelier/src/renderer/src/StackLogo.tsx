import * as icons from 'simple-icons'
import { stackInfo } from '../../shared/stacks'

type Brand = { path: string; hex: string; title: string }

/** A brand that is too dark vanishes on a dark background — Next.js is pure black. */
function tooDark(hex: string): boolean {
  const n = parseInt(hex.replace('#', ''), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 60
}

/**
 * A stack's logo. Paths come from simple-icons (CC0), the color is the brand's.
 * An unknown stack renders a neutral chip rather than a hole. This isn't a UI
 * component: it renders a piece of data, and shadcn has nothing for that.
 */
export default function StackLogo({ stack, size = 16 }: { stack: string; size?: number }): React.JSX.Element {
  const f = stackInfo(stack)
  const brand = f ? ((icons as unknown as Record<string, Brand>)[f.icon] ?? null) : null

  if (!brand)
    return (
      <span
        aria-hidden
        style={{ width: size, height: size }}
        className="inline-block shrink-0 rounded-[3px] bg-muted-foreground/40"
      />
    )

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={brand.title}
      style={{ '--brand': f!.tint } as React.CSSProperties}
      className={`shrink-0 fill-[var(--brand)] ${tooDark(f!.tint) ? 'dark:fill-foreground' : ''}`}
    >
      <path d={brand.path} />
    </svg>
  )
}
