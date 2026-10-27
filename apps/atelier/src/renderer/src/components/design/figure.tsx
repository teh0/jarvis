// The frame of a drawn block in a message (a diagram, a chart) and the buttons on its head.
import { cn } from 'cn'
import { Code } from '@/components/design/icons'
import { Button } from '@/components/ui/button'

// ── The frame every drawing shares ─────────────────────────────────────────

/** A drawing's frame: the code block's — its kind and title over it, its actions under the pointer. */
export function Figure({
  kind,
  title,
  actions,
  children,
}: {
  kind: string
  title?: string
  actions: React.ReactNode
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <figure className="rich-figure not-prose">
      <div className="flex h-8 items-center gap-2 border-b border-subtle pr-1.5 pl-3">
        <span className="shrink-0 font-mono text-small text-faint">{kind}</span>
        {title && <span className="min-w-0 truncate text-small font-medium text-default">{title}</span>}
        <span className="flex-1" />
        <span className="rich-actions flex items-center gap-0.5">{actions}</span>
      </div>
      {children}
    </figure>
  )
}

/** A small ghost toggle in a figure's head (« Code », « Tableau »). */
export function HeadButton({ on, onClick, icon: Icon, label }: { on?: boolean; onClick: () => void; icon: typeof Code; label: string }): React.JSX.Element {
  return (
    <Button
      variant="quiet"
      size="xs"
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn('h-6 rounded-none px-1.5 font-sans font-normal has-[>svg]:px-1.5', on && 'text-default')}
    >
      <Icon className="size-3.5" />
      <span>{label}</span>
    </Button>
  )
}
