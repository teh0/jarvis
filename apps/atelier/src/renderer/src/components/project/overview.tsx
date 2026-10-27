import { useEffect, useState } from 'react'
import type { Project, ProjectOverviewData, RepoLink } from '../../../../shared/types'
import type { HomeData } from '../../../../shared/home'
import { plainText } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { GROUPS, groupOf, type Mission } from '../../lib/missions'
import { navigation } from '@/lib/navigation'
import { Panel } from '@/components/shell/homeRecap'
import { Button } from '@/components/ui/button'
import { Row } from '@/components/ui/row'
import { ArrowRight, Chat, FolderOpen, Globe, LogoGithub, Rocket, Smartphone } from '@/components/ui/icons'
import { StateDot } from '@/components/ui/state-dot'
import { OverviewBanner, Action, OverviewMissionRow, Recent } from '@/components/project/overviewParts'
import { RepoHealth, Fortnight } from '@/components/project/overviewStats'

/** The stacks that run on a phone: the overview offers the simulator for them. */
const MOBILE = ['Expo', 'React Native', 'Flutter', 'iOS', 'Android']

/**
 * A project at a glance, its channel « aperçu » (GLOSSARY.md, « L'écran »; Theo, 2026-10-27: « c'est très vide et pas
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
      <OverviewBanner project={project} about={overview?.about ?? ''} stacks={stacks} links={links} />

      {/* What one does from here: the actions that can work for this project, no others. */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
        <Action icon={Chat} label={t('overview.action.discussion')} sub={t('overview.action.discussionSub')} onClick={onStart} />
        <Action icon={Rocket} label={t('overview.action.mission')} sub={t('overview.action.missionSub')} onClick={onStart} />
        {project.slug ? (
          <Action icon={LogoGithub} label={t('overview.action.repo')} sub={project.slug} mono onClick={() => window.open(`https://github.com/${project.slug}`)} />
        ) : (
          <Action icon={FolderOpen} label={t('overview.action.repo')} sub={t('overview.action.finder')} onClick={() => window.atelier.revealInFinder(project.path)} />
        )}
        {prod && <Action icon={Globe} label={t('overview.action.prod')} sub={prod.label} onClick={() => navigation.current?.openUrl(prod.url, project.path)} />}
        {mobile && <Action icon={Smartphone} label={t('overview.action.device')} sub={t('overview.action.deviceSub')} onClick={onDevice} />}
      </div>

      {/* What waits on you, said in words, with the verb that leads to it in amber. */}
      {waiting.length > 0 && (
        <Panel title={t('overview.waiting')} count={waiting.length}>
          {waiting.map((w, k) => (
            <Row
              key={k}
              variant="rich"
              onClick={() => onOpen(w.session)}
              mark={<StateDot state="attention" size="lg" className="mx-1.5" />}
              detail={w.detail && plainText(w.detail)}
              trailing={
                <span className="flex h-8 shrink-0 items-center gap-1.5 rounded-control border border-warning/45 px-3 text-body font-medium text-warning-text transition-colors duration-120 group-hover:border-warning">
                  {t(`overview.go.${w.kind}`)}
                  <ArrowRight className="size-3.5" />
                </span>
              }
            >
              {w.label}
            </Row>
          ))}
        </Panel>
      )}

      {/* What runs, beside the state of the repo. */}
      <div className="grid grid-cols-1 gap-8 @min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <Panel title={t('overview.running')} count={running.length}>
          {running.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-8 text-center">
              <span className="grid size-11 place-items-center rounded-full bg-surface-higher text-muted">
                <Rocket className="size-5" />
              </span>
              <p className="max-w-[46ch] text-body text-muted">{t('overview.noMission')}</p>
              <Button size="sm" variant="secondary" onClick={onStart}>
                <Chat />
                {t('overview.action.discussion')}
              </Button>
            </div>
          ) : (
            running.slice(0, 6).map((m) => <OverviewMissionRow key={m.id} mission={m} projectName={project.name} onOpen={() => onOpen(m.session)} />)
          )}
        </Panel>
        <RepoHealth overview={overview} branch={project.git.branch} repo={repo} pending={(overview?.delivery?.pending ?? 0) + waiting.filter((w) => w.kind === 'release').length} />
      </div>

      <Fortnight project={project.path} overview={overview} home={home} discussions={ours} />

      <Recent commits={overview?.commits ?? []} discussions={ours} missions={missions ?? []} onOpen={onOpen} onMore={() => onEntry('discussions')} />
    </div>
  )
}
