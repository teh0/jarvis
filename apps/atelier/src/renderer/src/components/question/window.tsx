import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { X } from '@/components/ui/icons'
import { StateDot } from '@/components/ui/state-dot'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogSheet, DialogTitle } from '@/components/ui/dialog'
import { JarvisPeek, type PeekMood } from '@/components/question/peek'

/**
 * The window I open when I need you (a question, a secret): a medium modal centred over the shell, the veil dimming it,
 * of the settings' family — the shell's main surface, its hairline, 12 px corners, its shadow. Its head says who asks and
 * from where (a tinted tile, or nothing when I peek over it myself; a title, a muted line), with what belongs beside it (a round's steps) and the ×;
 * the body scrolls inside the window; the foot holds the buttons. Esc, the × or the veil close it: `onClose` says what
 * that means (answer later, refuse). `peek`: Jarvis there in person, peeking over the window (JarvisPeek) — the frame
 * then leaves him room above it and lends its surface to the card inside it, so he can stand between the two.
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
  peek,
  className,
}: {
  open: boolean
  onClose: () => void
  /** at the head's start: a tile tinted with what is asked; none when I peek over the window myself */
  face?: React.ReactNode
  title: React.ReactNode
  /** where it comes from, muted under the title */
  from?: React.ReactNode
  /** beside the ×: a round's place */
  aside?: React.ReactNode
  /** what the × does, in words (its tooltip) */
  closeLabel: string
  footer?: React.ReactNode
  children: React.ReactNode
  /** Jarvis peeking over the window, in person: reading the question with you, or keeping watch over a secret */
  peek?: PeekMood
  className?: string
}): React.JSX.Element {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogSheet
        above
        // What is asked takes the focus itself (a question, its field): never the × first.
        onOpenAutoFocus={(e) => e.preventDefault()}
        className={cn('w-[min(680px,calc(100%-2rem))] flex-col font-sans text-default', peek ? 'ask-peek' : 'max-h-[min(760px,calc(100%-4rem))]', className)}
      >
        {peek && <JarvisPeek mood={peek} />}
        {/* With him, the card is this inner surface (the frame's, drawn again), over his body and arms and under his hands. */}
        <div className={cn('flex min-h-0 w-full flex-1 flex-col', peek && 'relative z-1 overflow-hidden rounded-card border border-muted bg-base-low')}>
          <div className="flex shrink-0 items-center gap-3 px-6 pt-5 pb-4">
            {face}
            <div className="flex min-w-0 flex-1 flex-col">
              <DialogTitle className="truncate heading-md text-default">{title}</DialogTitle>
              {from && <span className="truncate text-xs text-muted">{from}</span>}
            </div>
            {aside}
            <DialogClose asChild>
              <Button
                variant="quiet"
                size="icon-sm"
                type="button"
                title={`${closeLabel}  (Esc)`}
                aria-label={closeLabel}
                className="rounded-full"
              >
                <X className="size-4" />
              </Button>
            </DialogClose>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5">{children}</div>
          {footer && <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-muted px-6 py-3.5">{footer}</div>}
        </div>
      </DialogSheet>
    </Dialog>
  )
}

/** A round's place in the window's head: '2 / 4' and a small round step per question, the answered ones green. */
export function RoundSteps({ at, count, done, bare = false }: { at: number; count: number; done: (k: number) => boolean; /** the steps alone, the place said elsewhere */ bare?: boolean }): React.JSX.Element {
  return (
    <span className="flex shrink-0 items-center gap-2.5" aria-label={t('questionCard.ofRound', { n: at + 1, count })}>
      {!bare && (
        <span className="font-mono text-xs text-muted tabular-nums">
          {at + 1} / {count}
        </span>
      )}
      <span className="flex gap-1.5" aria-hidden>
        {Array.from({ length: count }, (_, k) => (
          <StateDot key={k} size="md" state={k === at ? 'attention' : done(k) ? 'success' : 'idle'} />
        ))}
      </span>
    </span>
  )
}

/** A tile tinted with what is asked, its icon in that colour: the face of a window that isn't a question of mine. */
export function AskTile({ color, icon: Icon }: { color: string; icon: React.ComponentType<{ className?: string }> }): React.JSX.Element {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in oklab, ${color} 16%, transparent)`, color }} aria-hidden>
      <Icon className="size-4.5" />
    </span>
  )
}
