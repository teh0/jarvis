import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { ChevronDown, Plus } from '@/components/design/icons'

/**
 * The pieces of the shell's columns (GLOSSARY.md, « L'écran »), at Discord's proportions: a category — a word at 14 px in
 * lower case, its « ⌄ » folding it, a « + » at its right —; a salon's row — 34 px, 8 px corners, a soft ground under
 * the pointer, a lifted one for the salon on screen, its name in bold while something in it waits on you —; the red
 * count, the one red of the screen.
 */

/** What waits on you, counted in red on a square's or a row's corner. */
export function CountBadge({ n, className }: { n: number; className?: string }): React.JSX.Element | null {
  if (n <= 0) return null
  return (
    <span className={cn('grid h-4 min-w-4 shrink-0 place-items-center rounded-full bg-shell-badge px-1 text-caption leading-none font-semibold text-[var(--bureau-sur-couleur)] tabular-nums', className)}>
      {n > 99 ? '99+' : n}
    </span>
  )
}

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

/** A category: its word and its « ⌄ », a click folds it; its « + » at the right when it can start something. */
export function Category({
  id,
  name,
  icon,
  onAdd,
  addLabel,
  children,
}: {
  /** what its folding is remembered under */
  id: string
  name: string
  /** what its salons are, said once before its word rather than on each row */
  icon?: React.ReactNode
  onAdd?: () => void
  addLabel?: string
  children: React.ReactNode
}): React.JSX.Element {
  const [folded, toggle] = useFolded(id)
  return (
    <section className="flex flex-col pt-4">
      <div className="group/category flex h-7 items-center pr-1 pl-2">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!folded}
          title={t('shell.fold', { name })}
          className="flex min-w-0 flex-1 items-center gap-1 text-[12px] leading-4 font-semibold tracking-[0.04em] text-muted-foreground uppercase transition-colors duration-120 hover:text-[var(--strong-foreground)]"
        >
          {icon && <span className="mr-1 grid size-4 shrink-0 place-items-center [&_svg]:size-3.5">{icon}</span>}
          <span className="truncate">{name}</span>
          <ChevronDown className={cn('size-3 shrink-0 transition-transform duration-150', folded && '-rotate-90')} />
        </button>
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            title={addLabel}
            aria-label={addLabel}
            className="grid size-5 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-120 hover:text-[var(--strong-foreground)]"
          >
            <Plus className="size-4" />
          </button>
        )}
      </div>
      {!folded && <div className="mt-1 flex flex-col gap-0.5">{children}</div>}
    </section>
  )
}

/**
 * A salon's row: its mark (an icon, or a project's square on Accueil), its name, then at the right the red count
 * when something waits on you in it, else its state's dot — blue while I work, nothing at rest. With a second line
 * (Accueil, as Discord's direct messages) it grows to 44 px, its mark to 32, the line small and muted under the name.
 */
export function SalonRow({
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
  /** its icon; none in a category that says it once (its name then stays aligned) */
  mark?: React.ReactNode
  name: string
  /** a second line, small and muted: what kind of salon it is and where */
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
    <button
      type="button"
      onClick={onClick}
      title={title ?? name}
      aria-current={selected ? 'page' : undefined}
      className={cn(
        'flex w-full min-w-0 items-center rounded-control px-2 text-left text-salon transition-colors duration-120',
        sub ? 'h-11 gap-3' : 'h-[34px] gap-2.5',
        !mark && 'pl-[38px]',
        selected ? 'bg-shell-selected text-[var(--strong-foreground)]' : 'text-muted-foreground hover:bg-shell-hover hover:text-[var(--reading-foreground)]',
        waiting > 0 && !selected && 'font-semibold text-[var(--strong-foreground)]',
        muted && !selected && waiting === 0 && 'text-[var(--bureau-ink-faint)]',
      )}
    >
      {mark && <span className={cn('grid shrink-0 place-items-center [&_svg]:size-4', sub ? 'size-8' : 'size-5')}>{mark}</span>}
      {sub ? (
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate leading-5">{name}</span>
          <span className="flex min-w-0 items-center gap-1 text-small font-normal text-[var(--bureau-ink-faint)] [&_svg]:size-3 [&_svg]:shrink-0">{sub}</span>
        </span>
      ) : (
        <span className="min-w-0 flex-1 truncate">{name}</span>
      )}
      {waiting > 0 ? <CountBadge n={waiting} /> : working ? <i aria-hidden className="size-2 shrink-0 rounded-full bg-state-active" /> : null}
    </button>
  )
}

/** A category with nothing in it: one faint line. */
export function EmptyRow(): React.JSX.Element {
  return <p className="px-2 py-1.5 text-row text-[var(--bureau-ink-faint)]">{t('shell.empty')}</p>
}
