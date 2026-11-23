import * as icons from 'simple-icons'
import { useEffect, useState } from 'react'
import { catalogueOf } from '../../../../shared/mcp'
import { AskTile } from '@/components/question/window'
import { Plug } from '@/components/ui/icons'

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

/**
 * The mark of an MCP server asking something in a conversation (a sign-in, a confirmation): its brand's logo when the
 * catalogue knows it, else its site's icon when it is a remote server (`site`, shared/elicitation.ts `siteOf`), else a
 * plug on the amber of what waits.
 */
export function ServerMark({ server, site = '' }: { server: string; site?: string }): React.JSX.Element {
  const c = catalogueOf(server)
  const [icon, setIcon] = useState('')
  useEffect(() => {
    if (c?.icon || !site || typeof window.atelier?.card?.page !== 'function') return
    let alive = true
    void window.atelier.card
      .page(site)
      .then((look) => alive && setIcon(look.icon))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [c?.icon, site])
  if (c?.icon)
    return (
      <span className="grid size-9 shrink-0 place-items-center">
        <ServiceMark icon={c.icon} tint={c.tint} size={20} />
      </span>
    )
  if (icon)
    return (
      <span className="grid size-9 shrink-0 place-items-center">
        <img src={icon} alt="" className="size-5 rounded-xs object-contain" />
      </span>
    )
  return <AskTile color="var(--warning)" icon={Plug} />
}
