// The project overview's parts: its banner, its action cards, a running mission's row, its recent events.
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import { plainText } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { groupOf, nowOf, type Group, type Mission } from '@/lib/missions'
import { RelativeTime } from '@/components/ui/misc'
import { ProgressStrip } from '@/components/mission/header'
import { ProjectSquare } from '@/components/project/projectSquare'
import { useProjectIcon } from '@/components/project/projectIcon'
import { navigation } from '@/lib/navigation'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { Card } from '@/components/ui/card'
import { ChartBar, Chat, GitBranch, Globe, LogoGithub, Rocket, type LucideIcon } from '@/components/ui/icons'
import StackLogo from '@/components/project/stackLogo'
import { StateDot, type DotState } from '@/components/ui/state-dot'
import { SectionHeader } from '@/components/ui/section-header'

/** A hue of the project's own, from its path: the ground of its banner when it has no picture. */
const hueOf = (key: string): number => [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)

/**
 * Who the project is, as a Discord server's head: a soft ground — its picture blurred to colours, else gradients of a
 * hue of its own —, its square over the ground's edge, its name, its README's sentence, its stacks, its links.
 */
export function OverviewBanner({ project, about, stacks, links }: { project: Project; about: string; stacks: string[]; links: { kind: string; label: string; url: string }[] }): React.JSX.Element {
  const icon = useProjectIcon(project.path)
  const h = hueOf(project.path)
  return (
    <section className="overflow-hidden rounded-card border border-muted bg-input">
      <div
        aria-hidden
        className="project-banner relative h-[136px] overflow-hidden"
        style={{ '--hue': h, '--hue-2': (h + 60) % 360 } as React.CSSProperties}
      >
        {icon && <img src={icon.url} alt="" draggable={false} className="absolute inset-0 size-full scale-[1.8] object-cover opacity-80 blur-3xl saturate-150" />}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-bg-scrim/40" />
      </div>
      <div className="flex flex-col gap-3 px-6 pb-6">
        <div className="-mt-11 flex items-end gap-4">
          <span className="flex rounded-2xl bg-input p-1.5">
            <ProjectSquare project={project.path} name={project.name} size={84} radius="16px" />
          </span>
          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 pb-1">
            {links.map((l) => (
              <LinkPill key={l.url} icon={l.kind === 'monitor' ? ChartBar : Globe} label={l.label} onClick={() => navigation.current?.openUrl(l.url, project.path)} />
            ))}
            {project.slug && <LinkPill icon={LogoGithub} label={project.slug} mono onClick={() => window.open(`https://github.com/${project.slug}`)} />}
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-display font-semibold text-default">{project.name}</h1>
          <p className="line-clamp-2 max-w-[72ch] text-reading text-muted">{about ? plainText(about) : t('overview.noAbout')}</p>
        </div>
        {stacks.length > 0 && (
          <span className="flex flex-wrap items-center gap-2 pt-1">
            {stacks.map((s) => (
              <span key={s} className="flex h-7 items-center gap-1.5 rounded-full bg-surface-higher pr-3 pl-2 text-body text-default">
                <StackLogo stack={s} size={14} />
                {s}
              </span>
            ))}
          </span>
        )}
      </div>
    </section>
  )
}

function LinkPill({ icon: Icon, label, mono = false, onClick }: { icon: LucideIcon; label: string; mono?: boolean; onClick: () => void }): React.JSX.Element {
  return (
    <Pressable onClick={onClick} className={cn('flex h-8 max-w-[240px] items-center gap-1.5 rounded-full bg-surface-higher px-3 text-default transition-colors duration-120 hover:bg-selected hover:text-default', mono ? 'font-mono text-small' : 'text-body')}>
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </Pressable>
  )
}

/** One thing to do from here: its icon on a round ground, its word, a grey line of what or where. */
export function Action({ icon: Icon, label, sub, mono = false, onClick }: { icon: LucideIcon; label: string; sub: string; mono?: boolean; onClick: () => void }): React.JSX.Element {
  return (
    <Card tone="sunken" onClick={onClick} className="group flex min-w-0 items-center gap-3 px-3.5 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-higher text-default transition-colors duration-120 group-hover:bg-selected group-hover:text-default">
        <Icon className="size-[18px]" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body font-medium text-default">{label}</span>
        <span className={cn('truncate text-muted', mono ? 'font-mono text-small' : 'text-small')}>{sub}</span>
      </span>
    </Card>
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
export function OverviewMissionRow({ mission: m, projectName, onOpen }: { mission: Mission; projectName: string; onOpen: () => void }): React.JSX.Element {
  const group = groupOf(m)
  const s = GROUP_STATE[group]
  return (
    <Pressable onClick={onOpen} className="flex w-full min-w-0 items-center gap-3 rounded-control px-2.5 py-2.5 text-left transition-colors duration-120 hover:bg-hover">
      <StateDot state={s.dot} pulse={group === 'working'} size="lg" className="mx-1.5 mt-1.5 self-start" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-body font-medium text-default">{m.title || t('mission.untitled')}</span>
        <span className="truncate text-small text-muted">{plainText(nowOf(m, group, projectName))}</span>
        {m.tickets.length > 0 && <ProgressStrip tickets={m.tickets} />}
      </span>
      <span className={cn('shrink-0 self-start pt-0.5 text-small', s.ink)}>{t(s.word).toLowerCase()}</span>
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
          <Button variant="link" size="inline" type="button" onClick={onMore} className="text-small">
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
              <span className="min-w-0 flex-1 truncate text-body text-default">{e.title}</span>
              {e.fact && <span className="shrink-0 font-mono text-small text-faint">{e.fact}</span>}
              <RelativeTime date={e.at} className="w-20 shrink-0 text-right font-mono text-small text-muted" />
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
