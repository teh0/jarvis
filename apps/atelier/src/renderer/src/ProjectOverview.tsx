import { useEffect, useMemo, useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import type { HomeData } from '../../shared/home'
import { plainText } from '../../shared/format'
import { t } from '../../shared/i18n'
import { GROUPS, groupOf, nowOf, shippedOf, type Group, type Mission } from './lib/missions'
import { RelativeTime } from '@/components/design/misc'
import { StateIcon, type StateName } from '@/components/design/state'
import { ProgressStrip } from '@/components/bureau/missionHeader'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { Chart } from '@/components/design/rich'
import { Button } from '@/components/ui/button'
import { ArrowRight, Chat, GitBranch, Rocket, SquareArrowOutUpRight, Task } from '@/components/design/icons'

/**
 * A project at a glance (Theo, 2026-10-26: « rendre la page d'un projet plus jolie et plus parlante »), the page its
 * window opens on: who it is — its square, its name, what it is in a sentence read in its README —; what waits on you,
 * said in words with the way to it; what runs, each mission with its tickets; its fortnight in a chart of commits;
 * and what happened lately, read in git and in Jarvis, never declared. It sums up and leads to the lists, it doesn't
 * repeat them.
 */
export function ProjectOverview({
  project,
  missions,
  onOpen,
  onStart,
  onEntry,
}: {
  project: Project
  missions: Mission[] | null
  onOpen: (session: string) => void
  onStart: () => void
  onEntry: (entry: 'missions' | 'discussions') => void
}): React.JSX.Element {
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof window.atelier.projectOverview>> | null>(null)
  const [home, setHome] = useState<HomeData | null>(null)
  const [discussions, setDiscussions] = useState<Awaited<ReturnType<typeof window.atelier.discussions>>>([])
  useEffect(() => {
    let alive = true
    const read = (): void => {
      // A main process older than this window reads no overview: the page goes on without it.
      if (typeof window.atelier.projectOverview === 'function') void window.atelier.projectOverview(project.path).then((o) => alive && setOverview(o)).catch(() => undefined)
      void window.atelier.home().then((h) => alive && setHome(h)).catch(() => undefined)
      void window.atelier.discussions().then((d) => alive && setDiscussions(d)).catch(() => undefined)
    }
    read()
    const timer = setInterval(read, 10_000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [project.path])

  const waiting = (home?.waiting ?? []).filter((w) => w.project === project.path)
  const ofMission = new Set((missions ?? []).map((m) => m.session))
  const ours = discussions.filter((d) => d.project === project.path && !ofMission.has(d.session))
  const running = (missions ?? [])
    .filter((m) => groupOf(m) !== 'done')
    .sort((a, b) => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)) || b.updated_at.localeCompare(a.updated_at))
  const commits = overview?.commits ?? []
  const shipped = (missions ?? []).reduce((n, m) => n + shippedOf(m).shipped, 0)

  return (
    <div className="@container flex flex-col gap-8 px-8 pt-8 pb-12">
      {/* Who it is. */}
      <header className="flex items-start gap-5">
        <ProjectSquare project={project.path} name={project.name} size={64} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h1 className="text-display font-semibold text-[var(--strong-foreground)]">{project.name}</h1>
          {overview?.about && <p className="max-w-[68ch] text-reading text-[var(--reading-foreground)]">{plainText(overview.about)}</p>}
          {/* The branch, the missions, the last shipment are the band's, above: not twice. Its repo alone, a way out. */}
          {project.slug && (
            <button type="button" onClick={() => window.open(`https://github.com/${project.slug}`)} className="flex w-fit items-center gap-1.5 font-mono text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
              <SquareArrowOutUpRight className="size-3.5" />
              {project.slug}
            </button>
          )}
        </div>
        <Button onClick={onStart} className="shrink-0">
          <Rocket />
          {t('missions.start')}
        </Button>
      </header>

      {/* What waits on you, said in words, with the way to it. */}
      {waiting.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionTitle>{t('overview.waiting')}</SectionTitle>
          <div className="flex flex-col gap-2">
            {waiting.map((w, k) => (
              <button
                key={k}
                type="button"
                onClick={() => onOpen(w.session)}
                className="group flex min-w-0 items-center gap-4 rounded-control border border-[var(--bureau-ambre-bord)] bg-[var(--state-attention-bg)] px-4 py-3 text-left transition-colors duration-120 hover:border-[var(--state-attention)]"
              >
                <StateIcon state="waitingOnYou" size={14} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-body font-medium text-[var(--strong-foreground)]">{w.label}</span>
                  {w.detail && <span className="line-clamp-2 text-small text-[var(--reading-foreground)]">{plainText(w.detail)}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-small font-medium text-state-attention-text">
                  {t(`overview.go.${w.kind}`)}
                  <ArrowRight className="size-3.5 transition-transform duration-120 group-hover:translate-x-0.5" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* What runs, beside the fortnight. */}
      <div className="grid grid-cols-1 gap-8 @min-[880px]:grid-cols-2">
        <section className="flex min-w-0 flex-col gap-3">
          <SectionTitle count={running.length} onMore={() => onEntry('missions')}>
            {t('overview.running')}
          </SectionTitle>
          {running.length === 0 ? (
            <p className="text-body text-[var(--bureau-ink-muted)]">{t('overview.noMission')}</p>
          ) : (
            <div className="flex flex-col overflow-hidden rounded-card border border-[var(--bureau-filet)]">
              {running.slice(0, 5).map((m, k) => (
                <MissionRow key={m.id} mission={m} projectName={project.name} first={k === 0} onOpen={() => onOpen(m.session)} />
              ))}
            </div>
          )}
        </section>
        <section className="flex min-w-0 flex-col gap-3">
          <SectionTitle>{t('overview.fortnight')}</SectionTitle>
          <div className="grid grid-cols-3 rounded-card border border-[var(--bureau-filet)]">
            <Figure value={commits.length} label={t('overview.commits', { count: commits.length })} />
            <Figure value={ours.filter((d) => Date.now() - Date.parse(d.updated_at) < 14 * 86_400_000).length} label={t('overview.discussions')} border />
            <Figure value={shipped} label={t('overview.shipped', { count: shipped })} border />
          </div>
          {commits.length > 0 && <CommitChart commits={commits} />}
        </section>
      </div>

      {/* What happened lately. */}
      <Recent commits={commits} discussions={ours} missions={missions ?? []} onOpen={onOpen} onMore={() => onEntry('discussions')} />
    </div>
  )
}

function SectionTitle({ children, count, onMore }: { children: React.ReactNode; count?: number; onMore?: () => void }): React.JSX.Element {
  return (
    <h2 className="flex items-baseline gap-2 text-heading font-semibold text-[var(--strong-foreground)]">
      {children}
      {count !== undefined && count > 0 && <span className="font-mono text-small font-normal text-[var(--bureau-ink-muted)] tabular-nums">{count}</span>}
      <span className="flex-1" />
      {onMore && (
        <button type="button" onClick={onMore} className="text-small font-normal text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
          {t('overview.all')}
        </button>
      )}
    </h2>
  )
}

/** A big figure and its word, one of three side by side. */
function Figure({ value, label, border = false }: { value: number; label: string; border?: boolean }): React.JSX.Element {
  return (
    <div className={cn('flex flex-col gap-1 px-4 py-3', border && 'border-l border-[var(--bureau-filet)]')}>
      <span className="font-display text-[24px] leading-8 text-[var(--strong-foreground)]">{value}</span>
      <span className="text-small text-[var(--bureau-ink-muted)]">{label}</span>
    </div>
  )
}

const GROUP_STATE: Record<Group, { state: StateName; word: Parameters<typeof t>[0] }> = {
  waiting: { state: 'waitingOnYou', word: 'mission.state.waiting' },
  working: { state: 'inProgress', word: 'mission.state.running' },
  discussion: { state: 'pending', word: 'mission.state.discussion' },
  paused: { state: 'stopped', word: 'mission.state.paused' },
  done: { state: 'done', word: 'mission.state.done' },
}

/** A mission that runs: its state, its title, what it does now, its tickets in cells. */
function MissionRow({ mission: m, projectName, first, onOpen }: { mission: Mission; projectName: string; first: boolean; onOpen: () => void }): React.JSX.Element {
  const group = groupOf(m)
  const { state, word } = GROUP_STATE[group]
  return (
    <button type="button" onClick={onOpen} className={cn('flex min-w-0 flex-col gap-1.5 px-4 py-3 text-left transition-colors duration-120 hover:bg-[var(--bureau-survol)]', !first && 'border-t border-[var(--bureau-filet)]')}>
      <span className="flex min-w-0 items-center gap-2">
        <StateIcon state={state} size={12} muted={group !== 'waiting' && group !== 'working'} />
        <span className="min-w-0 flex-1 truncate text-body font-medium text-[var(--strong-foreground)]">{m.title || t('mission.untitled')}</span>
        <span className={cn('shrink-0 text-small', group === 'waiting' ? 'font-medium text-state-attention-text' : group === 'working' ? 'text-state-active-text' : 'text-[var(--bureau-ink-muted)]')}>{t(word).toLowerCase()}</span>
      </span>
      <span className="line-clamp-1 pl-5 text-small text-[var(--bureau-ink-muted)]">{plainText(nowOf(m, group, projectName))}</span>
      {m.tickets.length > 0 && (
        <span className="pl-5">
          <ProgressStrip tickets={m.tickets} />
        </span>
      )}
    </button>
  )
}

const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' })

/** The fortnight's commits, a bar a day: the chart Jarvis draws in a conversation, on the project's own history. */
function CommitChart({ commits }: { commits: { at: string }[] }): React.JSX.Element {
  const source = useMemo(() => {
    const days: string[] = []
    const counts: number[] = []
    const today = new Date()
    for (let k = 13; k >= 0; k--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - k)
      days.push(DAY.format(d))
      counts.push(commits.filter((c) => new Date(c.at).toDateString() === d.toDateString()).length)
    }
    return JSON.stringify({ type: 'bar', x: days, series: [{ name: t('overview.commitsSeries'), data: counts }] })
  }, [commits])
  return (
    <div className="rounded-card border border-[var(--bureau-filet)] px-2 pt-2">
      <Chart source={source} bare height={150} />
    </div>
  )
}

type Event = { at: string; kind: 'commit' | 'discussion' | 'mission'; title: string; fact: string; session?: string }

/** What happened lately, newest first: commits, discussions, missions, in one thread of rows. */
function Recent({ commits, discussions, missions, onOpen, onMore }: { commits: { hash: string; at: string; subject: string; author: string }[]; discussions: { session: string; title: string; updated_at: string }[]; missions: Mission[]; onOpen: (session: string) => void; onMore: () => void }): React.JSX.Element | null {
  const events: Event[] = [
    ...commits.map((c) => ({ at: c.at, kind: 'commit' as const, title: c.subject, fact: c.hash })),
    ...discussions.map((d) => ({ at: d.updated_at, kind: 'discussion' as const, title: d.title || t('missions.untitled'), fact: '', session: d.session })),
    ...missions.map((m) => ({ at: m.updated_at, kind: 'mission' as const, title: m.title || t('mission.untitled'), fact: t('missions.card', { n: m.number ?? '' }), session: m.session })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 10)
  if (events.length === 0) return null
  const ICON = { commit: GitBranch, discussion: Chat, mission: Task }
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle onMore={onMore}>{t('overview.recent')}</SectionTitle>
      <ul className="flex flex-col">
        {events.map((e, k) => {
          const Icon = ICON[e.kind]
          const row = (
            <>
              <Icon className="size-4 shrink-0 text-[var(--bureau-ink-muted)]" />
              <span className="min-w-0 flex-1 truncate text-body text-[var(--reading-foreground)]">{e.title}</span>
              {e.fact && <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)]">{e.fact}</span>}
              <RelativeTime date={e.at} className="w-24 shrink-0 text-right font-mono text-small text-[var(--bureau-ink-muted)]" />
            </>
          )
          return (
            <li key={k}>
              {e.session ? (
                <button type="button" onClick={() => onOpen(e.session as string)} className="bureau-rang flex h-9 w-full min-w-0 items-center gap-3 px-2 text-left">
                  {row}
                </button>
              ) : (
                <span className="flex h-9 min-w-0 items-center gap-3 px-2">{row}</span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
