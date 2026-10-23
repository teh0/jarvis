import { cn } from 'cn'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

/** A mission's status on the desktop, on Jarvis's state colours (langage.md, « Les statuts, à la manière de Messenger »). */
export type Statut = 'disponible' | 'actif' | 'attention' | 'danger' | 'termine'

/** A cell of the track: shipped, at work, waiting on you, or to come. */
export type Cell = 'livre' | 'actif' | 'attention' | 'avenir'

const CELL: Record<Cell, string> = {
  livre: 'bg-[linear-gradient(#5c7894,#2f4a66)]',
  actif: 'bg-[linear-gradient(#7fb6f2,#2c6fc4)]',
  attention: 'bg-[linear-gradient(#ffd27a,#e08a00)]',
  avenir: 'bg-[#b9cadb]',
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
 * one square per ticket, up to nine, on a 3 × 3 grid. `logo` draws Jarvis's mark instead (the person, a project).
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
  const nine = Array.from({ length: 9 }, (_, i): Cell | 'logo' | null =>
    logo ? (LOGO.some(([r, c]) => r * 3 + c === i) ? 'logo' : null) : i < cells.length ? cells[i] : null,
  )
  return (
    <Avatar className={cn('bureau-dp shrink-0 overflow-visible rounded-[4px]', className)} style={{ width: size, height: size, padding: Math.max(2, Math.round(size / 11)) }} data-statut={statut} aria-label={label}>
      <AvatarFallback className="rounded-[2px] bg-[linear-gradient(160deg,#ffffff,#e7f0f9)]">
        <span className="grid aspect-square w-[78%] grid-cols-3 gap-[8%]" aria-hidden>
          {nine.map((c, i) => (
            <i key={i} className={cn('rounded-[18%]', c === 'logo' ? CELL.livre : c ? CELL[c] : 'bg-transparent')} />
          ))}
        </span>
      </AvatarFallback>
    </Avatar>
  )
}
