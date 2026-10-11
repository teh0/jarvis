import { cn } from 'cn'

/**
 * The properties panel, Linear style: a 12 px gray label on the left, the 13 px
 * value on the right, 28 px rows, groups separated by a hairline. Mono for what
 * comes from the machine — paths, branches, hashes.
 * See docs/design/langage.md, « Panneau de propriétés ».
 */
export function PropertyGroup({
  title,
  children,
  className,
}: {
  title?: string
  children: React.ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <section className={cn('border-b px-3 py-2 last:border-b-0', className)}>
      {title && <h3 className="flex h-7 items-center px-1 text-note font-medium text-muted-foreground">{title}</h3>}
      <dl className="flex flex-col">{children}</dl>
    </section>
  )
}

export function Property({
  name,
  children,
  mono = false,
  title,
}: {
  name: string
  children: React.ReactNode
  mono?: boolean
  title?: string
}): React.JSX.Element {
  return (
    <div className="flex min-h-7 items-center gap-2 px-1" title={title}>
      <dt className="w-[92px] shrink-0 truncate text-note text-muted-foreground">{name}</dt>
      <dd className={cn('flex min-w-0 flex-1 items-center gap-1.5', mono ? 'font-mono text-note' : 'text-ui')}>
        {children}
      </dd>
    </div>
  )
}
