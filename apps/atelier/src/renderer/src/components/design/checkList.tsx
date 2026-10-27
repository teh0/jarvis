import { cn } from 'cn'
import { Check, X } from '@/components/design/icons'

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
        state === 'todo' && 'border-[var(--shell-card-line-strong)]',
        state === 'done' && 'border-[var(--state-success)] bg-[var(--state-success)] text-[var(--bureau-scene)]',
        state === 'failed' && 'border-[var(--state-danger)] bg-[var(--state-danger)] text-[var(--bureau-scene)]',
        state === 'blocked' && 'border-[var(--state-attention)] text-[var(--state-attention)]',
        state === 'running' && 'border-[var(--state-active)]',
        className,
      )}
    >
      {state === 'done' && <Check style={{ width: size - 4, height: size - 4 }} />}
      {state === 'failed' && <X style={{ width: size - 4, height: size - 4 }} />}
      {state === 'blocked' && <span className="size-1.5 rounded-full bg-current" />}
      {state === 'running' && <span className="size-1.5 animate-pulse rounded-full bg-[var(--state-active)] motion-reduce:animate-none" />}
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
      <span className={cn('min-w-0 flex-1 text-reading', state === 'done' ? 'text-[var(--bureau-ink-muted)]' : state === 'running' ? 'font-medium text-[var(--strong-foreground)]' : 'text-[var(--reading-foreground)]')}>{children}</span>
      {fact !== undefined && fact !== null && fact !== '' && <span className="shrink-0 pt-0.5 text-small text-[var(--shell-card-meta)] tabular-nums">{fact}</span>}
    </>
  )
  return (
    <li id={id} className={cn('flex flex-col rounded-control', open && detail && 'bg-shell-hover', className)}>
      {detail && onToggle ? (
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full min-w-0 items-start gap-3 rounded-control px-3 py-2 text-left transition-colors duration-120 hover:bg-shell-hover">
          {words}
        </button>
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
