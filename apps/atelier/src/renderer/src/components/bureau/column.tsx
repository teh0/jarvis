import { Fragment, useRef } from 'react'
import { cn } from 'cn'
import type { LucideIcon } from '@/components/design/icons'
import type { Illustration } from '@/components/design/illustrations'
import { MENU_LABEL } from './menu'
import { CountCap } from './pane'

/**
 * The column of a window (langage.md, « Jarvis OS », Things, Linear): rows of 36 px, a word with a 16 px icon before it
 * in the same ink when the entry has one (Theo, 2026-10-26: « ça manque d'icônes pour illustrer les onglets ou certains
 * éléments »), a count on a cap at its right, on the panel surface with a rule at its right. The chosen entry sits on
 * the lifted surface in the strong ink at 500, the pointer lightens a row; ↑ and ↓ move between the rows, Enter opens
 * the one under the focus. The project's window, the settings and the System page share it; a group of entries can
 * carry a small title, as a menu's group, and a blank separates two groups.
 */
export type ColumnEntry<T extends string> = {
  id: T
  name: string
  /** a count in mono grey at the right (« Missions 4 ») */
  count?: number
  /** its icon, 16 px, before the word, in the entry's ink */
  icon?: LucideIcon
  /** an illustrated icon instead (illustrations.tsx), 22 px: a place, as the project's column has */
  art?: Illustration
}

export type ColumnGroup<T extends string> = {
  /** a small title over the group; none: a blank alone separates it from the one before */
  title?: string
  entries: ColumnEntry<T>[]
}

export function WindowColumn<T extends string>({
  groups,
  entry,
  onEntry,
  label,
  width = 200,
  className,
}: {
  groups: ColumnGroup<T>[]
  entry: T
  onEntry: (entry: T) => void
  /** the column's name for a screen reader */
  label: string
  width?: number
  className?: string
}): React.JSX.Element {
  const nav = useRef<HTMLElement>(null)
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = Array.from(nav.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }
  return (
    <nav ref={nav} onKeyDown={onKeyDown} aria-label={label} style={{ width }} className={cn('flex min-h-0 shrink-0 flex-col gap-px overflow-y-auto border-r border-[var(--bureau-filet)] bg-[var(--bureau-panneau)] p-2', className)}>
      {groups.map((g, k) => (
        <Fragment key={k}>
          {k > 0 && <span aria-hidden className="h-3 shrink-0" />}
          {g.title && <span className={cn(MENU_LABEL, 'shrink-0')}>{g.title}</span>}
          {g.entries.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => onEntry(x.id)}
              data-on={entry === x.id ? '' : undefined}
              aria-current={entry === x.id ? 'page' : undefined}
              className={cn('bureau-rang flex h-9 w-full shrink-0 items-center gap-2.5 rounded-[var(--bureau-r-entree)] px-2.5 text-left text-body outline-none focus-visible:bg-[var(--bureau-survol)]', entry === x.id ? 'font-medium text-[var(--strong-foreground)]' : 'text-[var(--reading-foreground)]')}
            >
              {x.art ? <x.art className={cn('-mx-0.5 size-[22px] transition-opacity duration-120', entry !== x.id && 'opacity-85')} /> : x.icon && <x.icon className={cn('size-4 shrink-0', entry === x.id ? 'text-[var(--bureau-ink)]' : 'text-[var(--bureau-ink-muted)]')} aria-hidden />}
              <span className="min-w-0 flex-1 truncate">{x.name}</span>
              {x.count !== undefined && <CountCap count={x.count} />}
            </button>
          ))}
        </Fragment>
      ))}
    </nav>
  )
}

/**
 * A window's header band, on the header surface (the project's window, the settings, the System page): a title in the
 * strong ink — an icon before it when the window has one —, what stands at its right (a state word, a menu), and under
 * them a line of facts or a lead in grey.
 */
export function WindowBand({ icon, title, right, children, className }: { icon?: React.ReactNode; title: React.ReactNode; right?: React.ReactNode; children?: React.ReactNode; className?: string }): React.JSX.Element {
  return (
    <header className={cn('flex shrink-0 flex-col gap-0.5 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-4 pt-2 pb-2', className)}>
      <span className="flex min-w-0 items-center gap-2.5">
        {icon}
        <b className="min-w-0 flex-1 truncate text-body font-medium text-[var(--strong-foreground)]">{title}</b>
        {right}
      </span>
      {children}
    </header>
  )
}
