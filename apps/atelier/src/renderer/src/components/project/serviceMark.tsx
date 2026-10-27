import * as icons from 'simple-icons'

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
        className="inline-block shrink-0 rounded-xs bg-text-muted/30"
      />
    )
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={b.title}
      style={{ '--brand': tint ?? `#${b.hex}` } as React.CSSProperties}
      className="shrink-0 fill-[var(--brand)]"
    >
      <path d={b.path} />
    </svg>
  )
}
