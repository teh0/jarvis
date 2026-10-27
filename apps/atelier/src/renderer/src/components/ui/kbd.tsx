import { cn } from 'cn'

/**
 * The kit's key cap: 20 px, mono, on the low ground with a faint rule. Inside the filled button its ground is a lighter
 * well of the button's ink (button.tsx).
 */
export function Kbd({ className, ...props }: React.ComponentProps<'kbd'>): React.JSX.Element {
  return (
    <kbd
      data-slot="kbd"
      className={cn('inline-flex h-5 min-w-5 items-center justify-center rounded-control border border-subtle bg-base-lower px-1.5 font-mono text-caption leading-none whitespace-nowrap text-muted tabular-nums', className)}
      {...props}
    />
  )
}

/**
 * A keyboard shortcut as key caps (langage.md « Raccourcis »): `<Shortcut keys="⌘K" />` draws ⌘ and K on two caps; a
 * modifier (⌘ ⌥ ⇧ ⌃) is always on its own; a space makes a second group (« ⌘← ⌘→ »). At the end of a menu line, in a
 * tooltip, in the ⌘K's foot: learnt by being seen, never typed.
 */
export function Shortcut({ keys, className }: { keys: string; className?: string }): React.JSX.Element {
  const groups = keys.trim().split(/\s+/)
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5', className)} aria-label={keys}>
      {groups.map((g, i) => (
        <span key={i} className="inline-flex items-center gap-0.5">
          {(g.match(/[⌘⌥⇧⌃]|[^⌘⌥⇧⌃]+/g) ?? [g]).map((k, j) => (
            <Kbd key={j}>{k}</Kbd>
          ))}
        </span>
      ))}
    </span>
  )
}
