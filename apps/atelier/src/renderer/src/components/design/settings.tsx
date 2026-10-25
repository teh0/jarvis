import { cn } from 'cn'

/**
 * A section of a settings page (langage.md, « Jarvis OS »): its name in the strong ink, a grey lead under it when it
 * needs one, an action at its right (« Ajouter… »); then its rows. No frame, no coloured title, no rule after it: the
 * text makes the hierarchy.
 */
export function SettingsSection({
  title,
  lead,
  action,
  children,
  className,
}: {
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
          <h2 className="min-w-0 flex-1 text-ui font-medium text-[var(--texte-fort)]">{title}</h2>
          {action}
        </span>
        {lead && <p className="max-w-[70ch] text-note text-[var(--bureau-encre-douce)]">{lead}</p>}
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
 * One row of settings (`.bureau-rang`): the label and a short grey description at the left, the control at the right;
 * lit under the pointer, nothing else. `mono` for a label that comes from the machine: a path, a skill name.
 */
export function SettingsRow({
  label,
  description,
  children,
  mono = false,
  className,
}: {
  label: React.ReactNode
  description?: React.ReactNode
  /** the control, on the right */
  children?: React.ReactNode
  /** the label comes from the machine: a path, a skill name */
  mono?: boolean
  className?: string
}): React.JSX.Element {
  return (
    <div className={cn('bureau-rang flex min-h-9 items-center gap-4 rounded-[var(--bureau-r-controle)] px-3 py-1.5', className)}>
      <div className="min-w-0 flex-1">
        <div className={cn('truncate', mono ? 'font-mono text-note text-[var(--texte-lecture)]' : 'text-ui text-[var(--texte-lecture)]')}>{label}</div>
        {description && <div className="text-note text-[var(--bureau-encre-douce)]">{description}</div>}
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
    <div className={cn('flex min-h-9 items-center gap-3 px-3 py-1.5 text-note text-[var(--bureau-encre-douce)]', className)}>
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
    <div role="radiogroup" aria-label={label} className="flex items-center gap-px rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)] bg-[var(--bureau-creux)] p-px">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChoose(o.id)}
          className={cn(
            'inline-flex h-6 items-center gap-1 rounded-[calc(var(--bureau-r-controle)-1px)] px-2.5 text-note whitespace-nowrap outline-none transition-colors duration-120 focus-visible:bg-[var(--bureau-survol)]',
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
