import { cn } from 'cn'

/**
 * Les réglages, façon Linear / VS Code : une section a un en-tête de 15 px et
 * pas de phrase d'introduction ; dedans, des lignes — le libellé et une
 * description courte à gauche, le contrôle à droite — dans un cadre fin,
 * séparées d'un filet. Voir docs/design/langage.md, « Réglage ».
 */
export function SettingsSection({
  title: title,
  action,
  children,
  className,
}: {
  title: string
  /** une action de section, à droite de l'en-tête (« Ajouter… ») */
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

/** Le cadre qui groupe des lignes de réglage ou de tableau. */
export function RowGroup({ children, className }: { children: React.ReactNode; className?: string }): React.JSX.Element {
  return <div className={cn('divide-y overflow-hidden rounded-md border bg-card', className)}>{children}</div>
}

export function SettingsRow({
  label: label,
  description,
  children,
  mono = false,
}: {
  label: React.ReactNode
  description?: React.ReactNode
  /** le contrôle, à droite */
  children?: React.ReactNode
  /** le libellé vient de la machine : un chemin, un nom de skill */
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

/** Un état vide, ou un message : une ligne sobre, avec l'action s'il y en a une. */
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
 * Un choix parmi quelques valeurs, en segments de 20 px : le thème, le type
 * d'un ticket. Sans couleur, la valeur choisie est sur fond `accent`.
 */
export function Segments<T extends string>({
  value: value,
  options,
  onChoose: onChoose,
  label: label,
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
