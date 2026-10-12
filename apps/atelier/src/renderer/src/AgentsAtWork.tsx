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
import type { DemoFacts } from '../../shared/demo'
import { formatDuration } from '../../shared/format'
import { t } from '../../shared/i18n'
import { StateIcon, type StateName } from '@/components/design/state'

/**
 * The ticket session at work (decision 021): the route's phases in a strip
 * that is also the way in — a click shows a phase's detail below. An agent at
 * work shows, on its own row, what it does this very second. What moves is the
 * work itself: a new line in its feed, the clock, the active phase's bar. No
 * decoration, and nothing said twice (langage.md).
 */

/** A verdict as a word, the way the strip says it. */
export type RouteVerdict = { id?: number; step: string; verdict: string; at: string }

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

/** A verdict in words; an unknown one as it is. */
const verdictWord = (v: string): string => {
  const key = `agentsAtWork.verdict.${v}` as 'agentsAtWork.verdict.ready'
  const w = t(key)
  return w === key ? v : w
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

const span = (c: Chapter, now: number): number => {
  const end = c.inProgress ? now : Date.parse(c.endedAt)
  return Math.max(0, end - Date.parse(c.startedAt))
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

/** The route's phases, left to right: done, at work, to come — how long, and what each handed back. */
export function PhaseStrip({
  chapters,
  verdicts,
  now,
  selected,
  onSelect,
}: {
  chapters: Chapter[]
  verdicts: RouteVerdict[]
  now: number
  selected: string
  onSelect: (label: string) => void
}): React.JSX.Element {
  return (
    <div className="grid grid-cols-5 border-b bg-surface-cadre" role="tablist">
      {PHASES.map((p, i) => {
        const own = chapters.filter((c) => phaseOf(chapters, c) === p.label)
        const active = own.some((c) => c.inProgress)
        const state: StateName = active ? 'active' : own.length > 0 ? 'done' : 'pending'
        const took = own.reduce((n, c) => n + span(c, now), 0)
        const v = verdicts.filter((x) => x.step === p.step).at(-1)
        const demo = p.step === 'demo' ? demoScore(own) : null
        const said = demo ?? (v ? verdictWord(v.verdict) : '')
        return (
          <button
            key={p.step}
            role="tab"
            aria-selected={selected === p.label}
            disabled={own.length === 0}
            onClick={() => onSelect(p.label)}
            className={cn(
              'relative min-w-0 px-3 pb-2 pt-2.5 text-left hover:bg-accent/40 disabled:hover:bg-transparent',
              i > 0 && 'border-l',
              selected === p.label && 'bg-surface-panneau hover:bg-surface-panneau',
            )}
          >
            {/* The phase's bar: full when done, a moving block while it works, a pale track to come. */}
            <span className="absolute inset-x-0 top-0 h-[2px] overflow-hidden bg-border">
              {state === 'done' && <span className="absolute inset-0 bg-muted-foreground" />}
              {state === 'active' && <span className="phase-en-cours absolute inset-y-0 w-1/3 bg-foreground/70" />}
            </span>
            <div className="flex items-center gap-1.5">
              <StateIcon state={state} muted={state !== 'active'} />
              <span className={cn('truncate text-ui font-medium', state === 'pending' && 'text-muted-foreground')}>{p.label}</span>
              {own.length > 1 && (
                <span className="font-mono text-note text-muted-foreground" title={t('agentsAtWork.rounds', { count: own.length })}>
                  ×{own.length}
                </span>
              )}
            </div>
            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-note text-muted-foreground">
              {own.length > 0 && <span className="shrink-0 font-mono tabular-nums">{formatDuration(took)}</span>}
              {said && own.length > 0 && <span aria-hidden>·</span>}
              {said && <span className="truncate">{said}</span>}
              {own.length === 0 && <span>{t('agentsAtWork.toCome')}</span>}
            </div>
          </button>
        )
      })}
    </div>
  )
}

/**
 * Which phase a chapter belongs to: its own label when it's one of the route's,
 * otherwise the phase before it (a skill loaded mid-step, the preparation).
 */
export function phaseOf(chapters: Chapter[], c: Chapter): string {
  const labels: readonly string[] = PHASES.map((p) => p.label)
  for (let i = chapters.indexOf(c); i >= 0; i--) if (labels.includes(chapters[i].label)) return chapters[i].label
  return PHASES[0].label
}

/** The verdicts after which the ticket waits on the person. */
const WAITS = new Set(['missing_info', 'not_for_ai', 'already_done', 'stopped', 'to_rule', 'crashed', 'paused'])

/**
 * Each phase's state and word, read from the ticket's verdicts (the « started »
 * rows included) and its demo: for the side panel, which keeps the overview
 * when the session is hidden.
 */
export function phaseStatesOf(verdicts: (RouteVerdict & { id: number })[], demo: DemoFacts | null): { label: string; state: StateName; word: string }[] {
  return PHASES.map((p) => {
    if (p.step === 'demo') {
      const d = demo?.state ?? 'none'
      const state: StateName =
        d === 'passed' ? 'done' : d === 'running' ? 'active' : d === 'idle' || d === 'waitingOnYou' ? 'waitingOnYou' : d === 'backToCode' ? 'error' : 'pending'
      const word =
        d === 'none' || d === 'upcoming'
          ? t('agentsAtWork.toCome')
          : d === 'queued'
            ? t('agentsAtWork.queued')
            : demo && demo.total > 0
              ? t('agentsAtWork.demoScore', { ok: demo.done, total: demo.total })
              : ''
      return { label: p.label, state, word }
    }
    const own = verdicts.filter((v) => v.step === p.step)
    const started = own.filter((v) => v.verdict === 'started').at(-1)
    const real = own.filter((v) => v.verdict !== 'started').at(-1)
    if (started && (!real || real.id < started.id)) return { label: p.label, state: 'active' as StateName, word: t('agentsAtWork.atWork') }
    if (real) return { label: p.label, state: (WAITS.has(real.verdict) ? 'waitingOnYou' : 'done') as StateName, word: verdictWord(real.verdict) }
    return { label: p.label, state: 'pending' as StateName, word: t('agentsAtWork.toCome') }
  })
}

/** The demo's score, from the steps its subagent reported: « 4/6 vérifiées ». */
function demoScore(own: Chapter[]): string | null {
  const last = own.at(-1)
  if (!last) return null
  const steps = new Map<number, string>()
  let total = 0
  for (const c of last.highlights.flatMap((h) => (h.kind === 'card' ? [] : [h])))
    if (c.kind === 'verification') {
      if (c.n === 0) total = c.stepCount
      else steps.set(c.n, c.status)
    }
  for (const card of last.highlights.flatMap((h) => (h.kind === 'card' ? [h.card] : [])))
    for (const e of card.actions)
      if (e.kind === 'verification') {
        if (!e.n) total = e.stepCount ?? total
        else steps.set(e.n, e.status ?? '')
      }
  if (total === 0 && steps.size === 0) return null
  const ok = [...steps.values()].filter((s) => s === 'ok').length
  return t('agentsAtWork.demoScore', { ok, total: total || steps.size })
}

/** What an agent did last, newest at the bottom, the older lines fading: the work, live. */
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
