import { cn } from 'cn'
import { Dot } from '../../ChatThread'
import { TitleMark } from './window'
import { ProjectSquare } from './projectSquare'

/**
 * A window's card (the ⌃Tab switcher, the F3 overview; langage.md « Le bureau »): on the panel surface at 8 px of
 * radius with 12 px of air, the project's square at 28 px (the logo's for Jarvis's own), the window's title at 500 in
 * the strong ink, its project in grey under it, its state in a word with its dot once — amber only when it waits.
 * The picked one of the switcher sits on the lifted surface with a 2 px ring; in the overview a card floats on a
 * shadow and rises a pixel under the pointer. The System page draws it still.
 */
export type WindowCardState = { word: string; dot: 'attention' | 'active' | 'success' | 'neutral' }

export function WindowCard({
  title,
  sub,
  project,
  state,
  picked = false,
  floating = false,
  onPick,
  className,
}: {
  title: string
  /** its project's name, or what the window says of itself */
  sub?: string
  /** the project, for its square; none: the logo's square */
  project?: { path: string; name: string }
  state?: WindowCardState
  picked?: boolean
  floating?: boolean
  onPick?: () => void
  className?: string
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onPick}
      className={cn(
        'flex w-full min-w-0 items-center gap-3 rounded-[var(--bureau-r-menu)] border border-[var(--bureau-bord)] bg-[var(--bureau-panneau)] p-3 text-left transition-[transform,box-shadow,background-color,border-color] duration-120',
        floating && 'bg-[var(--bureau-fenetre)] shadow-[var(--bureau-ombre-flottant)] hover:-translate-y-px hover:border-[var(--bureau-bord-survol)]',
        picked && 'bg-[image:var(--bureau-liste-choisie)] outline outline-2 outline-offset-2 outline-[var(--bureau-filet-focus)]',
        className,
      )}
    >
      {project ? (
        <ProjectSquare project={project.path} name={project.name} size={28} />
      ) : (
        <span className="bureau-carre grid size-7 place-items-center" data-logo="" aria-hidden>
          <TitleMark size={14} />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-body font-medium text-[var(--strong-foreground)]">{title}</span>
        <span className="flex min-w-0 items-center gap-2 text-small text-[var(--bureau-ink-muted)]">
          {sub && sub !== title && <span className="truncate">{sub}</span>}
          {state && (
            <span className={cn('flex shrink-0 items-center gap-1.5 font-mono', state.dot === 'attention' ? 'text-state-attention-text' : 'text-[var(--bureau-ink-muted)]')}>
              <Dot state={state.dot} />
              {state.word}
            </span>
          )}
        </span>
      </span>
    </button>
  )
}
