import { cn } from 'cn'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

/** A mission's status on the desktop, on Jarvis's state colours (langage.md, « Les statuts, à la manière de Messenger »). */
export type Statut = 'disponible' | 'actif' | 'attention' | 'danger' | 'termine'

/** A cell of the track: shipped, at work, waiting on you, or to come. */
export type Cell = 'livre' | 'actif' | 'attention' | 'avenir'

const CELL: Record<Cell, string> = {
  livre: 'bg-[image:var(--bureau-vignette-livre)]',
  actif: 'bg-[image:var(--bureau-vignette-actif)]',
  attention: 'bg-[image:var(--bureau-pastille)]',
  avenir: 'bg-[var(--bureau-vignette-avenir)]',
}

/** The logo's cells on its 3 × 3 grid: the glider that reads as a J. */
export const LOGO: [number, number][] = [
  [0, 2],
  [1, 0],
  [1, 2],
  [2, 1],
  [2, 2],
]

/**
 * A mission's display picture, Messenger's: a glossy frame in its status colour, and inside, the mission's own track —
 * one square per ticket, up to nine, on a grid that fits them (one ticket fills it). `logo` draws Jarvis's mark
 * instead (the person, a project).
 */
export function MissionPicture({
  statut = 'disponible',
  cells = [],
  logo = false,
  size = 32,
  label,
  className,
}: {
  statut?: Statut
  cells?: Cell[]
  logo?: boolean
  size?: number
  label?: string
  className?: string
}): React.JSX.Element {
  // The grid fits the track: one ticket, one big square; up to four, two by two; then three by three.
  const track = cells.length ? cells.slice(0, 9) : (['avenir'] as Cell[])
  const side = logo ? 3 : Math.max(1, Math.ceil(Math.sqrt(track.length)))
  const nine = Array.from({ length: side * side }, (_, i): Cell | 'logo' | null =>
    logo ? (LOGO.some(([r, c]) => r * 3 + c === i) ? 'logo' : null) : i < track.length ? track[i] : null,
  )
  return (
    <Avatar className={cn('bureau-dp shrink-0 overflow-visible rounded-[var(--bureau-r-carte)]', className)} style={{ width: size, height: size, padding: Math.max(2, Math.round(size / 11)) }} data-statut={statut} aria-label={label}>
      <AvatarFallback className="rounded-[var(--bureau-r-item)] bg-[image:var(--bureau-avatar)]">
        <span className={cn('grid aspect-square gap-[8%]', side === 1 ? 'w-[62%]' : 'w-[78%]')} style={{ gridTemplateColumns: `repeat(${side}, minmax(0, 1fr))` }} aria-hidden>
          {nine.map((c, i) => (
            <i key={i} className={cn('rounded-[var(--bureau-r-icone-projet)]', c === 'logo' ? CELL.livre : c ? CELL[c] : 'bg-transparent')} />
          ))}
        </span>
      </AvatarFallback>
    </Avatar>
  )
}
