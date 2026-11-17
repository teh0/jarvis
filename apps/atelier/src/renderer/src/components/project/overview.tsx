import { useEffect, useState } from 'react'
import type { Project, ProjectOverviewData, RepoLink } from '../../../../shared/types'
import type { HomeData } from '../../../../shared/home'
import { t } from '../../../../shared/i18n'
import { GROUPS, groupOf, type Mission } from '../../lib/missions'
import { navigation } from '@/lib/navigation'
import type { Talk } from '@/components/shell/lists'
import type { Pasted } from '@/components/conversation/composer'
import { FolderOpen, Globe, Smartphone } from '@/components/ui/icons'
import { OverviewHeader, Resume, WaitingCards, type HeadAction } from '@/components/project/overviewParts'
import { OverviewStart } from '@/components/project/overviewStart'
import { RepoCard } from '@/components/project/overviewStats'

/** The stacks that run on a phone: the overview offers the simulator for them. */
const MOBILE = ['Expo', 'React Native', 'Flutter', 'iOS', 'Android']

/**
 * A project at a glance, its 'overview' channel (GLOSSARY.md, 'The screen'; Theo, 2026-11-17: « plus alléchante », and
 * a conversation started right from it): who it is in an airy head — its square, its name, its README's sentence, its
 * links and stacks, what one opens from here in quiet icons —; then the discussions' own box to start one, a few ways
 * in under it; what waits on you, a card each; what to pick up again beside the state of its repo — branch, last commit,
 * deliveries, its fortnight in one line. All read — in git, in Jarvis, in what its release agent declared —, never typed
 * in. An empty project opens on the box, with what it lacks said in a few words.
 */
export function ProjectOverview({
  project,
  missions,
  talks,
  waitingOn,
  onOpen,
  onSend,
  onDevice,
  onEntry,
}: {
  project: Project
  missions: Mission[] | null
  /** its discussions that never became missions */
  talks: Talk[]
  /** how many things a session waits on you for */
  waitingOn: (session: string) => number
  onOpen: (session: string) => void
  /** a fresh discussion in the project, opened on these first words */
  onSend: (text: string, images: Pasted[]) => void
  /** the simulator in the right-hand panel */
  onDevice: () => void
  onEntry: (entry: 'missions' | 'discussions') => void
}): React.JSX.Element {
  const [overview, setOverview] = useState<ProjectOverviewData | null>(null)
  const [home, setHome] = useState<HomeData | null>(null)
  const [repo, setRepo] = useState<RepoLink | null>(null)
  useEffect(() => {
    let alive = true
    const read = (): void => {
      // A main process older than this window reads no overview: the page goes on without it.
      if (typeof window.atelier.projectOverview === 'function') void window.atelier.projectOverview(project.path).then((o) => alive && setOverview(o)).catch(() => undefined)
      void window.atelier.home().then((h) => alive && setHome(h)).catch(() => undefined)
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
  const running = (missions ?? [])
    .filter((m) => groupOf(m) !== 'done')
    .sort((a, b) => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)) || b.updated_at.localeCompare(a.updated_at))
  const stacks = [...new Set(project.scopes.filter((s) => s.kind === 'app').flatMap((s) => s.stacks.map((h) => h.stack)))].slice(0, 6)
  const links = overview?.delivery?.last?.links.filter((l) => l.kind === 'deploy' || l.kind === 'monitor' || l.kind === 'release') ?? []
  const prod = links.find((l) => l.kind === 'deploy')
  const actions: HeadAction[] = [
    { label: t('overview.action.finder'), icon: <FolderOpen />, onClick: () => window.atelier.revealInFinder(project.path) },
    ...(prod ? [{ label: t('overview.action.prod'), icon: <Globe />, onClick: () => navigation.current?.openUrl(prod.url, project.path) }] : []),
    ...(stacks.some((s) => MOBILE.includes(s)) ? [{ label: t('overview.action.device'), icon: <Smartphone />, onClick: onDevice }] : []),
  ]

  return (
    <div className="@container mx-auto flex w-full max-w-5xl flex-col gap-10 px-8 pt-10 pb-24">
      <div className="flex flex-col gap-8">
        <OverviewHeader project={project} about={overview?.about ?? ''} stacks={stacks} links={links} actions={actions} />
        <OverviewStart project={project.path} name={project.name} onSend={onSend} />
      </div>

      <WaitingCards waiting={waiting} onOpen={onOpen} />

      <div className="grid grid-cols-1 gap-10 @min-3xl:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <Resume missions={running} talks={talks} waitingOn={waitingOn} onOpen={onOpen} onMore={() => onEntry(running.length > 0 && talks.length === 0 ? 'missions' : 'discussions')} />
        <RepoCard
          overview={overview}
          branch={project.git.branch}
          repo={repo}
          pending={(overview?.delivery?.pending ?? 0) + waiting.filter((w) => w.kind === 'release').length}
          home={home}
          project={project.path}
          talks={talks}
        />
      </div>
    </div>
  )
}
