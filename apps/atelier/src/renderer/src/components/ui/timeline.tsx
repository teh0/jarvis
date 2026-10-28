import { cn } from 'cn'
import type { LucideIcon } from '@/components/ui/icons'
import { Plate } from '@/components/ui/plate'
import { Pressable } from '@/components/ui/pressable'

/**
 * The kit's timeline (Theo, 2026-10-28: the mission's note read well but was 'a bit sad', it wanted 'a visual element of
 * timeline, of milestones'): moments down a spine, each a small round tile of the logo's relief holding a filled glyph in
 * its tone, its kind and hour on one line, its sentence under it. The spine is drawn between the tiles, a 2 px hairline
 * that leaves a breath around each and fades out under the last. A day opens with a hollow ring and its name; a
 * milestone (shipped, done) has a larger tile with a soft halo of its ink, its sentence a step heavier.
 */
export type TimelineTone = 'accent' | 'success' | 'warning' | 'muted'

/** A tone's ink: the glyph, the kind's word and the halo all take it. */
const INK: Record<TimelineTone, string> = {
  accent: 'text-accent-text',
  success: 'text-success-text',
  warning: 'text-warning-text',
  muted: 'text-muted',
}

/** The spine from under a tile to the next one: a breath on both sides; under the last, a short fade into nothing. */
const SPINE = cn(
  'pointer-events-none absolute -bottom-2 left-4 w-0.5 -translate-x-1/2 rounded-full bg-border-subtle',
  'group-last/moment:bottom-auto group-last/moment:h-12 group-last/moment:bg-transparent group-last/moment:bg-linear-to-b group-last/moment:from-border-subtle group-last/moment:to-transparent',
)

export function Timeline({ children, className, label }: { children: React.ReactNode; className?: string; label?: string }): React.JSX.Element {
  return (
    <ol data-slot="timeline" aria-label={label} className={cn('flex flex-col gap-row', className)}>
      {children}
    </ol>
  )
}

/** A day on the spine: a hollow ring, a little larger than the tiles' glyphs, and the day's name as a heading. */
export function TimelineDay({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <li data-slot="timeline-day" className="group/moment relative mt-row flex items-center gap-row first:mt-0">
      <span className="grid h-6 w-8 shrink-0 place-items-center" aria-hidden>
        <span className="size-3.5 rounded-full border-2 border-strong" />
      </span>
      <span className="heading-sm text-default">{children}</span>
      <span aria-hidden className={cn(SPINE, 'top-6')} />
    </li>
  )
}

/**
 * One moment: its tile (`icon` in `tone`, or `node` — an agent's face — in the same relief), `kind` in its tone and
 * `time` in grey on one line, the sentence under them, `trailing` at the right (how long, how it ended). `milestone`: the
 * larger tile with its halo, the sentence in medium. `live`: the tile breathes (work is under way; still without motion).
 * `fresh`: it has just arrived, and slides in. `onClick`: the moment opens something (an agent's thread).
 */
export function TimelineItem({
  icon: Icon,
  node,
  tone = 'muted',
  kind,
  time,
  timeTitle,
  trailing,
  milestone = false,
  live = false,
  fresh = false,
  onClick,
  title,
  children,
}: {
  icon?: LucideIcon
  /** in place of the glyph: what fills the tile (an avatar) */
  node?: React.ReactNode
  tone?: TimelineTone
  kind: React.ReactNode
  time?: React.ReactNode
  /** the full date, on hovering the hour */
  timeTitle?: string
  /** at the right of the moment: a fact (a duration, an outcome) */
  trailing?: React.ReactNode
  milestone?: boolean
  live?: boolean
  fresh?: boolean
  onClick?: () => void
  /** what a click does, on hovering */
  title?: string
  children: React.ReactNode
}): React.JSX.Element {
  const body = (
    <>
      <span className="flex items-baseline gap-inline text-xs">
        <span className={cn('font-medium', INK[tone])}>{kind}</span>
        {time && (
          <time className="text-subtle tabular-nums" title={timeTitle}>
            {time}
          </time>
        )}
        {trailing && <span className="ml-auto shrink-0 pl-inline tabular-nums">{trailing}</span>}
      </span>
      <div className={cn('text-sm text-default', milestone && 'font-medium')}>{children}</div>
    </>
  )
  const box = cn('-mx-inline flex min-w-0 flex-1 flex-col gap-0.5 rounded-control px-inline pb-1.5 text-left transition-[background-color,box-shadow] duration-120 hover:relief-lifted hover:bg-hover', milestone ? 'pt-1.5' : 'pt-0.5')
  return (
    <li data-slot="timeline-item" data-milestone={milestone || undefined} className={cn('group/moment relative flex items-start gap-row', fresh && 'anim-arrive')}>
      <span className="flex w-8 shrink-0 justify-center">
        <Plate className={cn('rounded-full bg-surface-highest', INK[tone], milestone ? 'relief-glow size-8' : 'size-6', node && 'overflow-hidden')}>
          {live && <span aria-hidden className="absolute -inset-0.5 rounded-full bg-current/25 motion-safe:animate-pulse" />}
          {node ?? (Icon && <Icon className={milestone ? 'size-4' : 'size-3.5'} aria-hidden />)}
        </Plate>
      </span>
      {onClick ? (
        <Pressable onClick={onClick} title={title} className={box}>
          {body}
        </Pressable>
      ) : (
        <div className={box}>{body}</div>
      )}
      <span aria-hidden className={cn(SPINE, milestone ? 'top-9' : 'top-7')} />
    </li>
  )
}
