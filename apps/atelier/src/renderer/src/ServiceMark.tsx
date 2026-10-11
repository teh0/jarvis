import * as icons from 'simple-icons'
import { CATALOGUE } from '../../shared/mcp'

/**
 * An MCP service's logo.
 *
 * Shared between settings, which list a repo's servers, and the conversation,
 * which shows WHO a session just talked to. Paths come from simple-icons (CC0)
 * and the color is the brand's; a server missing from the catalog renders a
 * neutral square rather than a hole, because one we don't know can be added.
 */
type Brand = { path: string; hex: string; title: string }

/** A service's logo. An unknown brand renders a neutral square, not a hole. */
export default function ServiceMark({
  icon,
  tint,
  size = 18,
}: {
  icon?: string
  tint?: string
  size?: number
}): React.JSX.Element {
  const b = icon ? ((icons as unknown as Record<string, Brand>)[icon] ?? null) : null
  if (!b)
    return (
      <span
        aria-hidden
        style={{ width: size, height: size }}
        className="inline-block shrink-0 rounded-[3px] bg-muted-foreground/30"
      />
    )
  const n = parseInt(b.hex, 16)
  const dark = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) < 60
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={b.title}
      style={{ '--brand': tint ?? `#${b.hex}` } as React.CSSProperties}
      className={`shrink-0 fill-[var(--brand)] ${dark ? 'dark:fill-foreground' : ''}`}
    >
      <path d={b.path} />
    </svg>
  )
}

/** The brand of an MCP server named by its key in `.mcp.json`. */
export function brandOf(server: string): { icon?: string; tint?: string; name: string } {
  const c = CATALOGUE.find((x) => x.id === server.toLowerCase())
  return c ? { icon: c.icon, tint: c.tint, name: c.name } : { name: server }
}
