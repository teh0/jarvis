import { createContext, useContext } from 'react'
import { cn } from 'cn'
import type { LucideIcon } from '@/components/design/icons'

/**
 * A section of a settings page (langage.md, « Les réglages »): its name in the strong ink, a grey lead under it when
 * it needs one, an action at its right (« Ajouter… »); then its rows. No frame, no coloured title, no rule after it:
 * the text makes the hierarchy. With an icon it is the pane's head — the icon at 20 px in the soft ink, the name in
 * `text-title` at 500, the lead in `text-body` — the same head as a project's tool (pane.tsx `PaneHead`); without,
 * a section's title in `text-heading` at 500.
 */
/**
 * The settings' page a section sits in (the modal, GLOSSARY.md « L'écran »), by its title: there a section's title is
 * bigger, a hairline separates two sections, and a section named as its page doesn't repeat the page's title.
 */
export const SettingsPage = createContext<string | null>(null)

export function SettingsSection({
  id,
  icon: _icon,
  title,
  lead,
  action,
  children,
  className,
}: {
  /** where a sub-entry of the settings' column scrolls to */
  id?: string
  /** the section's icon, 16 px before its name */
  icon?: LucideIcon
  title: string
  /** one grey line of what the section holds */
  lead?: React.ReactNode
  /** a section action, right of the title (« Ajouter… ») */
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}): React.JSX.Element {
  // As on 2026-10-22: the section's name at 15 px and 600, no icon, its lead in one grey line; its rows in a frame.
  const page = useContext(SettingsPage)
  if (page !== null)
    return (
      <section id={id && `settings-${id}`} className={cn('flex scroll-mt-4 flex-col gap-4 border-t border-shell-hairline py-8 first:border-t-0 first:pt-0', className)}>
        <header className="flex flex-col gap-1.5">
          {(title !== page || action) && (
            <span className="flex min-h-7 items-center gap-3">
              {title !== page && <h2 className="min-w-0 flex-1 text-[18px] leading-7 font-semibold text-[var(--strong-foreground)]">{title}</h2>}
              {action}
            </span>
          )}
          {lead && <p className="max-w-[70ch] text-body text-muted-foreground">{lead}</p>}
        </header>
        {children}
      </section>
    )
  return (
    <section id={id && `settings-${id}`} className={cn('mb-8 flex flex-col gap-3 last:mb-0', className)}>
      <header className="flex flex-col gap-1">
        <span className="flex min-h-7 items-center gap-3">
          <h2 className="min-w-0 flex-1 text-heading font-semibold text-[var(--strong-foreground)]">{title}</h2>
          {action}
        </span>
        {lead && <p className="max-w-[70ch] text-small text-[var(--bureau-ink-muted)]">{lead}</p>}
      </header>
      {children}
    </section>
  )
}

/** The rows of a section in one frame, as on 2026-10-22: a 1 px rule round them, a fine rule between two. */
export function RowGroup({ children, className }: { children: React.ReactNode; className?: string }): React.JSX.Element {
  return <div className={cn('flex flex-col divide-y divide-[var(--bureau-filet)] overflow-hidden rounded-card border border-[var(--bureau-filet)]', className)}>{children}</div>
}

/**
 * One row of settings (`.bureau-rang`): 40 px, 44 on two lines — an icon of its kind at 16 px in the soft ink when it
 * has one, the label at 500 in the strong ink, a short grey description under it, the control at the right; lit under
 * the pointer, nothing else. `mono` for a label that comes from the machine: a path, a skill name.
 */
export function SettingsRow({
  icon: Icon,
  before,
  label,
  description,
  children,
  mono = false,
  className,
}: {
  /** the row's kind, 16 px before the label */
  icon?: LucideIcon
  /** drawn before the label instead of an icon: an account's square, a service's mark */
  before?: React.ReactNode
  label: React.ReactNode
  description?: React.ReactNode
  /** the control, on the right */
  children?: React.ReactNode
  /** the label comes from the machine: a path, a skill name */
  mono?: boolean
  className?: string
}): React.JSX.Element {
  return (
    <div className={cn('bureau-rang flex items-center gap-3 rounded-[var(--bureau-r-entree)] px-3 py-1.5', description ? 'min-h-11' : 'min-h-10', className)}>
      {Icon && <Icon className="size-4 shrink-0 text-[var(--bureau-ink-muted)]" aria-hidden />}
      {before}
      <div className="min-w-0 flex-1">
        <div className={cn('truncate', mono ? 'font-mono text-small text-[var(--reading-foreground)]' : 'text-body font-medium text-[var(--strong-foreground)]')}>{label}</div>
        {description && <div className="truncate text-small text-[var(--bureau-ink-muted)]">{description}</div>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}

/** A list with nothing yet, or a message: one grey line (langage.md, « Une liste vide »), with the action if there is one. */
export function EmptyRow({
  children,
  action,
  className,
}: {
  children: React.ReactNode
  action?: React.ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <div className={cn('flex min-h-10 items-center gap-3 px-3 py-1.5 text-body text-[var(--bureau-ink-muted)]', className)}>
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </div>
  )
}

/**
 * A choice among a few values, as quiet text segments on one well: the language, a filter. The chosen one sits on the
 * lifted surface in the strong ink; the others grey, lit under the pointer in 120 ms.
 */
export function Segments<T extends string>({
  value,
  options,
  onChoose,
  label,
}: {
  value: T
  options: { id: T; name: string; icon?: React.ReactNode }[]
  onChoose: (v: T) => void
  label: string
}): React.JSX.Element {
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-px rounded-[var(--bureau-r-entree)] border border-[var(--bureau-filet)] bg-[var(--bureau-creux)] p-px">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChoose(o.id)}
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded-[calc(var(--bureau-r-entree)-1px)] px-3 text-body whitespace-nowrap outline-none transition-colors duration-120 focus-visible:bg-[var(--bureau-survol)] [&_svg]:size-3.5',
            value === o.id ? 'bg-[image:var(--bureau-liste-choisie)] text-[var(--strong-foreground)]' : 'text-[var(--bureau-ink-muted)] hover:bg-[var(--bureau-survol)] hover:text-[var(--bureau-ink)]',
          )}
        >
          {o.icon}
          {o.name}
        </button>
      ))}
    </div>
  )
}

/**
 * An account's square, 28 px at 6 px of radius on the panel surface with a rule: its initial at 500 in the strong ink
 * — before its name on a row of the settings (a Claude account, a Figma account, the GitHub one).
 */
export function AccountSquare({ name, className }: { name: string; className?: string }): React.JSX.Element {
  const initial = (name.trim().match(/[\p{L}\p{N}]/u)?.[0] ?? '?').toUpperCase()
  return (
    <span aria-hidden className={cn('flex size-7 shrink-0 items-center justify-center rounded-[var(--bureau-r-entree)] border border-[var(--bureau-carre-bord)] bg-[var(--bureau-panneau)] text-small font-medium text-[var(--strong-foreground)]', className)}>
      {initial}
    </span>
  )
}
