import { cn } from 'cn'
import { useProjectIcon } from '@/components/design/projectIcon'

/** The corner a square takes from its size: 10 px on the desktop's 48, 6 px on a toast's 28, 4 px on a tab's 16. */
export const squareRadius = (size: number): string => (size >= 48 ? 'var(--bureau-r-icone)' : size >= 28 ? 'var(--bureau-r-carte)' : 'var(--bureau-r-controle)')

/**
 * A project as a drawn square (langage.md, « Jarvis OS »: the logo's square is the motif): 48 px on the desktop, a
 * 1 px rule, its picture inside when it has one, else its initial in mono; smaller in the bar's menu, in a toast, on
 * a tab, with a corner that follows its size (`--carre-r`). What waits on you in it is counted once, in amber, on
 * its corner — the only place the square says it.
 */
/**
 * A desktop icon (Theo, 2026-10-26: « très gros, très grossiers »): a 48 px square over its name in 13 px at 500, on
 * an 80 px column, as a Mac lays out its desktop. The project, « Ajouter un projet » and the trash share it.
 */
export const DESKTOP_SQUARE = 48
export const DESKTOP_ICON = 'bureau-icone grid w-20 justify-items-center gap-1.5 px-1 pt-2 pb-1.5 text-center'
export const DESKTOP_LABEL = 'max-w-full truncate text-small font-medium leading-tight'

export function ProjectSquare({
  project,
  name,
  size = DESKTOP_SQUARE,
  count = 0,
  radius,
  className,
}: {
  project: string
  name: string
  size?: number
  count?: number
  /** its corner, when the place it sits in has its own forms (the shell's 12 px squares) */
  radius?: string
  className?: string
}): React.JSX.Element {
  const icon = useProjectIcon(project)
  return (
    <span className={cn('bureau-carre relative grid shrink-0 place-items-center', className)} style={{ width: size, height: size, '--carre-r': radius ?? squareRadius(size) } as React.CSSProperties} aria-hidden>
      {icon ? (
        <img src={icon.url} alt="" draggable={false} className="size-full object-cover" />
      ) : (
        <span className="font-mono font-medium leading-none" style={{ fontSize: Math.max(11, Math.round(size * 0.38)) }}>
          {name.trim().charAt(0).toUpperCase() || '?'}
        </span>
      )}
      {count > 0 && (
        <span className="bureau-pastille absolute -top-1.5 -right-1.5 grid h-4 min-w-4 place-items-center px-1 font-mono text-caption leading-none font-medium tabular-nums">{count}</span>
      )}
    </span>
  )
}
