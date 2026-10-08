import * as icons from 'simple-icons'
import { CATALOGUE } from '../../shared/mcp'

/**
 * Le logo d'un service MCP.
 *
 * Partagé entre les réglages, qui listent les serveurs d'un dépôt, et la
 * conversation, qui montre à QUI une session vient de parler. Les chemins
 * viennent de simple-icons (CC0) et la couleur est celle de la marque ; un
 * serveur absent du catalogue rend un carré neutre plutôt qu'un trou, parce
 * qu'on peut en ajouter un que nous ne connaissons pas.
 */
type Brand = { path: string; hex: string; title: string }

/** Le logo d'un service. Une marque inconnue rend un carré neutre, pas un trou. */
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

/** La marque d'un serveur MCP désigné par son nom dans le `.mcp.json`. */
export function marqueDe(serveur: string): { icon?: string; tint?: string; name: string } {
  const c = CATALOGUE.find((x) => x.id === serveur.toLowerCase())
  return c ? { icon: c.icon, tint: c.tint, name: c.name } : { name: serveur }
}
