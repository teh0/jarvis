import { Pressable } from './pressable'

/**
 * What a message answers, over its head, as Discord's reply: a thin curved spine from the avatar's gutter up to one
 * line — the replied author's small face, '@Name' in their colour, the first words of what they said, cut to the
 * line. A click goes back to that message (`onJump`, named `label`). Set it in a message's column, past the 72 px of
 * the gutter: the spine reaches back into it.
 */
export function ReplyLine({ avatar, name, color, excerpt, label, onJump }: { avatar: React.ReactNode; name: string; color: string; excerpt: string; label: string; onJump: () => void }): React.JSX.Element {
  return (
    <div data-slot="reply-line" className="relative flex h-5 min-w-0 items-center">
      <span aria-hidden className="pointer-events-none absolute top-2.5 -left-9 h-3.5 w-8 rounded-tl-md border-t-2 border-l-2 border-strong" />
      <Pressable onClick={onJump} aria-label={label} className="group/reply flex min-w-0 items-center gap-1 text-left text-sm">
        {avatar}
        <span className="shrink-0 font-medium opacity-80 group-hover/reply:opacity-100" style={{ color }}>
          @{name}
        </span>
        <span className="min-w-0 truncate text-muted group-hover/reply:text-default">{excerpt}</span>
      </Pressable>
    </div>
  )
}
