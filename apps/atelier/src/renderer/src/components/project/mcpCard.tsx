// A card of the MCP library (Theo, 2026-11-12: « une sorte de lib en grid de card »): one anatomy for every section —
// the service's logo and name, one line of what it does, then at its foot ONE state, always at the same place and in
// the same shape (a dot and a short word), and at most the one gesture that state calls for. The rest is in its detail.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { Card } from '@/components/ui/card'
import { StateDot, type DotState } from '@/components/ui/state-dot'
import ServiceMark, { hasMark } from './serviceMark'

/** A card's one state: its dot's tone and its word; `live` while I work on it. */
export type CardState = { dot: DotState; word: string; live?: boolean }

const INK: Partial<Record<DotState, string>> = { attention: 'text-warning-text', danger: 'text-danger-text', success: 'text-success-text', active: 'text-accent-text' }

/** The icons read this session, by address: a card drawn again doesn't flicker, nor ask twice. */
const seen = new Map<string, string | null>()

/** An http server's icon, its site's favicon (main/serverIcon.ts); null while unknown, or when it has none. */
function useSiteIcon(address?: string): string | null {
  const [icon, setIcon] = useState<string | null>(() => (address ? (seen.get(address) ?? null) : null))
  useEffect(() => {
    if (!address || !/^https?:/.test(address) || typeof window.atelier.mcpIcon !== 'function') return setIcon(null)
    if (seen.has(address)) return setIcon(seen.get(address) ?? null)
    let alive = true
    void window.atelier.mcpIcon(address).then((got) => {
      seen.set(address, got)
      if (alive) setIcon(got)
    })
    return () => {
      alive = false
    }
  }, [address])
  return icon
}

/**
 * A service's logo on its tile: Jarvis's own for a service it knows; else, for a server reached over http (`address`),
 * its site's favicon; else its initial — the same tile, the same place.
 */
export function ServiceTile({ icon, tint, name, address, size = 'md' }: { icon?: string; tint?: string; name: string; address?: string; size?: 'sm' | 'md' }): React.JSX.Element {
  const known = hasMark(icon)
  const site = useSiteIcon(known ? undefined : address)
  const px = size === 'md' ? 18 : 15
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-control border border-subtle bg-surface-higher', size === 'md' ? 'size-9' : 'size-7')}>
      {known ? (
        <ServiceMark icon={icon} tint={tint} size={px} />
      ) : site ? (
        <img src={site} alt="" draggable={false} style={{ width: px, height: px }} className="object-contain" />
      ) : (
        <span className="font-mono text-sm font-medium text-muted uppercase">{name.slice(0, 1)}</span>
      )}
    </span>
  )
}

/** The state at a card's foot: the kit's dot and its word, in its tone's ink — the same shape whatever it says. */
export function StateWord({ state }: { state: CardState }): React.JSX.Element {
  return (
    <span className={cn('flex min-w-0 items-center gap-2 text-xs font-medium', INK[state.dot] ?? 'text-muted')}>
      <StateDot state={state.dot} size="md" pulse={state.live} />
      <span className="min-w-0 truncate">{state.word}</span>
    </span>
  )
}

/**
 * One card: a click opens its detail; `action`, the one gesture its state calls for, at its foot's right — under the
 * pointer only when `quiet` (a library of services nobody asked for, where a button on each would shout).
 */
export function McpCard({
  name,
  icon,
  tint,
  address,
  about,
  mono = false,
  state,
  action,
  quiet = false,
  onOpen,
}: {
  name: string
  icon?: string
  tint?: string
  /** the server's address, for its site's icon when Jarvis has no logo for it */
  address?: string
  /** what it does, or for one Jarvis doesn't know, what it calls (`mono`) */
  about: string
  mono?: boolean
  state: CardState
  action?: React.ReactNode
  quiet?: boolean
  onOpen: () => void
}): React.JSX.Element {
  return (
    // A grid of one cell: the kit's card holds its content in a box of its own, stretched here to the card's height so the foot sits at the bottom.
    <Card tone="raised" onClick={onOpen} label={name} className="group/card grid min-h-36 p-4">
      <span className="flex h-full min-w-0 flex-col gap-3">
        <span className="flex min-w-0 items-center gap-3">
          <ServiceTile icon={icon} tint={tint} name={name} address={address} />
          <span className="truncate text-sm font-medium text-strong">{name}</span>
        </span>
        <span className={cn('line-clamp-2 text-muted', mono ? 'font-mono text-xs break-all' : 'text-sm')}>{about}</span>
        <span className="mt-auto flex min-h-7 items-center gap-2">
          <span className="min-w-0 flex-1">
            <StateWord state={state} />
          </span>
          {action && <span className={cn('flex shrink-0', quiet && 'opacity-0 transition-opacity duration-120 group-focus-within/card:opacity-100 group-hover/card:opacity-100')}>{action}</span>}
        </span>
      </span>
    </Card>
  )
}
