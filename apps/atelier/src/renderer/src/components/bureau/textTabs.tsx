import { cn } from 'cn'
import type { LucideIcon } from '@/components/design/icons'
import { Pressable } from '@/components/ui/pressable'

/**
 * The quiet text tabs of a window (langage.md, « La mission »): a word with its 14 px icon in the same ink — grey, the
 * shown one in the strong ink with a 1 px underline on the rule (`.bureau-onglet-texte`, index.css). The mission's
 * explorer and a ticket's sheet share them.
 */
export type TextTab<T extends string> = { id: T; name: string; icon?: LucideIcon }

export function TextTabs<T extends string>({ tabs, current, onPick, label, lead, className }: { tabs: TextTab<T>[]; current: T; onPick?: (id: T) => void; label?: string; /** what stands before the tabs on the same bar (a ticket's way back) */ lead?: React.ReactNode; className?: string }): React.JSX.Element {
  return (
    <nav className={cn('bureau-onglets-texte flex h-10 shrink-0 items-stretch gap-1 overflow-x-auto px-3 [scrollbar-width:none]', className)} role="tablist" aria-label={label}>
      {lead}
      {tabs.map((p) => (
        <Pressable key={p.id} role="tab" aria-selected={current === p.id} onClick={() => onPick?.(p.id)} className="bureau-onglet-texte flex shrink-0 items-center gap-1.5 px-2.5 text-body whitespace-nowrap">
          {p.icon && <p.icon className="size-3.5 shrink-0" aria-hidden />}
          {p.name}
        </Pressable>
      ))}
    </nav>
  )
}
