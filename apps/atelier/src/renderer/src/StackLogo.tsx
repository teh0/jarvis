import * as icons from 'simple-icons'
import { stackInfo } from '../../shared/stacks'

type Brand = { path: string; hex: string; title: string }

/** A brand that is too dark vanishes on a dark background — Next.js is pure black. */
function tooDark(hex: string): boolean {
  const n = parseInt(hex.replace('#', ''), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 60
}

/** A name as simple-icons titles compare: « Next.js », « nextjs » and « Next JS » meet. */
const norm = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')

/** Every brand of simple-icons by its normalised title, built once. */
let byTitle: Map<string, Brand> | null = null
const brands = (): Map<string, Brand> => {
  if (!byTitle) {
    byTitle = new Map()
    for (const v of Object.values(icons as unknown as Record<string, Brand>)) if (v && typeof v === 'object' && 'title' in v) byTitle.set(norm(v.title), v)
  }
  return byTitle
}

/**
 * A stack's brand and colour: the studio's list first (a name that doesn't match its brand, « React
 * Native » → React), then any of simple-icons' 3,000 brands by its name — whatever the agent proposes
 * (Theo, 2026-10-16). Null: no logo to draw.
 */
export function logoOf(stack: string): { brand: Brand; tint: string } | null {
  const f = stackInfo(stack)
  const listed = f ? ((icons as unknown as Record<string, Brand>)[f.icon] ?? null) : null
  if (listed && f) return { brand: listed, tint: f.tint }
  const found = brands().get(norm(stack)) ?? null
  return found ? { brand: found, tint: `#${found.hex}` } : null
}

export const hasLogo = (stack: string): boolean => logoOf(stack) !== null

/**
 * A stack's logo. Paths come from simple-icons (CC0), the color is the brand's.
 * An unknown stack renders a neutral chip rather than a hole. This isn't a UI
 * component: it renders a piece of data, and shadcn has nothing for that.
 */
export default function StackLogo({ stack, size = 16 }: { stack: string; size?: number }): React.JSX.Element {
  const logo = logoOf(stack)
  const brand = logo?.brand ?? null

  if (!logo || !brand)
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
      style={{ '--brand': logo.tint } as React.CSSProperties}
      className={`shrink-0 fill-[var(--brand)] ${tooDark(logo.tint) ? 'dark:fill-foreground' : ''}`}
    >
      <path d={brand.path} />
    </svg>
  )
}
