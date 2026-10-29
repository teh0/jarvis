import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { ChevronDown, Plus } from '@/components/ui/icons'
import { StateDot } from '@/components/ui/state-dot'
import { Count } from '@/components/ui/pill'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { Row } from '@/components/ui/row'

/**
 * The pieces of the shell's columns (GLOSSARY.md, 'The screen'), at Discord's proportions: a category — its emoji and
 * its word at 12 px, 500, grey, as typed, its '⌄' folding it, a '+' at its right, 20 px of air above it and 4 under —;
 * a channel's row — 32 px, 8 px corners, its name at 15, a soft ground under the pointer, a lifted one for the channel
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
  children,
}: {
  /** what its folding is remembered under */
  id: string
  name: string
  onAdd?: () => void
  addLabel?: string
  children: React.ReactNode
}): React.JSX.Element {
  const [folded, toggle] = useFolded(id)
  return (
    <section className="flex flex-col pt-5">
      <div className="group/category flex h-6 items-center pr-1 pl-2">
        <Pressable
          onClick={toggle}
          aria-expanded={!folded}
          title={t('shell.fold', { name })}
          className="flex min-w-0 flex-1 items-center gap-1 text-sm font-semibold text-subtle transition-colors duration-120 hover:text-strong"
        >
          {/* A little room above and below its line: truncating clips at the line, and an emoji (🚀, 💬) is taller. */}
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
      {!folded && <div className="mt-1 flex flex-col gap-0.5">{children}</div>}
    </section>
  )
}

/**
 * A channel's row: its name — no mark on a discussion's or a mission's (Theo, 2026-10-28: the category's emoji says
 * which), an icon on a place (the overview), a project's square on Home —, then at the right the red count when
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
  onClick,
}: {
  mark?: React.ReactNode
  name: string
  /** a second line, small and muted: what kind of channel it is and where */
  sub?: React.ReactNode
  selected?: boolean
  /** how many things wait on you in it */
  waiting?: number
  working?: boolean
  /** done, at rest: its name a step fainter */
  muted?: boolean
  title?: string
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
      trailing={waiting > 0 ? <Count n={waiting} tone="alert" /> : working ? <StateDot state="active" size="md" /> : null}
      className={cn('text-md', !sub && 'gap-2', selected && 'text-strong', waiting > 0 && !selected && 'font-semibold text-strong', muted && !selected && waiting === 0 && 'text-faint')}
    >
      {name}
    </Row>
  )
}

