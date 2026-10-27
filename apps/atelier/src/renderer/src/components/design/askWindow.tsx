import { Dialog as DialogPrimitive } from 'radix-ui'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { X } from '@/components/design/icons'

/**
 * The window I open when I need you (a question, a secret): a medium modal centred over the shell, the veil dimming it,
 * of the settings' family — the shell's main surface, its hairline, 12 px corners, its shadow. Its head says who asks and
 * from where (my face or a tinted tile, a title, a muted line), with what belongs beside it (a round's steps) and the ×;
 * the body scrolls inside the window; the foot holds the buttons. Esc, the × or the veil close it: `onClose` says what
 * that means (answer later, refuse).
 */
export function AskWindow({
  open,
  onClose,
  face,
  title,
  from,
  aside,
  closeLabel,
  footer,
  children,
  className,
}: {
  open: boolean
  onClose: () => void
  /** at the head's start: my face, or a tile tinted with what is asked */
  face: React.ReactNode
  title: React.ReactNode
  /** where it comes from, muted under the title */
  from?: React.ReactNode
  /** beside the ×: a round's place */
  aside?: React.ReactNode
  /** what the × does, in words (its tooltip) */
  closeLabel: string
  footer?: React.ReactNode
  children: React.ReactNode
  className?: string
}): React.JSX.Element {
  // Drawn inside the shell (as the settings), so its tokens hold; anywhere else, over the page.
  const container = typeof document === 'undefined' ? undefined : (document.querySelector<HTMLElement>('.bureau') ?? undefined)
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal container={container}>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[rgb(0_0_0/0.6)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          // What is asked takes the focus itself (a question, its field): never the × first.
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            'fixed top-1/2 left-1/2 z-50 flex max-h-[min(760px,calc(100%-4rem))] w-[min(680px,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-card border border-shell-hairline bg-shell-main font-sans text-[var(--reading-foreground)] shadow-shell outline-none duration-150 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
            className,
          )}
        >
          <div className="flex shrink-0 items-center gap-3 px-6 pt-5 pb-4">
            {face}
            <div className="flex min-w-0 flex-1 flex-col">
              <DialogPrimitive.Title className="truncate text-heading font-semibold text-[var(--strong-foreground)]">{title}</DialogPrimitive.Title>
              {from && <span className="truncate text-small text-muted-foreground">{from}</span>}
            </div>
            {aside}
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                title={`${closeLabel}  (Esc)`}
                aria-label={closeLabel}
                className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)] focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <X className="size-4" />
              </button>
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5">{children}</div>
          {footer && <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-shell-hairline px-6 py-3.5">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

/** A round's place in the window's head: « 2 / 4 » and a small round step per question, the answered ones green. */
export function RoundSteps({ at, count, done, bare = false }: { at: number; count: number; done: (k: number) => boolean; /** the steps alone, the place said elsewhere */ bare?: boolean }): React.JSX.Element {
  return (
    <span className="flex shrink-0 items-center gap-2.5" aria-label={t('questionCard.ofRound', { n: at + 1, count })}>
      {!bare && (
        <span className="font-mono text-small text-muted-foreground tabular-nums">
          {at + 1} / {count}
        </span>
      )}
      <span className="flex gap-1.5" aria-hidden>
        {Array.from({ length: count }, (_, k) => (
          <i
            key={k}
            className={cn(
              'block size-2 rounded-full transition-colors duration-300',
              k === at ? 'bg-[var(--state-attention)]' : done(k) ? 'bg-[var(--state-success)]' : 'bg-shell-selected',
            )}
          />
        ))}
      </span>
    </span>
  )
}

/** A tile tinted with what is asked, its icon in that colour: the face of a window that isn't a question of mine. */
export function AskTile({ color, icon: Icon }: { color: string; icon: React.ComponentType<{ className?: string }> }): React.JSX.Element {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-[10px]" style={{ background: `color-mix(in oklab, ${color} 16%, transparent)`, color }} aria-hidden>
      <Icon className="size-[18px]" />
    </span>
  )
}
