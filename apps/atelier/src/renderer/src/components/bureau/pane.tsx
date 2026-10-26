import { cn } from 'cn'
import type { LucideIcon } from '@/components/design/icons'

/**
 * The pieces every pane of a window shares (langage.md, « Les fenêtres »; Theo, 2026-10-26: « tout est petit, collé
 * et pas très agréable à regarder, on n'a pas envie de lire »): its head, a count on a cap, a list with nothing in
 * it. The project's tools, the settings' sections, the trash, the task manager, the installer's pages draw them —
 * the same head everywhere, at the level of the Jarvis menu.
 */

/**
 * A pane's head, the page's title (Theo, 2026-10-26: « très peu de jeu sur les tailles »): its icon at 20 px in the
 * soft ink, its name in `text-title` at 500 in the strong ink, what stands at its right (« Réviser la fondation »,
 * « Nouvelle mission »), and under them one grey lead on a reading measure. 32 px at its sides, as the page under it.
 */
export function PaneHead({
  icon: Icon,
  title,
  lead,
  right,
  className,
}: {
  icon?: LucideIcon
  title: React.ReactNode
  /** one grey line of what the pane holds */
  lead?: React.ReactNode
  /** the pane's action, right of the title */
  right?: React.ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <header className={cn('flex shrink-0 flex-col gap-2 px-8 pt-7 pb-5', className)}>
      <span className="flex min-h-8 min-w-0 items-center gap-3">
        {Icon && <Icon className="size-5 shrink-0 text-[var(--bureau-ink-muted)]" aria-hidden />}
        <h2 className="min-w-0 flex-1 truncate text-title font-medium text-[var(--bureau-ink-strong)]">{title}</h2>
        {right && <span className="flex shrink-0 items-center gap-2">{right}</span>}
      </span>
      {lead && <p className={cn('max-w-[70ch] text-body text-[var(--bureau-ink-muted)]', Icon && 'pl-8')}>{lead}</p>}
    </header>
  )
}

/**
 * A count on a cap, as a key cap without its rule (`--bureau-touche`): 20 px, mono micro, tabular — beside « Missions »
 * in a column, after a group's title, on a tab. Nothing when the count is zero and `zero` is not asked.
 */
export function CountCap({ count, zero = false, className }: { count: number; zero?: boolean; className?: string }): React.JSX.Element | null {
  if (count === 0 && !zero) return null
  return (
    <span className={cn('inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-[var(--bureau-r-controle)] bg-[var(--bureau-touche)] px-1.5 font-mono text-caption text-[var(--bureau-ink-muted)] tabular-nums', className)}>
      {count}
    </span>
  )
}

/**
 * A list with nothing in it, as a composition rather than a grey line: the pane's icon at 32 px in the pale ink, a
 * sentence in grey on a reading measure, the one gesture under it when there is one. Centred in what is left of the
 * pane, never at its top-left (Theo: « on n'a pas envie de lire »).
 */
export function EmptyState({
  icon: Icon,
  children,
  action,
  className,
}: {
  icon?: LucideIcon
  children: React.ReactNode
  action?: React.ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <div className={cn('flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 py-12 text-center', className)}>
      {Icon && <Icon className="size-8 shrink-0 text-[var(--bureau-ink-faint)]" aria-hidden />}
      <p className="max-w-[44ch] text-body text-[var(--bureau-ink-muted)]">{children}</p>
      {action}
    </div>
  )
}

/**
 * One row of a pane's list, 40 px (langage.md, « Aucun filet dans une liste »): a 16 px icon of its kind in the soft
 * ink when it has one, its words, what stands at its right. Lit under the pointer; chosen on the lifted surface.
 */
export const PANE_ROW = 'bureau-rang flex h-10 w-full min-w-0 items-center gap-3 rounded-[var(--bureau-r-entree)] px-3 text-left outline-none focus-visible:bg-[var(--bureau-survol)]'

/** The icon of a row's kind: 16 px in the soft ink, turned plain when the row is chosen. */
export function RowIcon({ icon: Icon, className }: { icon: LucideIcon; className?: string }): React.JSX.Element {
  return <Icon className={cn('size-4 shrink-0 text-[var(--bureau-ink-muted)]', className)} aria-hidden />
}
