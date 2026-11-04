import { cn } from 'cn'
import { CheckBold, ChevronRight, type LucideIcon } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'

/**
 * The kit's timeline (Theo, 2026-10-28: the mission's note read well but was 'a bit sad', it wanted 'a visual element of
 * timeline, of milestones'): moments down a spine, each a small flat round tile holding a filled glyph in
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
  'pointer-events-none absolute -bottom-2 left-4 w-px -translate-x-1/2 rounded-full bg-border-subtle',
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

/** Moments down the spine, each new day opened by its ring (`dayOf`: a moment's day, '' for one without a date). */
export function withDays<T>(moments: readonly T[], dayOf: (x: T) => string, render: (x: T, i: number) => React.ReactNode): React.ReactNode[] {
  const out: React.ReactNode[] = []
  let day: string | null = null
  moments.forEach((x, i) => {
    const d = dayOf(x)
    if (d !== day) {
      day = d
      if (d) out.push(<TimelineDay key={`day-${d}`}>{d}</TimelineDay>)
    }
    out.push(render(x, i))
  })
  return out
}

/**
 * One moment, on one line as Linear's activity: its tile (`icon` in `tone`, or `node` — an agent's face — on the same
 * tile), `kind` in the strong ink and the sentence as one paragraph of two lines at most, then `trailing` (how long,
 * how it ended) and `time` in grey at the right; the tone colours the tile alone. `milestone`: the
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
  /** in place of the glyph: the tile itself (a face, a rounded square with its frame, nothing clipped) */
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
  // As Linear's activity: who or what in the strong ink and the sentence as one paragraph — two lines at most, the
  // second running back under the first word, never a column of its own —, then the fact and the hour in grey. The
  // colour stays in the tile (Theo, 2026-11-04: « beaucoup trop de couleurs »).
  const body = (
    <span className="flex min-w-0 items-baseline gap-2 text-sm">
      <span className={cn('line-clamp-2 min-w-0 flex-1 text-default', milestone && 'font-medium')}>
        <span className="font-medium text-strong">{kind}</span> {children}
      </span>
      {trailing && <span className="shrink-0 text-xs tabular-nums">{trailing}</span>}
      {time && (
        <time className="shrink-0 text-xs text-faint tabular-nums" title={timeTitle}>
          {time}
        </time>
      )}
    </span>
  )
  const box = cn('-mx-inline flex min-w-0 flex-1 flex-col rounded-control px-inline py-1 text-left transition-colors duration-120 hover:bg-hover', milestone && 'pt-1.5')
  return (
    <li data-slot="timeline-item" data-milestone={milestone || undefined} className={cn('group/moment relative flex items-start gap-row', fresh && 'anim-arrive')}>
      <span className="flex w-8 shrink-0 justify-center">
        <span data-slot="timeline-tile" className={cn('relative grid shrink-0 place-items-center', node ? 'rounded-[23%]' : 'rounded-full bg-surface-highest', INK[tone], milestone ? 'ring-1 ring-current/40 size-8' : 'mt-0.5 size-5')}>
          {live && <span aria-hidden className="absolute -inset-0.5 rounded-[inherit] bg-current/25 motion-safe:animate-pulse" />}
          {node ?? (Icon && <Icon className={milestone ? 'size-4' : 'size-3'} aria-hidden />)}
        </span>
      </span>
      {onClick ? (
        <Pressable onClick={onClick} title={title} className={box}>
          {body}
        </Pressable>
      ) : (
        <div className={box}>{body}</div>
      )}
      <span aria-hidden className={cn(SPINE, milestone ? 'top-9' : 'top-6.5')} />
    </li>
  )
}

export type TimelineStepState = 'done' | 'current' | 'todo'

/** A stage's tile: a done one green with its check, the one at work cyan and breathing, those to come grey. */
const STAGE: Record<TimelineStepState, string> = {
  done: 'bg-success text-bg-frame',
  current: 'ring-1 ring-current/40 bg-surface-highest text-accent-text',
  todo: 'bg-surface-highest text-muted',
}

/**
 * One stage of a sequence on the spine (a plan's task): its tile holds its number — a green check once done, the one
 * at work cyan with its halo, breathing —, its title (a heading for the one at work, dimmed once done), one plain line
 * under it, a fact at the right (how many of its steps are done). `onToggle`: the stage opens on a click, `children`
 * under it. `justDone`: it has just been finished, its check pops (still without motion).
 */
export function TimelineStep({
  n,
  state,
  title,
  summary,
  trailing,
  open = false,
  onToggle,
  justDone = false,
  id,
  className,
  children,
}: {
  n: number
  state: TimelineStepState
  title: React.ReactNode
  summary?: React.ReactNode
  trailing?: React.ReactNode
  open?: boolean
  onToggle?: () => void
  justDone?: boolean
  id?: string
  className?: string
  children?: React.ReactNode
}): React.JSX.Element {
  const current = state === 'current'
  const head = (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn(current ? 'heading-sm text-strong' : 'text-sm font-medium', state === 'done' ? 'text-muted' : state === 'todo' && 'text-default')}>{title}</span>
        {summary && <span className={cn('text-sm', state === 'done' ? 'text-faint' : 'text-subtle')}>{summary}</span>}
      </span>
      {trailing && <span className="flex h-4.5 shrink-0 items-center">{trailing}</span>}
      {onToggle && children && <ChevronRight aria-hidden className={cn('mt-0.5 size-3.5 shrink-0 text-subtle transition-transform duration-120', open && 'rotate-90')} />}
    </>
  )
  const box = '-mx-inline flex min-w-0 items-start gap-inline rounded-control px-inline py-1 text-left'
  return (
    <li id={id} data-slot="timeline-step" data-state={state} className={cn('group/moment relative flex items-start gap-row', className)}>
      <span className="flex w-8 shrink-0 justify-center">
        <span data-slot="timeline-tile" className={cn('relative grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums transition-colors duration-120', STAGE[state], justDone && 'anim-task-done')}>
          {current && <span aria-hidden className="absolute -inset-0.5 rounded-full bg-current/20 motion-safe:animate-pulse" />}
          {state === 'done' ? <CheckBold className={cn('size-4', justDone && 'anim-check')} aria-label={String(n)} /> : n}
        </span>
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        {onToggle && children ? (
          <Pressable onClick={onToggle} aria-expanded={open} className={cn(box, 'transition-colors duration-120 hover:bg-hover')}>
            {head}
          </Pressable>
        ) : (
          <div className={box}>{head}</div>
        )}
        {open && children && <div className="pt-1 pb-inline">{children}</div>}
      </div>
      <span aria-hidden className={cn(SPINE, 'top-8')} />
    </li>
  )
}

/**
 * What a stage is made of, hanging under it (a task's steps): a thin line drops from under its head and turns, in a
 * rounded elbow, into each leaf's mark; it stops at the last one. Quiet, the spine's hairline — a link between marks,
 * not a bar.
 */
export function TreeBranch({ children, className, label }: { children: React.ReactNode; className?: string; label?: string }): React.JSX.Element {
  return (
    <ul data-slot="tree-branch" aria-label={label} className={cn('flex flex-col', className)}>
      {children}
    </ul>
  )
}

/**
 * A leaf of the branch: its elbow comes from the line into `mark` (a box, a glyph), its words beside it. `done`: its
 * elbow takes a faint green. `apart`: set off from the leaves above (the last word of a list, the commit), the line
 * longer to reach it.
 */
export function TreeLeaf({ mark, done = false, apart = false, className, children }: { mark: React.ReactNode; done?: boolean; apart?: boolean; className?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <li data-slot="tree-leaf" className={cn('group/leaf relative flex items-start gap-inline pl-7', apart ? 'pt-3 pb-1' : 'py-1', className)}>
      {/* the line on to the next leaf; none under the last */}
      <span aria-hidden className="pointer-events-none absolute top-0 bottom-0 left-2 w-0.5 -translate-x-1/2 bg-border-subtle group-last/leaf:hidden" />
      <span
        aria-hidden
        data-slot="tree-elbow"
        className={cn(
          'pointer-events-none absolute top-0 left-2 w-4 -translate-x-px rounded-bl-lg border-b-2 border-l-2',
          apart ? 'h-5.5' : 'h-3.5',
          done ? 'border-success/40' : 'border-subtle',
        )}
      />
      <span className="grid h-5 shrink-0 place-items-center">{mark}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  )
}
