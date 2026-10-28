import { cn } from 'cn'
import { Card } from './card'
import { FileText, type LucideIcon } from './icons'

/**
 * A file joined to a message, as Discord's attachment: on the sunken card, its glyph, its name in the link's ink, what
 * it holds in a grey line under it; the whole card opens it. As wide as a short message, never the feed's width.
 */
export function AttachmentCard({ name, meta, icon: Icon = FileText, onOpen, className }: { name: string; meta: string; icon?: LucideIcon; onOpen: () => void; className?: string }): React.JSX.Element {
  return (
    <Card tone="sunken" onClick={onOpen} className={cn('flex w-full max-w-md min-w-0 items-center gap-3 px-3 py-2.5', className)}>
      <Icon className="size-8 shrink-0 text-muted" aria-hidden />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-accent-text">{name}</span>
        <span className="truncate text-xs text-muted">{meta}</span>
      </span>
    </Card>
  )
}
