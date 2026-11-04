// The project overview's parts: its head, a running mission's row, its recent events.
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import { plainText } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { groupOf, nowOf, type Group, type Mission } from '@/lib/missions'
import { RelativeTime } from '@/components/ui/misc'
import { ProgressStrip } from '@/components/mission/header'
import { ProjectSquare } from '@/components/project/projectSquare'
import { navigation } from '@/lib/navigation'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { ChartBar, Chat, FolderOpen, GitBranch, Globe, LogoGithub, Rocket } from '@/components/ui/icons'
import StackLogo from '@/components/project/stackLogo'
import { StateDot, type DotState } from '@/components/ui/state-dot'
import { SectionHeader } from '@/components/ui/section-header'

/**
 * Who the project is, as a Linear project's head (Theo, 2026-11-04: the banner and the action cards, not Linear's): its
 * square at 40, its name, its README's sentence; under them its links and stacks as small quiet chips; at its right what
 * one does from here — a new discussion, the device for a phone's stack.
 */
export function OverviewHeader({ project, about, stacks, links, actions }: { project: Project; about: string; stacks: string[]; links: { kind: string; label: string; url: string }[]; actions: React.ReactNode }): React.JSX.Element {
  return (
    <header className="flex flex-col gap-4">
      <div className="flex items-start gap-4">
        <ProjectSquare project={project.path} name={project.name} size={40} radius="10px" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="heading-lg text-strong">{project.name}</h1>
          <p className="line-clamp-2 max-w-[72ch] text-sm text-muted">{about ? plainText(about) : t('overview.noAbout')}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {project.slug ? (
          <Property icon={<LogoGithub className="size-3.5" />} label={project.slug} mono onClick={() => window.open(`https://github.com/${project.slug}`)} />
        ) : (
          <Property icon={<FolderOpen className="size-3.5" />} label={t('overview.action.finder')} onClick={() => window.atelier.revealInFinder(project.path)} />
        )}
        {links.map((l) => (
          <Property key={l.url} icon={l.kind === 'monitor' ? <ChartBar className="size-3.5" /> : <Globe className="size-3.5" />} label={l.label} onClick={() => navigation.current?.openUrl(l.url, project.path)} />
        ))}
        {stacks.map((s) => (
          <Property key={s} icon={<StackLogo stack={s} size={14} />} label={s} />
        ))}
      </div>
    </header>
  )
}

/** A property of the project in its head: its icon, its word, a hairline round it; a link when it leads somewhere. */
function Property({ icon, label, mono = false, onClick }: { icon: React.ReactNode; label: string; mono?: boolean; onClick?: () => void }): React.JSX.Element {
  const cls = cn('flex h-7 max-w-64 items-center gap-1.5 rounded-control border border-subtle px-2 text-default', mono ? 'font-mono text-xs' : 'text-xs')
  const inside = (
    <>
      <span className="flex shrink-0 text-muted">{icon}</span>
      <span className="truncate">{label}</span>
    </>
  )
  return onClick ? (
    <Pressable onClick={onClick} className={cn(cls, 'transition-colors duration-120 hover:border-normal hover:bg-hover')}>
      {inside}
    </Pressable>
  ) : (
    <span className={cls}>{inside}</span>
  )
}

const GROUP_STATE: Record<Group, { dot: DotState; ink: string; word: Parameters<typeof t>[0] }> = {
  waiting: { dot: 'attention', ink: 'font-medium text-warning-text', word: 'mission.state.waiting' },
  working: { dot: 'active', ink: 'text-accent-text', word: 'mission.state.running' },
  discussion: { dot: 'neutral', ink: 'text-muted', word: 'mission.state.discussion' },
  paused: { dot: 'idle', ink: 'text-muted', word: 'mission.state.paused' },
  done: { dot: 'success', ink: 'text-muted', word: 'mission.state.done' },
}

/** A mission that runs: its state's dot, its title, what it does now, its tickets, the word of its state. */
export function OverviewMissionRow({ mission: m, onOpen }: { mission: Mission; onOpen: () => void }): React.JSX.Element {
  const group = groupOf(m)
  const s = GROUP_STATE[group]
  return (
    <Pressable onClick={onOpen} className="flex w-full min-w-0 items-center gap-3 rounded-control px-2.5 py-2.5 text-left transition-colors duration-120 hover:bg-hover">
      <StateDot state={s.dot} pulse={group === 'working'} size="lg" className="mx-1.5 mt-1.5 self-start" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-sm font-medium text-default">{m.title || t('mission.untitled')}</span>
        <span className="truncate text-xs text-muted">{plainText(nowOf(m, group))}</span>
        {m.tickets.length > 0 && <ProgressStrip tickets={m.tickets} gates={m.gates} />}
      </span>
      <span className={cn('shrink-0 self-start pt-0.5 text-xs', s.ink)}>{t(s.word).toLowerCase()}</span>
    </Pressable>
  )
}

type Event = { at: string; kind: 'commit' | 'discussion' | 'mission'; title: string; fact: string; session?: string }

/** What happened lately, newest first: commits, discussions, missions, in one thread of rows. */
export function Recent({ commits, discussions, missions, onOpen, onMore }: { commits: { hash: string; at: string; subject: string; author: string }[]; discussions: { session: string; title: string; updated_at: string }[]; missions: Mission[]; onOpen: (session: string) => void; onMore: () => void }): React.JSX.Element | null {
  const events: Event[] = [
    ...commits.map((c) => ({ at: c.at, kind: 'commit' as const, title: c.subject, fact: c.hash })),
    ...discussions.map((d) => ({ at: d.updated_at, kind: 'discussion' as const, title: d.title || t('missions.untitled'), fact: '', session: d.session })),
    ...missions.map((m) => ({ at: m.updated_at, kind: 'mission' as const, title: m.title || t('mission.untitled'), fact: t('missions.card', { n: m.number ?? '' }), session: m.session })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8)
  if (events.length === 0) return null
  const ICON = { commit: GitBranch, discussion: Chat, mission: Rocket }
  return (
    <section className="flex flex-col gap-3">
      <span className="flex items-baseline justify-between gap-3 pr-1">
        <SectionHeader>{t('overview.recent')}</SectionHeader>
        {discussions.length > 0 && (
          <Button variant="link" size="inline" type="button" onClick={onMore} className="text-xs">
            {t('overview.all')}
          </Button>
        )}
      </span>
      <ul className="flex flex-col gap-0.5 rounded-card border border-muted bg-input p-1.5">
        {events.map((e, k) => {
          const Icon = ICON[e.kind]
          const row = (
            <>
              <Icon className="size-4 shrink-0 text-muted" />
              <span className="min-w-0 flex-1 truncate text-sm text-default">{e.title}</span>
              {e.fact && <span className="shrink-0 font-mono text-xs text-faint">{e.fact}</span>}
              <RelativeTime date={e.at} className="w-20 shrink-0 text-right font-mono text-xs text-muted" />
            </>
          )
          return (
            <li key={k}>
              {e.session ? (
                <Pressable onClick={() => onOpen(e.session as string)} className="flex h-10 w-full min-w-0 items-center gap-3 rounded-control px-2.5 text-left transition-colors duration-120 hover:bg-hover">
                  {row}
                </Pressable>
              ) : (
                <span className="flex h-10 min-w-0 items-center gap-3 px-2.5">{row}</span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
