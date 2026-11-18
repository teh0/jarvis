// The frame every card of the thread shares: a result, a turn's files, a file or a link joined, a request at its foot.
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { ArrowUpRight, type LucideIcon } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { CardLight } from '@/components/ui/scene'
import './cards.css'

/**
 * A card of the thread (cards.css): the scenes' living card laid flat. One click opens what it holds — a link (`href`,
 * the app's chooser sends a web page to Jarvis's browser or the Mac's) or an action (`onClick`) —, and then it answers
 * the pointer and the keyboard's focus: its ground and rule come up, a light follows the pointer inside it (lit.ts),
 * its arrow comes forward. `label`: what a click does, for a screen reader. `waiting`: it waits on you, its rule amber.
 */
export function ThreadCard({
  href,
  onClick,
  label,
  waiting = false,
  className,
  children,
}: {
  href?: string
  onClick?: () => void
  label?: string
  waiting?: boolean
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  const look = cn('chat-card flex w-full max-w-130 min-w-0 flex-col gap-1.5 px-3.5 py-3', (href || onClick) && 'chat-lit', className)
  const data = { 'data-waiting': waiting || undefined }
  if (href)
    return (
      <a href={href} data-go="" aria-label={label} title={href} className={look} {...data}>
        <CardLight />
        {children}
      </a>
    )
  if (onClick)
    return (
      <Pressable onClick={onClick} data-go="" aria-label={label} className={look} {...data}>
        <CardLight />
        {children}
      </Pressable>
    )
  return (
    <div className={look} {...data}>
      {children}
    </div>
  )
}

/**
 * A card's first line: what it is, said by its glyph and a word in its state's ink ('Ouverte'), then its kind in grey
 * ('Pull request #2'); `end` at the right (a PR's checks). Never the colour alone: the word is there.
 */
export function CardHead({
  icon: Icon,
  mark,
  ink = 'text-muted',
  word,
  kind,
  end,
}: {
  icon?: LucideIcon
  /** in the glyph's place, a mark of its own (a site's icon) */
  mark?: React.ReactNode
  ink?: string
  word?: React.ReactNode
  kind: React.ReactNode
  end?: React.ReactNode
}): React.JSX.Element {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs">
      {mark ?? (Icon && <Icon className={cn('size-3.5 shrink-0', ink)} aria-hidden />)}
      {word && <span className={cn('shrink-0 font-medium', ink)}>{word}</span>}
      {word && <span aria-hidden className="text-faint">·</span>}
      <span className="min-w-0 truncate text-muted">{kind}</span>
      <span className="flex-1" />
      {end}
    </span>
  )
}

/** A card's last line: what it weighs at the left (`children`), « Ouvrir ↗ » at the right when a click opens it (`go`). */
export function CardFoot({ go = true, children }: { go?: boolean; children?: React.ReactNode }): React.JSX.Element {
  return (
    <span className="mt-0.5 flex min-h-5 min-w-0 items-center gap-3">
      <span className="flex min-w-0 flex-1 items-center">{children}</span>
      {go && (
        <span className="chat-go shrink-0 text-xs">
          {t('conversation.card.open')}
          <ArrowUpRight className="size-3.5" aria-hidden />
        </span>
      )}
    </span>
  )
}
