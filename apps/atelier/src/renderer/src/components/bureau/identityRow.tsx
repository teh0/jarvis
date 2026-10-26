import { useContext } from 'react'
import { createPortal } from 'react-dom'
import { cn } from 'cn'
import { TitleSlot } from './window'
import { ProjectSquare } from './projectSquare'

/**
 * The identity row every window shares (Theo, 2026-10-26, on the mission's head: « pas de logo du projet, doublon
 * d'affichage du nom de la mission »): the project's square at 20 px, its name, then — for a thing of the project — a
 * « › » and the thing's identifier in mono grey (« APP-M1 », « APP-7 », « Discussion »). The name is in the strong
 * ink when the window is the project's own, in grey when it only places the thing. What stands at the right (a state
 * word, a menu) comes after a blank. The window's title bar carries the thing's title: the row never repeats it.
 */
export function IdentityRow({
  project,
  name,
  square,
  crumb,
  children,
  right,
  className,
}: {
  /** the project's path, for its square */
  project: string
  name: string
  /** the square drawn otherwise (the project's window makes it a button that takes an image) */
  square?: React.ReactNode
  /** the thing's identifier, in mono grey after a « › » */
  crumb?: React.ReactNode
  /** what follows the identifier on the same line (a discussion's facts) */
  children?: React.ReactNode
  right?: React.ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <span className={cn('flex h-[22px] min-w-0 items-center gap-2', className)}>
      {square ?? <ProjectSquare project={project} name={name} size={20} />}
      <span className={cn('shrink-0 truncate text-body', crumb ? 'text-[var(--bureau-ink-muted)]' : 'font-medium text-[var(--strong-foreground)]')}>{name}</span>
      {crumb && (
        <>
          <span aria-hidden className="shrink-0 text-[var(--bureau-ink-faint)]">›</span>
          <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-muted)]">{crumb}</span>
        </>
      )}
      {children}
      <span className="min-w-0 flex-1" />
      {right}
    </span>
  )
}

/**
 * A window's header band on the header surface: the identity row, then under it what the window says of its thing
 * — a mission's goal and its facts, a ticket's step, a project's facts. A `@container`: the second row wraps onto
 * a third line only under 900 px (`@min-[900px]:flex-nowrap` on it). In a desktop window the identity row goes up into
 * the window's title bar (Theo, 2026-10-26: « on stack un peu trop »), and the band keeps the rest, what stands at the
 * right beside it; nothing left, no band. `inTitleBar={false}` keeps it here (a ticket inside its mission's window).
 */
export function IdentityBand({
  inline,
  children,
  className,
  inTitleBar = true,
  right,
  ...row
}: Omit<Parameters<typeof IdentityRow>[0], 'children' | 'className'> & {
  /** what follows the identifier on the identity row itself */
  inline?: React.ReactNode
  /** the rows under it */
  children?: React.ReactNode
  className?: string
  inTitleBar?: boolean
}): React.JSX.Element | null {
  const slot = useContext(TitleSlot)
  if (inTitleBar && slot) {
    const up = createPortal(<IdentityRow {...row}>{inline}</IdentityRow>, slot)
    if (!children && !right) return up
    return (
      <>
        {up}
        <header className={cn('@container flex shrink-0 items-center gap-4 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-4 py-3', className)}>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">{children}</div>
          {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
        </header>
      </>
    )
  }
  return (
    <header className={cn('@container flex shrink-0 flex-col gap-1.5 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-4 py-3', className)}>
      <IdentityRow {...row} right={right}>
        {inline}
      </IdentityRow>
      {children}
    </header>
  )
}
