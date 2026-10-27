import { cn } from 'cn'
import { Pressable } from '@/components/ui/pressable'

/**
 * Tabs as Discord's (its Friends page: « En ligne · Tous · En attente »): plain words in a row, no track around them; the
 * chosen one on a soft rounded fill, the others grey and lit under the pointer.
 */
export function PlainTabs<T extends string>({ tabs, current, onPick, label, className }: { tabs: { id: T; name: string; count?: number }[]; current: T | null; onPick: (id: T) => void; label: string; className?: string }): React.JSX.Element {
  return (
    <nav role="tablist" aria-label={label} className={cn('flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]', className)}>
      {tabs.map((x) => (
        <Pressable
          key={x.id}
          role="tab"
          aria-selected={current === x.id}
          onClick={() => onPick(x.id)}
          className={cn(
            'flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] px-2.5 text-row font-medium whitespace-nowrap transition-colors duration-120',
            current === x.id ? 'bg-selected text-default' : 'text-muted hover:bg-hover hover:text-default',
          )}
        >
          {x.name}
          {x.count !== undefined && x.count > 0 && <span className="text-small font-normal text-subtle tabular-nums">{x.count}</span>}
        </Pressable>
      ))}
    </nav>
  )
}
