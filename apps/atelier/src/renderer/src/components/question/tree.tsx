// A preview of a choice of architecture: the folders its code lands in.
import { cn } from 'cn'
import { t, type MessageKey } from '../../../../shared/i18n'
import { FileText, Folder } from '@/components/ui/icons'

/**
 * How an architecture files code (`questionPreviews.mjs`, `architecture/…`), as the folders a feature lands in
 * (Theo, 2026-11-03: a tree speaks more than a diagram): two spaces a level, a folder ending in `/`, the one that holds
 * the business rules in the accent (`*`), and a few words beside a line (`|<note>`, `questionCard.tree.<note>`).
 */
export function TreePreview({ lines, className }: { lines: string[]; className?: string }): React.JSX.Element {
  return (
    <div className={cn('flex flex-col py-1 font-mono text-xs', className)} aria-hidden>
      {lines.map((line, k) => {
        const [path, note] = line.split('|')
        const depth = (path.length - path.trimStart().length) / 2
        const core = path.trim().endsWith('*')
        const name = path.trim().replace(/\*$/, '')
        const folder = name.endsWith('/')
        const Icon = folder ? Folder : FileText
        return (
          <span key={k} className="flex h-6 items-center gap-1.5 whitespace-nowrap" style={{ paddingLeft: `${depth * 14}px` }}>
            <Icon className={cn('size-3.5 shrink-0', core ? 'text-accent' : 'text-faint')} />
            <span className={core ? 'font-medium text-default' : 'text-subtle'}>{name}</span>
            {note && <span className="pl-2 font-sans text-muted">{t(`questionCard.tree.${note.trim()}` as MessageKey)}</span>}
          </span>
        )
      })}
    </div>
  )
}
