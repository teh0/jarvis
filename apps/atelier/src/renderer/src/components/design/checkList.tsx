import { cn } from 'cn'
import { Check, X } from '@/components/design/icons'
import { StateDot } from '@/components/ui/state-dot'
import { Pressable } from '@/components/ui/pressable'

/**
 * The one shape of a list of things to get done, in every tab of a ticket (Theo, 2026-10-26: « on ne voit pas vraiment
 * de clarté dans la liste des éléments […] pas obligé d'utiliser l'icône de la grille verte 3 × 3, une case cochée
 * ferait l'affaire »): « Fini quand », the plan's tasks and their steps, the demo's scenarios. A rounded box at the
 * start, the words, one fact in grey at the right; a click opens what is under it.
 */
export type CheckState = 'todo' | 'done' | 'running' | 'failed' | 'blocked'

/** The box: hollow to do, ticked green once done, a red cross failed, amber blocked, a blue dot that breathes at work. */
export function CheckBox({ state, size = 14, className }: { state: CheckState; size?: number; className?: string }): React.JSX.Element {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={cn(
        'grid shrink-0 place-items-center rounded-[5px] border transition-colors duration-120',
        state === 'todo' && 'border-active',
        state === 'done' && 'border-success bg-success text-bg-frame',
        state === 'failed' && 'border-danger bg-danger text-bg-frame',
        state === 'blocked' && 'border-warning text-warning',
        state === 'running' && 'border-accent',
        className,
      )}
    >
      {state === 'done' && <Check style={{ width: size - 4, height: size - 4 }} />}
      {state === 'failed' && <X style={{ width: size - 4, height: size - 4 }} />}
      {state === 'blocked' && <span className="size-1.5 rounded-full bg-current" />}
      {state === 'running' && <StateDot state="active" pulse />}
    </span>
  )
}

/**
 * One row of such a list: its box, its words (struck grey once done), its fact in mono at the right. With `children`,
 * a click opens them under the words, on the lifted surface; without, the row is still.
 */
export function CheckRow({
  state,
  children,
  fact,
  open = false,
  onToggle,
  detail,
  id,
  className,
}: {
  state: CheckState
  /** the words */
  children: React.ReactNode
  /** one fact at the right, in mono: a count, a time */
  fact?: React.ReactNode
  open?: boolean
  onToggle?: () => void
  /** what opens under it */
  detail?: React.ReactNode
  id?: string
  className?: string
}): React.JSX.Element {
  const words = (
    <>
      <CheckBox state={state} className="mt-[3px]" />
      <span className={cn('min-w-0 flex-1 text-reading', state === 'done' ? 'text-muted' : state === 'running' ? 'font-medium text-default' : 'text-default')}>{children}</span>
      {fact !== undefined && fact !== null && fact !== '' && <span className="shrink-0 pt-0.5 text-small text-subtle tabular-nums">{fact}</span>}
    </>
  )
  return (
    <li id={id} className={cn('flex flex-col rounded-control', open && detail && 'bg-hover', className)}>
      {detail && onToggle ? (
        <Pressable onClick={onToggle} aria-expanded={open} className="flex w-full min-w-0 items-start gap-3 rounded-control px-3 py-2 text-left transition-colors duration-120 hover:bg-hover">
          {words}
        </Pressable>
      ) : (
        <span className="flex w-full min-w-0 items-start gap-3 px-3 py-2">{words}</span>
      )}
      {open && detail && <div className="flex max-w-[70ch] flex-col gap-2 pr-3 pb-3 pl-[38px] text-body">{detail}</div>}
    </li>
  )
}

/** The list itself: rows with no rule between them, the measure of a page. */
export function CheckList({ children, className }: { children: React.ReactNode; className?: string }): React.JSX.Element {
  return <ul className={cn('-mx-3 flex flex-col', className)}>{children}</ul>
}
