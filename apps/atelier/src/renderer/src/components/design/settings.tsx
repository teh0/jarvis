import { cn } from 'cn'
import type { LucideIcon } from '@/components/design/icons'

/**
 * A section of a settings page (langage.md, « Jarvis OS »): its name in the strong ink, a grey lead under it when it
 * needs one, an action at its right (« Ajouter… »); then its rows. No frame, no coloured title, no rule after it: the
 * text makes the hierarchy.
 */
export function SettingsSection({
  icon: Icon,
  title,
  lead,
  action,
  children,
  className,
}: {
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
  return (
    <section className={cn('mb-7 flex flex-col gap-2 last:mb-0', className)}>
      <header className="flex flex-col gap-0.5">
        <span className="flex min-h-7 items-center gap-3">
          {Icon && <Icon className="size-4 shrink-0 text-[var(--bureau-encre-douce)]" aria-hidden />}
          <h2 className="min-w-0 flex-1 text-ui font-medium text-[var(--texte-fort)]">{title}</h2>
          {action}
        </span>
        {lead && <p className={cn('max-w-[70ch] text-note text-[var(--bureau-encre-douce)]', Icon && 'pl-7')}>{lead}</p>}
      </header>
      {children}
    </section>
  )
}

/** The rows of a section: one list, no frame, no rule inside it. */
export function RowGroup({ children, className }: { children: React.ReactNode; className?: string }): React.JSX.Element {
  return <div className={cn('flex flex-col', className)}>{children}</div>
}

/**
 * One row of settings (`.bureau-rang`): 40 px, 44 on two lines — an icon of its kind at 16 px in the soft ink when it
 * has one, the label at 500 in the strong ink, a short grey description under it, the control at the right; lit under
 * the pointer, nothing else. `mono` for a label that comes from the machine: a path, a skill name.
 */
export function SettingsRow({
  icon: Icon,
  label,
  description,
  children,
  mono = false,
  className,
}: {
  /** the row's kind, 16 px before the label */
  icon?: LucideIcon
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
      {Icon && <Icon className="size-4 shrink-0 text-[var(--bureau-encre-douce)]" aria-hidden />}
      <div className="min-w-0 flex-1">
        <div className={cn('truncate', mono ? 'font-mono text-note text-[var(--texte-lecture)]' : 'text-ui font-medium text-[var(--texte-fort)]')}>{label}</div>
        {description && <div className="truncate text-note text-[var(--bureau-encre-douce)]">{description}</div>}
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
    <div className={cn('flex min-h-10 items-center gap-3 px-3 py-1.5 text-ui text-[var(--bureau-encre-douce)]', className)}>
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
            'inline-flex h-7 items-center gap-1.5 rounded-[calc(var(--bureau-r-entree)-1px)] px-3 text-ui whitespace-nowrap outline-none transition-colors duration-120 focus-visible:bg-[var(--bureau-survol)] [&_svg]:size-3.5',
            value === o.id ? 'bg-[image:var(--bureau-liste-choisie)] text-[var(--texte-fort)]' : 'text-[var(--bureau-encre-douce)] hover:bg-[var(--bureau-survol)] hover:text-[var(--bureau-encre)]',
          )}
        >
          {o.icon}
          {o.name}
        </button>
      ))}
    </div>
  )
}
