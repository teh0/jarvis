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
import { IconDialog } from '@/components/project/iconDialog'
import { Scene, SceneBlock, stillMotion } from '@/components/ui/scene'
import './overview.css'

/** The stacks that run on a phone: the overview offers the simulator for them. */
const MOBILE = ['Expo', 'React Native', 'Flutter', 'iOS', 'Android']

/**
 * A project at a glance, its 'overview' channel (GLOSSARY.md, 'The screen'; Theo, 2026-11-17: « plus alléchante », and
 * a conversation started right from it): who it is in an airy head — its square, its name, its README's sentence, its
 * links and stacks, what one opens from here in quiet icons —; then the discussions' own box to start one, a few ways
 * in under it; what waits on you, a card each; what to pick up again beside the state of its repo — branch, last commit,
 * deliveries, its fortnight in one line. All read — in git, in Jarvis, in what its release agent declared —, never typed
 * in. An empty project opens on the box, with what it lacks said in a few words. A scene (Theo, 2026-11-18: the life
 * from motion, not colours): the dots and the light behind its head, and under a second the square, the name, the
 * README's sentence writing itself, the box rising, then the blocks — the fortnight's bars growing in.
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

  // Open once the entrance is over: what starts waiting on you after it rises on its own.
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), 1200)
    return () => clearTimeout(timer)
  }, [])

  const waiting = (home?.waiting ?? []).filter((w) => w.project === project.path)
  const running = (missions ?? [])
    .filter((m) => groupOf(m) !== 'done')
    .sort((a, b) => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)) || b.updated_at.localeCompare(a.updated_at))
  const stacks = [...new Set(project.scopes.filter((s) => s.kind === 'app').flatMap((s) => s.stacks.map((h) => h.stack)))].slice(0, 6)
  const links = overview?.delivery?.last?.links.filter((l) => l.kind === 'deploy' || l.kind === 'monitor' || l.kind === 'release') ?? []
  const prod = links.find((l) => l.kind === 'deploy')
  const [iconOpen, setIconOpen] = useState(false)
  const actions: HeadAction[] = [
    { label: t('overview.action.finder'), icon: <FolderOpen />, onClick: () => window.atelier.revealInFinder(project.path) },
    ...(prod ? [{ label: t('overview.action.prod'), icon: <Globe />, onClick: () => navigation.current?.openUrl(prod.url, project.path) }] : []),
    ...(stacks.some((s) => MOBILE.includes(s)) ? [{ label: t('overview.action.device'), icon: <Smartphone />, onClick: onDevice }] : []),
  ]

  return (
    <Scene entrance className="overview-scene flex w-full min-w-0 flex-col">
      <div className="@container mx-auto flex w-full max-w-5xl flex-col gap-10 px-8 pt-10 pb-24">
      <div className="flex flex-col gap-8">
        <OverviewHeader project={project} about={overview ? overview.about : null} stacks={stacks} links={links} actions={actions} onIcon={() => setIconOpen(true)} typing={!stillMotion()} />
        {iconOpen && <IconDialog project={project.path} name={project.name} onClose={() => setIconOpen(false)} />}
        <div className="scene-rise" style={{ '--i': 0 } as React.CSSProperties}>
          <OverviewStart project={project.path} name={project.name} onSend={onSend} />
        </div>
      </div>

      {waiting.length > 0 && (
        <SceneBlock index={1}>
          <WaitingCards waiting={waiting} late={open} onOpen={onOpen} />
        </SceneBlock>
      )}

      <SceneBlock index={2} className="grid grid-cols-1 gap-10 @min-3xl:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <Resume missions={running} talks={talks} waitingOn={waitingOn} onOpen={onOpen} onMore={() => onEntry(running.length > 0 && talks.length === 0 ? 'missions' : 'discussions')} />
        <RepoCard
          overview={overview}
          branch={project.git.branch}
          repo={repo}
          pending={(overview?.delivery?.pending ?? 0) + waiting.filter((w) => w.kind === 'release').length}
          home={home}
          project={project.path}
          name={project.name}
          talks={talks}
        />
      </SceneBlock>
      </div>
    </Scene>
  )
}
