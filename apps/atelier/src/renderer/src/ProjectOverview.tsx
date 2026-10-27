import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { Project, ProjectOverviewData, RepoLink } from '../../shared/types'
import type { HomeData } from '../../shared/home'
import { formatTokens, plainText } from '../../shared/format'
import { t } from '../../shared/i18n'
import { GROUPS, groupOf, nowOf, type Group, type Mission } from './lib/missions'
import { RelativeTime } from '@/components/design/misc'
import { ProgressStrip } from '@/components/bureau/missionHeader'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { useProjectIcon } from '@/components/design/projectIcon'
import { desktopSurface } from '@/components/bureau/windows'
import { Panel, Tile, Title } from '@/components/shell/homeRecap'
import { Button } from '@/components/ui/button'
import { ArrowRight, ChartBar, Chat, FolderOpen, GitBranch, GitPullRequest, Globe, LogoGithub, Rocket, Smartphone, Task, type LucideIcon } from '@/components/design/icons'
import StackLogo from './StackLogo'

const DAY = 86_400_000
const DAY_LABEL = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' })
/** The stacks that run on a phone: the overview offers the simulator for them. */
const MOBILE = ['Expo', 'React Native', 'Flutter', 'iOS', 'Android']

/**
 * A project at a glance, its salon « aperçu » (GLOSSARY.md, « L'écran »; Theo, 2026-10-27: « c'est très vide et pas
 * très bien construit »): who it is in a banner as a Discord server's — a soft ground drawn from its picture or its
 * name, its square over it, its name, its README's sentence, its stacks, its links —; what one does from here in a
 * row of action cards; what waits on you; what runs beside the state of its repo — branch, last commit, branches,
 * pull requests, last delivery and what is on its way —; its fortnight in four figures against the one before; what
 * happened lately. All read — in git, in Jarvis, in what its release agent declared —, never typed in. A near-empty
 * project still shows each block, with what it lacks said in words.
 */
export function ProjectOverview({
  project,
  missions,
  onOpen,
  onStart,
  onDevice,
  onEntry,
}: {
  project: Project
  missions: Mission[] | null
  onOpen: (session: string) => void
  /** a fresh discussion in the project: where a mission starts too */
  onStart: () => void
  /** the simulator in the right-hand panel */
  onDevice: () => void
  onEntry: (entry: 'missions' | 'discussions') => void
}): React.JSX.Element {
  const [overview, setOverview] = useState<ProjectOverviewData | null>(null)
  const [home, setHome] = useState<HomeData | null>(null)
  const [discussions, setDiscussions] = useState<Awaited<ReturnType<typeof window.atelier.discussions>>>([])
  const [repo, setRepo] = useState<RepoLink | null>(null)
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
    // Its GitHub side (open pull requests, default branch), once: it asks the network.
    setRepo(null)
    if (project.slug) void window.atelier.repoLinks([project.slug]).then((l) => alive && setRepo(l[0] ?? null)).catch(() => undefined)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [project.path, project.slug])

  const waiting = (home?.waiting ?? []).filter((w) => w.project === project.path)
  const ofMission = new Set((missions ?? []).map((m) => m.session))
  const ours = discussions.filter((d) => d.project === project.path && !ofMission.has(d.session))
  const running = (missions ?? [])
    .filter((m) => groupOf(m) !== 'done')
    .sort((a, b) => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)) || b.updated_at.localeCompare(a.updated_at))
  const stacks = [...new Set(project.scopes.filter((s) => s.kind === 'app').flatMap((s) => s.stacks.map((h) => h.stack)))].slice(0, 6)
  const links = overview?.delivery?.last?.links.filter((l) => l.kind === 'deploy' || l.kind === 'monitor' || l.kind === 'release') ?? []
  const prod = links.find((l) => l.kind === 'deploy')
  const mobile = stacks.some((s) => MOBILE.includes(s))

  return (
    <div className="@container flex flex-col gap-8 px-8 pt-6 pb-24">
      <Banner project={project} about={overview?.about ?? ''} stacks={stacks} links={links} />

      {/* What one does from here: the actions that can work for this project, no others. */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
        <Action icon={Chat} label={t('overview.action.discussion')} sub={t('overview.action.discussionSub')} onClick={onStart} />
        <Action icon={Rocket} label={t('overview.action.mission')} sub={t('overview.action.missionSub')} onClick={onStart} />
        {project.slug ? (
          <Action icon={LogoGithub} label={t('overview.action.repo')} sub={project.slug} mono onClick={() => window.open(`https://github.com/${project.slug}`)} />
        ) : (
          <Action icon={FolderOpen} label={t('overview.action.repo')} sub={t('overview.action.finder')} onClick={() => window.atelier.revealInFinder(project.path)} />
        )}
        {prod && <Action icon={Globe} label={t('overview.action.prod')} sub={prod.label} onClick={() => desktopSurface.current?.openUrl(prod.url, project.path)} />}
        {mobile && <Action icon={Smartphone} label={t('overview.action.device')} sub={t('overview.action.deviceSub')} onClick={onDevice} />}
      </div>

      {/* What waits on you, said in words, with the verb that leads to it in amber. */}
      {waiting.length > 0 && (
        <Panel title={t('overview.waiting')} count={waiting.length}>
          {waiting.map((w, k) => (
            <button key={k} type="button" onClick={() => onOpen(w.session)} className="group flex min-h-14 w-full min-w-0 items-center gap-3 rounded-control px-2.5 py-2 text-left transition-colors duration-120 hover:bg-shell-hover">
              <i aria-hidden className="mx-1.5 size-2.5 shrink-0 rounded-full bg-state-attention" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-row font-medium text-[var(--strong-foreground)]">{w.label}</span>
                {w.detail && <span className="truncate text-small text-muted-foreground">{plainText(w.detail)}</span>}
              </span>
              <span className="flex h-8 shrink-0 items-center gap-1.5 rounded-control border border-[var(--bureau-ambre-bord)] px-3 text-body font-medium text-state-attention-text transition-colors duration-120 group-hover:border-state-attention">
                {t(`overview.go.${w.kind}`)}
                <ArrowRight className="size-3.5" />
              </span>
            </button>
          ))}
        </Panel>
      )}

      {/* What runs, beside the state of the repo. */}
      <div className="grid grid-cols-1 gap-8 @min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <Panel title={t('overview.running')} count={running.length}>
          {running.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-8 text-center">
              <span className="grid size-11 place-items-center rounded-full bg-shell-raised text-muted-foreground">
                <Rocket className="size-5" />
              </span>
              <p className="max-w-[46ch] text-body text-muted-foreground">{t('overview.noMission')}</p>
              <Button size="sm" variant="outline" onClick={onStart}>
                <Chat />
                {t('overview.action.discussion')}
              </Button>
            </div>
          ) : (
            running.slice(0, 6).map((m) => <MissionRow key={m.id} mission={m} projectName={project.name} onOpen={() => onOpen(m.session)} />)
          )}
        </Panel>
        <RepoHealth overview={overview} branch={project.git.branch} repo={repo} pending={(overview?.delivery?.pending ?? 0) + waiting.filter((w) => w.kind === 'release').length} />
      </div>

      <Fortnight project={project.path} overview={overview} home={home} discussions={ours} />

      <Recent commits={overview?.commits ?? []} discussions={ours} missions={missions ?? []} onOpen={onOpen} onMore={() => onEntry('discussions')} />
    </div>
  )
}

/** A hue of the project's own, from its path: the ground of its banner when it has no picture. */
const hueOf = (key: string): number => [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)

/**
 * Who the project is, as a Discord server's head: a soft ground — its picture blurred to colours, else gradients of a
 * hue of its own —, its square over the ground's edge, its name, its README's sentence, its stacks, its links.
 */
function Banner({ project, about, stacks, links }: { project: Project; about: string; stacks: string[]; links: { kind: string; label: string; url: string }[] }): React.JSX.Element {
  const icon = useProjectIcon(project.path)
  const h = hueOf(project.path)
  return (
    <section className="overflow-hidden rounded-card border border-shell-hairline bg-shell-side">
      <div
        aria-hidden
        className="relative h-[136px] overflow-hidden"
        style={{
          background: `radial-gradient(60% 120% at 12% 0%, oklch(0.5 0.12 ${h} / 0.9), transparent 70%), radial-gradient(50% 110% at 88% 100%, oklch(0.42 0.1 ${(h + 60) % 360} / 0.8), transparent 70%), linear-gradient(120deg, oklch(0.3 0.06 ${h}), oklch(0.24 0.04 ${(h + 60) % 360}))`,
        }}
      >
        {icon && <img src={icon.url} alt="" draggable={false} className="absolute inset-0 size-full scale-[1.8] object-cover opacity-80 blur-3xl saturate-150" />}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[rgb(0_0_0/0.25)]" />
      </div>
      <div className="flex flex-col gap-3 px-6 pb-6">
        <div className="-mt-11 flex items-end gap-4">
          <span className="flex rounded-[20px] bg-shell-side p-1.5">
            <ProjectSquare project={project.path} name={project.name} size={84} radius="16px" />
          </span>
          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 pb-1">
            {links.map((l) => (
              <LinkPill key={l.url} icon={l.kind === 'monitor' ? ChartBar : Globe} label={l.label} onClick={() => desktopSurface.current?.openUrl(l.url, project.path)} />
            ))}
            {project.slug && <LinkPill icon={LogoGithub} label={project.slug} mono onClick={() => window.open(`https://github.com/${project.slug}`)} />}
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] leading-9 font-semibold tracking-[-0.02em] text-[var(--strong-foreground)]">{project.name}</h1>
          <p className="line-clamp-2 max-w-[72ch] text-reading text-muted-foreground">{about ? plainText(about) : t('overview.noAbout')}</p>
        </div>
        {stacks.length > 0 && (
          <span className="flex flex-wrap items-center gap-2 pt-1">
            {stacks.map((s) => (
              <span key={s} className="flex h-7 items-center gap-1.5 rounded-full bg-shell-raised pr-3 pl-2 text-body text-[var(--reading-foreground)]">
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
    <button type="button" onClick={onClick} className={cn('flex h-8 max-w-[240px] items-center gap-1.5 rounded-full bg-shell-raised px-3 text-[var(--reading-foreground)] transition-colors duration-120 hover:bg-shell-selected hover:text-[var(--strong-foreground)]', mono ? 'font-mono text-small' : 'text-body')}>
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  )
}

/** One thing to do from here: its icon on a round ground, its word, a grey line of what or where. */
function Action({ icon: Icon, label, sub, mono = false, onClick }: { icon: LucideIcon; label: string; sub: string; mono?: boolean; onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} className="group flex min-w-0 items-center gap-3 rounded-card border border-shell-hairline bg-shell-side px-3.5 py-3 text-left transition-colors duration-120 hover:bg-shell-raised">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-shell-raised text-[var(--reading-foreground)] transition-colors duration-120 group-hover:bg-shell-selected group-hover:text-[var(--strong-foreground)]">
        <Icon className="size-[18px]" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-row font-medium text-[var(--strong-foreground)]">{label}</span>
        <span className={cn('truncate text-muted-foreground', mono ? 'font-mono text-caption' : 'text-small')}>{sub}</span>
      </span>
    </button>
  )
}

/**
 * The repo, one fact a row: its branch, its last commit, its other branches, its open pull requests (GitHub, when it
 * answers), its last delivery to the end of its track and what is on its way.
 */
function RepoHealth({ overview, branch: known, repo, pending }: { overview: ProjectOverviewData | null; branch: string; repo: RepoLink | null; pending: number }): React.JSX.Element {
  // A main process older than the window reads only the fortnight: its newest commit, the branch the project list knows.
  const head = overview?.head === undefined ? overview?.commits[0] : overview.head
  const branch = overview?.branch || known
  const others = Math.max(0, (overview?.branches ?? 1) - 1)
  const last = overview?.delivery?.last
  return (
    <Panel title={t('overview.repo.title')}>
      <Fact icon={GitBranch} label={t('overview.repo.branch')}>
        <span className="truncate font-mono text-small text-[var(--strong-foreground)]">{branch || '—'}</span>
        {repo?.accessible && repo.defaultBranch && repo.defaultBranch !== branch && <span className="shrink-0 text-small text-muted-foreground">{t('overview.repo.default', { branch: repo.defaultBranch })}</span>}
      </Fact>
      <Fact icon={Task} label={t('overview.repo.head')} wide>
        {head ? (
          <span className="flex min-w-0 flex-col items-end">
            <span className="max-w-full truncate text-body text-[var(--strong-foreground)]" title={head.subject}>
              {head.subject}
            </span>
            <span className="flex max-w-full items-center gap-1.5 text-small text-muted-foreground">
              <span className="font-mono">{head.hash}</span>·<span className="truncate">{head.author}</span>·<RelativeTime date={head.at} className="shrink-0 font-mono" />
            </span>
          </span>
        ) : (
          <span className="text-body text-muted-foreground">{overview ? t('overview.repo.noCommit') : '…'}</span>
        )}
      </Fact>
      <Fact icon={GitBranch} label={t('overview.repo.branches')}>
        <span className="font-mono text-small text-[var(--strong-foreground)] tabular-nums">{overview?.branches === undefined ? '—' : others}</span>
      </Fact>
      {repo?.accessible && repo.openPrs !== null && (
        <Fact icon={GitPullRequest} label={t('overview.repo.prs')}>
          <span className="font-mono text-small text-[var(--strong-foreground)] tabular-nums">{repo.openPrs}</span>
        </Fact>
      )}
      <Fact icon={Rocket} label={t('overview.repo.delivered')}>
        {last ? (
          <span className="flex min-w-0 items-center gap-1.5 text-small text-[var(--strong-foreground)]">
            <span className="truncate">{last.stage}</span>·<RelativeTime date={last.at} className="shrink-0 font-mono text-muted-foreground" />
          </span>
        ) : (
          <span className="text-body text-muted-foreground">{overview?.delivery ? t('overview.repo.never') : '—'}</span>
        )}
      </Fact>
      <Fact icon={Globe} label={t('overview.repo.pending')}>
        {/* the shipments on their way, and those waiting on your yes */}
        <span className={cn('text-body', pending > 0 ? 'font-medium text-state-attention-text' : 'text-muted-foreground')}>{pending > 0 ? t('overview.repo.pendingCount', { count: pending }) : t('overview.repo.pendingNone')}</span>
      </Fact>
    </Panel>
  )
}

function Fact({ icon: Icon, label, wide = false, children }: { icon: LucideIcon; label: string; wide?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className={cn('flex min-w-0 items-center gap-3 rounded-control px-2.5', wide ? 'min-h-14 py-2' : 'h-10')}>
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <span className="shrink-0 text-body text-[var(--reading-foreground)]">{label}</span>
      <span className="flex min-w-0 flex-1 items-center justify-end gap-2">{children}</span>
    </div>
  )
}

/** « +2 vs 14 j d'avant », grey: more is neither good nor bad here. */
const versus = (now: number, before: number): string =>
  now === before ? t('overview.kpi.same') : t('overview.kpi.delta', { delta: `${now > before ? '+' : '−'}${Math.abs(now - before)}` })

/**
 * The fortnight in four figures against the fortnight before: commits — a bar a day under it when there are some —,
 * tickets shipped, discussions touched, tokens spent.
 */
function Fortnight({ project, overview, home, discussions }: { project: string; overview: ProjectOverviewData | null; home: HomeData | null; discussions: { updated_at: string }[] }): React.JSX.Element {
  const now = Date.now()
  const commits = overview?.commits ?? []
  const shippedIn = (from: number, to: number): number => (home?.tickets ?? []).filter((x) => x.project === project && x.shippedAt && Date.parse(x.shippedAt) >= from && Date.parse(x.shippedAt) < to).length
  const shipped = shippedIn(now - 14 * DAY, now + DAY)
  const talked = discussions.filter((d) => now - Date.parse(d.updated_at) < 14 * DAY).length
  const tokens = home?.projectTokens?.[project]
  const days = Array.from({ length: 14 }, (_, k) => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() - 13 + k)
    return d
  })
  const perDay = days.map((d) => commits.filter((c) => new Date(c.at).toDateString() === d.toDateString()).length)
  const top = Math.max(1, ...perDay)
  return (
    <section className="flex flex-col gap-3">
      <Title>{t('overview.fortnight')}</Title>
      <div className="grid grid-cols-2 gap-3 @min-[900px]:grid-cols-4">
        <Tile label={t('overview.kpi.commits')} value={String(commits.length)} foot={overview?.before === undefined ? t('overview.kpi.on14') : versus(commits.length, overview.before)}>
          {commits.length > 0 && (
            // A bar a day, the busiest at full height; a day at zero keeps a hairline so the days stay in place.
            <span className="mb-1 flex h-8 items-end gap-[3px]" role="img" aria-label={t('overview.kpi.perDay')}>
              {perDay.map((n, k) => (
                <i
                  key={k}
                  title={`${DAY_LABEL.format(days[k])} : ${t('overview.commits', { count: n })}`}
                  className={cn('flex-1 rounded-t-[3px] rounded-b-[1px]', n > 0 ? 'bg-state-active' : 'bg-shell-hairline')}
                  style={{ height: n > 0 ? `${Math.max(18, (n / top) * 100)}%` : 2 }}
                />
              ))}
            </span>
          )}
        </Tile>
        <Tile label={t('overview.kpi.shipped')} value={String(shipped)} foot={home ? versus(shipped, shippedIn(now - 28 * DAY, now - 14 * DAY)) : t('overview.kpi.on14')} />
        <Tile label={t('overview.kpi.discussions')} value={String(talked)} foot={t('overview.kpi.touched')} />
        <Tile label={t('overview.kpi.tokens')} value={tokens ? formatTokens(tokens) : '0'} foot={t('overview.kpi.on14')} />
      </div>
    </section>
  )
}

const GROUP_STATE: Record<Group, { dot: string; ink: string; word: Parameters<typeof t>[0] }> = {
  waiting: { dot: 'bg-state-attention', ink: 'font-medium text-state-attention-text', word: 'mission.state.waiting' },
  working: { dot: 'animate-pulse bg-state-active motion-reduce:animate-none', ink: 'text-state-active-text', word: 'mission.state.running' },
  discussion: { dot: 'bg-muted-foreground/50', ink: 'text-muted-foreground', word: 'mission.state.discussion' },
  paused: { dot: 'bg-muted-foreground/30', ink: 'text-muted-foreground', word: 'mission.state.paused' },
  done: { dot: 'bg-state-success', ink: 'text-muted-foreground', word: 'mission.state.done' },
}

/** A mission that runs: its state's dot, its title, what it does now, its tickets, the word of its state. */
function MissionRow({ mission: m, projectName, onOpen }: { mission: Mission; projectName: string; onOpen: () => void }): React.JSX.Element {
  const group = groupOf(m)
  const s = GROUP_STATE[group]
  return (
    <button type="button" onClick={onOpen} className="flex w-full min-w-0 items-center gap-3 rounded-control px-2.5 py-2.5 text-left transition-colors duration-120 hover:bg-shell-hover">
      <i aria-hidden className={cn('mx-1.5 size-2.5 shrink-0 self-start rounded-full mt-1.5', s.dot)} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-row font-medium text-[var(--strong-foreground)]">{m.title || t('mission.untitled')}</span>
        <span className="truncate text-small text-muted-foreground">{plainText(nowOf(m, group, projectName))}</span>
        {m.tickets.length > 0 && <ProgressStrip tickets={m.tickets} />}
      </span>
      <span className={cn('shrink-0 self-start pt-0.5 text-small', s.ink)}>{t(s.word).toLowerCase()}</span>
    </button>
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
    .slice(0, 8)
  if (events.length === 0) return null
  const ICON = { commit: GitBranch, discussion: Chat, mission: Rocket }
  return (
    <section className="flex flex-col gap-3">
      <span className="flex items-baseline justify-between gap-3 pr-1">
        <Title>{t('overview.recent')}</Title>
        {discussions.length > 0 && (
          <button type="button" onClick={onMore} className="text-small text-muted-foreground transition-colors duration-120 hover:text-[var(--strong-foreground)]">
            {t('overview.all')}
          </button>
        )}
      </span>
      <ul className="flex flex-col gap-0.5 rounded-card border border-shell-hairline bg-shell-side p-1.5">
        {events.map((e, k) => {
          const Icon = ICON[e.kind]
          const row = (
            <>
              <Icon className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate text-body text-[var(--reading-foreground)]">{e.title}</span>
              {e.fact && <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)]">{e.fact}</span>}
              <RelativeTime date={e.at} className="w-20 shrink-0 text-right font-mono text-small text-muted-foreground" />
            </>
          )
          return (
            <li key={k}>
              {e.session ? (
                <button type="button" onClick={() => onOpen(e.session as string)} className="flex h-10 w-full min-w-0 items-center gap-3 rounded-control px-2.5 text-left transition-colors duration-120 hover:bg-shell-hover">
                  {row}
                </button>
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
