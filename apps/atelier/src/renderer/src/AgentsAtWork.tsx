import { useEffect, useState } from 'react'
import {
  Eye,
  FilePen,
  FileText,
  FlaskConical,
  GitCommitHorizontal,
  PlayCircle,
  SquareTerminal,
  type LucideIcon,
} from 'lucide-react'
import { cn } from 'cn'
import type { ThreadEvent } from '../../shared/thread'
import type { Chapter } from '../../shared/readable'
import { t } from '../../shared/i18n'

/**
 * The ticket session at work: its phases, read from its chapters, and a live
 * feed of what an agent does this very second. What moves is the work itself:
 * a new line in its feed, the clock. No decoration, and nothing said twice
 * (langage.md).
 */

export const PHASES = [
  { step: 'plan', label: 'Plan' },
  { step: 'implement', label: 'Code' },
  { step: 'review', label: 'Relecture' },
  { step: 'foundation', label: 'Fondation' },
  { step: 'demo', label: 'Démo' },
] as const

const FEED_ICONS: Partial<Record<ThreadEvent['kind'], LucideIcon>> = {
  activity: Eye,
  bash: SquareTerminal,
  wrote: FilePen,
  document: FileText,
  commit: GitCommitHorizontal,
  test: FlaskConical,
  verification: PlayCircle,
}

/** The time it ticks: once a second, while something works. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return now
}

/** A path as one reads it: the home as ~, a scratch file by its name. */
const shortPaths = (s: string): string =>
  s.replace(/\/(?:private\/)?tmp\/claude-[^\s'"]*\/([^/\s'"]+)/g, '…/$1').replace(/\/Users\/[^/\s'"]+/g, '~')

/** A line of a feed, said in words. */
const feedText = (e: ThreadEvent): string =>
  e.kind === 'verification'
    ? e.n
      ? t('agentsAtWork.demoStep', { n: e.n, text: e.text })
      : t('agentsAtWork.demoPlan')
    : shortPaths(e.text)

/**
 * Which phase a chapter belongs to: its own label when it's one of the route's,
 * otherwise the phase before it (a skill loaded mid-step, the preparation).
 */
export function phaseOf(chapters: Chapter[], c: Chapter): string {
  const labels: readonly string[] = PHASES.map((p) => p.label)
  for (let i = chapters.indexOf(c); i >= 0; i--) if (labels.includes(chapters[i].label)) return chapters[i].label
  return PHASES[0].label
}

export function LiveFeed({ events, className }: { events: ThreadEvent[]; className?: string }): React.JSX.Element | null {
  const feed = events.slice(-3)
  if (feed.length === 0) return null
  return (
    <ol className={cn('flex flex-col gap-0.5', className)}>
      {feed.map((e, i) => {
        const Icon = e.label === 'write' ? FilePen : (FEED_ICONS[e.kind] ?? Eye)
        const age = feed.length - 1 - i
        return (
          <li
            key={`${e.at}:${e.kind}:${e.text}`}
            className={cn(
              'flex min-w-0 animate-[apparait_0.25s_cubic-bezier(0.2,0,0,1)] items-center gap-2 font-mono text-note',
              age === 0 ? 'text-foreground' : 'text-muted-foreground',
              age === 2 && 'opacity-60',
            )}
          >
            <Icon className="size-3 shrink-0 text-trait" aria-hidden />
            <span className="truncate" title={feedText(e)}>
              {feedText(e)}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
