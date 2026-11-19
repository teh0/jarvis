import { cn } from 'cn'
import { Plate } from '@/components/ui/plate'
import { useProjectIcon } from '@/components/project/projectIcon'
import type { ProjectIcon } from '../../../../shared/projectIcon'
import './projectSquare.css'

/** The corner a square takes from its size: 10 px on the desktop's 48, 6 px on a toast's 28, 4 px on a tab's 16. */
export const squareRadius = (size: number): string => (size >= 48 ? 'var(--radius-xl)' : size >= 28 ? 'var(--radius-lg)' : 'var(--radius-md)')

/**
 * A project as a drawn square (langage.md, 'Jarvis OS': the logo's square is the motif): 48 px on the desktop, a
 * 1 px rule, its picture inside when it has one, else its initial in mono; smaller in the bar's menu, in a toast, on
 * a tab, with a corner that follows its size (`--square-radius`). What waits on you in it is counted once, in amber, on
 * its corner — the only place the square says it. Flat, but `raised` in the rail: there it is a key in the logo's relief
 * (the kit's Plate), as the logo above it.
 */
/**
 * A desktop icon (Theo, 2026-10-26: icons must be big and bold): a 48 px square over its name in 13 px at 500, on
 * an 80 px column, as a Mac lays out its desktop. The project, 'Add a project' and the trash share it.
 */
export const DESKTOP_SQUARE = 48

/**
 * An icon inside its square: the image filling it; a mark drawn in `currentColor` (the design's logo) takes the
 * square's ink instead of its own black, inset as a glyph.
 */
export function IconImage({ icon }: { icon: ProjectIcon }): React.JSX.Element {
  if (icon.mono) return <span className="project-mark" style={{ maskImage: `url("${icon.url}")`, WebkitMaskImage: `url("${icon.url}")` }} />
  return <img src={icon.url} alt="" draggable={false} className="size-full object-cover" />
}

export function ProjectSquare({
  project,
  name,
  size = DESKTOP_SQUARE,
  count = 0,
  radius,
  plain = false,
  raised = false,
  selected = false,
  className,
}: {
  project: string
  name: string
  size?: number
  count?: number
  /** its corner, when the place it sits in has its own forms (the shell's 12 px squares) */
  radius?: string
  /** as Discord's servers in the rail: no rule, its initial in the text face at 600 */
  plain?: boolean
  /** in the rail: a key in the logo's relief */
  raised?: boolean
  /** the project on screen, in the rail: lifted a little higher (raised only) */
  selected?: boolean
  className?: string
}): React.JSX.Element {
  const icon = useProjectIcon(project)
  const tile = {
    'data-plain': plain || undefined,
    className: cn('project-square', !raised && 'relative grid shrink-0 place-items-center', className),
    style: { width: size, height: size, '--square-radius': radius ?? squareRadius(size), '--square-size': `${size}px` } as React.CSSProperties,
    'aria-hidden': true,
  }
  const face = (
    <>
      {icon ? (
        <IconImage icon={icon} />
      ) : (
        <span className={cn('project-initial leading-none', plain ? 'font-sans font-semibold' : 'font-mono font-medium')}>
          {name.trim().charAt(0).toUpperCase() || '?'}
        </span>
      )}
      {count > 0 && (
        <span className="count-pill absolute z-10 -top-1.5 -right-1.5 grid h-4 min-w-4 place-items-center px-1 font-mono text-xs leading-none font-medium tabular-nums">{count}</span>
      )}
    </>
  )
  return raised ? (
    <Plate selected={selected} {...tile}>
      {face}
    </Plate>
  ) : (
    <span {...tile}>{face}</span>
  )
}
