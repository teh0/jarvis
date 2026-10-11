import { cn } from 'cn'

/**
 * Settings, Linear / VS Code style: a section has a 15 px header and no intro
 * sentence; inside, rows — the label and a short description on the left, the
 * control on the right — in a thin frame, separated by a hairline. See
 * docs/design/langage.md, « Réglage ».
 */
export function SettingsSection({
  title,
  action,
  children,
  className,
}: {
  title: string
  /** a section action, right of the header (« Ajouter… ») */
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <section className={cn('mb-8 last:mb-0', className)}>
      <header className="mb-2 flex h-8 items-center gap-2">
        <h2 className="flex-1 text-page font-semibold">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  )
}

/** The frame grouping settings rows or table rows. */
export function RowGroup({ children, className }: { children: React.ReactNode; className?: string }): React.JSX.Element {
  return <div className={cn('divide-y overflow-hidden rounded-md border bg-card', className)}>{children}</div>
}

export function SettingsRow({
  label,
  description,
  children,
  mono = false,
}: {
  label: React.ReactNode
  description?: React.ReactNode
  /** the control, on the right */
  children?: React.ReactNode
  /** the label comes from the machine: a path, a skill name */
  mono?: boolean
}): React.JSX.Element {
  return (
    <div className="flex min-h-11 items-center gap-4 px-3 py-2">
      <div className="min-w-0 flex-1">
        <div className={cn('truncate', mono ? 'font-mono text-note' : 'text-ui font-medium')}>{label}</div>
        {description && <div className="text-note text-muted-foreground">{description}</div>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}

/** An empty state, or a message: a plain row, with the action if there is one. */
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
    <div className={cn('flex min-h-10 items-center gap-3 px-3 py-2 text-ui text-muted-foreground', className)}>
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </div>
  )
}

/**
 * A choice among a few values, as 20 px segments: the theme, a ticket's type.
 * No color; the chosen value sits on an `accent` background.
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
    <div role="radiogroup" aria-label={label} className="flex items-center gap-0.5 rounded-md border p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChoose(o.id)}
          className={cn(
            'inline-flex h-5 items-center gap-1 rounded-[4px] px-2 text-note outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
            value === o.id ? 'bg-accent font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.icon}
          {o.name}
        </button>
      ))}
    </div>
  )
}
