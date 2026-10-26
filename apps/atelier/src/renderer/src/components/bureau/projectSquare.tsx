import { cn } from 'cn'
import { useProjectIcon } from '@/components/design/projectIcon'

/** The corner a square takes from its size: 10 px on the desktop's 64, 6 px on a toast's 28, 4 px on a tab's 16. */
export const squareRadius = (size: number): string => (size >= 48 ? 'var(--bureau-r-icone)' : size >= 28 ? 'var(--bureau-r-carte)' : 'var(--bureau-r-controle)')

/**
 * A project as a drawn square (langage.md, « Jarvis OS »: the logo's square is the motif): 64 px on the desktop, a
 * 1 px rule, its picture inside when it has one, else its initial in mono; smaller in the bar's menu, in a toast, on
 * a tab, with a corner that follows its size (`--carre-r`). What waits on you in it is counted once, in amber, on
 * its corner — the only place the square says it.
 */
export function ProjectSquare({ project, name, size = 64, count = 0, className }: { project: string; name: string; size?: number; count?: number; className?: string }): React.JSX.Element {
  const icon = useProjectIcon(project)
  return (
    <span className={cn('bureau-carre relative grid shrink-0 place-items-center', className)} style={{ width: size, height: size, '--carre-r': squareRadius(size) } as React.CSSProperties} aria-hidden>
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
