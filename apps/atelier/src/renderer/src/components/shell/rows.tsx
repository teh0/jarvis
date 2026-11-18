import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { ChevronDown, Plus } from '@/components/ui/icons'
import { StateDot } from '@/components/ui/state-dot'
import { Count } from '@/components/ui/pill'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { Row } from '@/components/ui/row'
import { Tooltip } from '@/components/ui/tooltip'
import { Shortcut } from '@/components/ui/kbd'

/**
 * The pieces of the shell's columns (GLOSSARY.md, 'The screen'), at Discord's proportions in Linear's calm (2026-11-03):
 * a category — its word, 500, grey, no emoji, its '⌄' folding it, a '+' at its right, 20 px of air above it and 4 under —;
 * a channel's row — 32 px, 8 px corners, its name in the second ink, a soft ground under the pointer, a lifted one for the channel
 * on screen, its name white and bold while something in it waits on you —; the red count, the one red of the screen.
 */

/** A category folded or not, remembered under its key. */
export function useFolded(key: string): [boolean, () => void] {
  const storeKey = `jarvis.shell.folded.${key}`
  const [folded, setFolded] = useState(() => {
    try {
      return localStorage.getItem(storeKey) === '1'
    } catch {
      return false
    }
  })
  const toggle = (): void =>
    setFolded((f) => {
      try {
        localStorage.setItem(storeKey, f ? '0' : '1')
      } catch {
        /* not remembered */
      }
      return !f
    })
  return [folded, toggle]
}

/** A category: its word and its '⌄', a click folds it; its '+' at the right when it can start something. */
export function Category({
  id,
  name,
  onAdd,
  addLabel,
  compact = false,
  children,
}: {
  /** what its folding is remembered under */
  id: string
  name: string
  onAdd?: () => void
  addLabel?: string
  /** inside a project of the sidebar: closer to what is above it, its word smaller */
  compact?: boolean
  children: React.ReactNode
}): React.JSX.Element {
  const [folded, toggle] = useFolded(id)
  return (
    <section className={cn('flex flex-col', compact ? 'pt-2' : 'pt-5')}>
      <div className="group/category flex h-6 items-center pr-1 pl-2">
        <Pressable
          onClick={toggle}
          aria-expanded={!folded}
          title={t('shell.fold', { name })}
          className={cn('flex min-w-0 flex-1 items-center gap-1 font-medium text-muted transition-colors duration-120 hover:text-default', compact ? 'text-xs' : 'text-sm')}
        >
          {/* A little room above and below its line: truncating clips at the line. */}
          <span className="truncate py-0.5">{name}</span>
          <ChevronDown className={cn('size-3.5 shrink-0 transition-transform duration-150', folded && '-rotate-90')} />
        </Pressable>
        {onAdd && (
          <Button
            variant="link"
            size="icon-xs"
            type="button"
            onClick={onAdd}
            title={addLabel}
            aria-label={addLabel}
            className="size-5"
          >
            <Plus className="size-4" />
          </Button>
        )}
      </div>
      {!folded && (
        <div className="sidebar-unfold">
          <div>
            <div className="mt-1 flex flex-col gap-0.5">{children}</div>
          </div>
        </div>
      )}
    </section>
  )
}

/**
 * A channel's row: its name — no mark on a discussion's or a mission's (Theo, 2026-10-28: the category says which), an icon on a place (the overview), a project's square on Home —, then at the right the red count when
 * something waits on you in it, else the blue dot while I work. With a second line (Home, as Discord's direct
 * messages) it grows to 44 px, the line small and muted under the name.
 */
export function ChannelRow({
  mark,
  name,
  sub,
  selected = false,
  waiting = 0,
  working = false,
  muted = false,
  title,
  twin,
  className,
  onClick,
}: {
  mark?: React.ReactNode
  name: string
  /** what tells it apart from a discussion of the same title (« 3 nov. ») */
  twin?: string
  /** a second line, small and muted: what kind of channel it is and where */
  sub?: React.ReactNode
  selected?: boolean
  /** how many things wait on you in it */
  waiting?: number
  working?: boolean
  /** done, at rest: its name a step fainter */
  muted?: boolean
  title?: string
  className?: string
  onClick: () => void
}): React.JSX.Element {
  return (
    <Row
      onClick={onClick}
      title={title ?? name}
      mark={mark}
      sub={sub}
      selected={selected}
      size={sub ? undefined : 'sm'}
      trailing={waiting > 0 ? <Count key={waiting} n={waiting} tone="alert" className="sidebar-bump" /> : working ? <StateDot state="active" size="md" /> : null}
      className={cn('text-sm', !sub && 'gap-2', selected ? 'text-strong' : 'text-subtle', waiting > 0 && !selected && 'font-semibold text-strong', muted && !selected && waiting === 0 && 'text-faint', className)}
    >
      {name}
      <Twin of={twin} />
    </Row>
  )
}

/**
 * What tells apart two discussions of a project showing the same title — when each began (shared/discussionTwins.ts) —,
 * after the name, in the faint ink: the name stays what is read.
 */
export function Twin({ of }: { of?: string }): React.JSX.Element | null {
  return of ? <span className="font-normal text-faint"> · {of}</span> : null
}


/**
 * An entry of the sidebar folded into its rail of icons (sidebar.tsx): its icon or square alone on a 32 px button, its
 * name in a tooltip at its right and for the screen reader, the lifted ground of the place on screen as the full row's,
 * the red count in its top corner. It takes what a trigger gives it (a menu's), so it can open one as the full row does.
 */
export function RailItem({
  mark,
  label,
  shortcut,
  selected = false,
  waiting = 0,
  className,
  ...props
}: {
  mark: React.ReactNode
  label: string
  /** the keys that do the same, shown in its tooltip */
  shortcut?: string
  selected?: boolean
  waiting?: number
} & React.ComponentProps<'button'>): React.JSX.Element {
  return (
    <Tooltip
      side="right"
      label={
        shortcut ? (
          <span className="flex items-center gap-2">
            {label}
            <Shortcut keys={shortcut} />
          </span>
        ) : (
          label
        )
      }
    >
      <Pressable
        aria-label={label}
        aria-current={selected ? 'page' : undefined}
        className={cn(
          'relative grid size-8 shrink-0 place-items-center rounded-control transition-colors duration-120 outline-none focus-visible:ring-2 focus-visible:ring-focus',
          selected ? 'bg-selected text-strong' : 'text-muted hover:bg-hover hover:text-default',
          className,
        )}
        {...props}
      >
        {mark}
        <Count key={waiting} n={waiting} tone="alert" className="sidebar-bump absolute -top-1 -right-1" />
      </Pressable>
    </Tooltip>
  )
}
