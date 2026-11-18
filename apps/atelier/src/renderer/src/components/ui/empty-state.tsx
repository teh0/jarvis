import * as React from "react"
import { cn } from "cn"
import type { LucideIcon } from "@/components/ui/icons"
import { EmptyArt, type ArtKind } from "@/components/ui/emptyArt"
import "./scene.css"

/** How long a picture's story lasts: the pointer coming back after it plays it again. */
const STORY_MS = 2800

/**
 * The kit's one empty state. By default a composition centred in what is left of the pane (Theo: a dense pane puts
 * people off reading): its icon at 32 px in the pale ink, one sentence in grey on a reading measure, the one gesture under it.
 * `art` in place of the icon, for a place that is empty because nothing happened there yet (Theo, 2026-11-18, the
 * scenes' pass: « la vie vient du mouvement »): a small picture of what will happen there (emptyArt.tsx), its story
 * told as it comes and again under the pointer, then still; the whole rises as a scene's block. `small`: a narrow place.
 * `mark` in place of the icon: a face drawn at its own size.
 * `inline`: a list with nothing yet, or a message, as one grey line at a row's height, its gesture at the right;
 * its side padding follows the list it sits in (`className`).
 */
function EmptyState({
  icon: Icon,
  art,
  small = false,
  mark,
  children,
  action,
  inline = false,
  className,
}: {
  icon?: LucideIcon
  art?: ArtKind
  small?: boolean
  mark?: React.ReactNode
  children: React.ReactNode
  action?: React.ReactNode
  inline?: boolean
  className?: string
}): React.JSX.Element {
  const [round, setRound] = React.useState(0)
  const played = React.useRef(Date.now())
  // Under the pointer once its story is over, the picture tells it again (drawn anew, its animations from the start).
  const replay = (): void => {
    if (!art || Date.now() - played.current < STORY_MS) return
    played.current = Date.now()
    setRound((r) => r + 1)
  }
  if (inline)
    return (
      <div data-slot="empty-state" className={cn("flex min-h-10 items-center gap-3 px-3 py-1.5 text-sm text-muted", className)}>
        <span className="min-w-0 flex-1">{children}</span>
        {action}
      </div>
    )
  return (
    <div
      data-slot="empty-state"
      onPointerEnter={replay}
      className={cn("flex min-h-0 flex-1 flex-col items-center justify-center text-center", art ? cn("scene-arrive", small ? "gap-3 px-4 py-6" : "gap-5 px-6 py-12") : "gap-4 px-6 py-12", className)}
    >
      {art ? <EmptyArt key={round} kind={art} small={small} /> : (mark ?? (Icon && <Icon className="size-8 shrink-0 text-faint" aria-hidden />))}
      <p className="max-w-[44ch] text-sm text-muted">{children}</p>
      {action}
    </div>
  )
}

export { EmptyState }
