// One view of the main area — Home, a project's overview, a list, its design, a tool, a conversation —, drawn the same
// whether it is the main one or one of those open beside it.
import { useState } from 'react'
import { PaneHost } from '@/components/shell/paneHost'
import { Acted } from '@/lib/acted'
import type { HomeData } from '../../../../shared/home'
import type { Project } from '../../../../shared/types'
import type { Mission } from '../../lib/missions'
import { t } from '../../../../shared/i18n'
import type { AppId } from '@/lib/navigation'
import { AppIcon } from '@/components/shell/appIcon'
import { cn } from 'cn'
import { Swap, X } from '@/components/ui/icons'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { PAGE_ICON } from '@/components/shell/placeIcon'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/section-header'
import { HomeScene } from '@/components/shell/homeScene'
import { waitingOn, type Talk } from '@/components/shell/lists'
import { DesignPage } from '@/components/shell/designPage'
import { TodoPage } from '@/components/shell/todoPage'
import { ProjectOverview } from '../project/overview'
import Conversation, { handFirstImages } from '../conversation/conversation'
import { MissionSampleChannel } from '@/components/mission/channel'
import { ConversationList } from '@/components/shell/conversationList'
import { AppScreen } from '@/components/shell/appScreen'
import { ResizeEdge } from '@/components/shell/sidePanel'
import type { Panel, Place } from '@/components/shell/place'

export type Views = {
  projects: Project[]
  home: HomeData | null
  talks: Talk[]
  you: string
  missionsOf: (project: string | null) => Mission[] | null
  talksOf: (project: string) => Talk[]
  setPanel: (p: Panel | null) => void
  renderApp: (app: AppId, project: Project | undefined, close: () => void) => React.ReactNode
  /** the person acted in a view: its preview tab is kept (tabs.ts) */
  keep: (p: Place) => void
  /** adding a project: its scene (setup/kindScene.tsx) */
  addProject: () => void
}

/** A view, its own navigation going through `go`: a list's click opens the conversation in the same view. */
export function PlaceView({ place, go, v }: { place: Place; go: (p: Place) => void; v: Views }): React.JSX.Element | null {
  const project = 'project' in place ? v.projects.find((p) => p.path === place.project) : undefined
  const missions = v.missionsOf(project?.path ?? null)
  const openChannel = (path: string, session: string): void => go({ kind: 'channel', project: path, session })
  if (place.kind === 'home' || !project)
    return place.kind === 'app' ? (
      <AppScreen app={place.app} />
    ) : (
      <>
        <PageHeader size="shell" mark={<JarvisMark size={16} />} title={t('shell.home')} />
        <HomeScene home={v.home} talks={v.talks} projects={v.projects} you={v.you} onOpen={openChannel} onProject={(path) => go({ kind: 'overview', project: path })} onAddProject={v.addProject} />
      </>
    )
  switch (place.kind) {
    case 'overview':
      return (
        <>
          <PageHeader size="shell" mark={<PAGE_ICON.overview />} title={t('shell.overview')} sub={project.name} />
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <div className="flex min-h-full w-full flex-col">
              <ProjectOverview
                project={project}
                missions={missions}
                talks={v.talksOf(project.path)}
                waitingOn={(session) => waitingOn(v.home, v.talks, session)}
                onOpen={(session) => openChannel(project.path, session)}
                onSend={(text, images) => {
                  // A fresh discussion opened on these words, sent as its first message (conversation.tsx).
                  const n = Date.now()
                  handFirstImages(n, images.map((i) => ({ mediaType: i.mediaType, data: i.data })))
                  go({ kind: 'new', project: project.path, n, draft: text, send: true })
                }}
                onDevice={() => v.setPanel({ kind: 'device', url: '' })}
                onEntry={(entry) => go({ kind: 'list', project: project.path, of: entry })}
              />
            </div>
          </div>
        </>
      )
    case 'list':
      return <ConversationList key={`${project.path}:${place.of}`} of={place.of} project={project} missions={missions} talks={v.talksOf(project.path)} waitingOn={(session) => waitingOn(v.home, v.talks, session)} go={go} />
    case 'todos':
      return <TodoPage key={project.path} project={project} add={place.add} titleOf={(session) => channelTitle(project.path, session, v)} go={go} />
    case 'design':
      return <DesignPage key={project.path} project={project} onOpen={v.setPanel} onStart={(draft) => go({ kind: 'new', project: project.path, n: Date.now(), draft })} />
    case 'tool':
      return (
        <>
          <PageHeader size="shell" mark={<AppIcon app={place.tool} />} title={t(`desktop.app.${place.tool}`)} sub={project.name} />
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{v.renderApp(place.tool, project, () => go({ kind: 'overview', project: project.path }))}</div>
        </>
      )
    case 'sample':
      return (
        <div className="flex min-h-0 flex-1 flex-col">
          <MissionSampleChannel />
        </div>
      )
    case 'channel':
    case 'new':
      return (
        <div className="flex min-h-0 flex-1 flex-col">
          <Acted.Provider value={() => v.keep(place)}>
            <Conversation
              key={place.kind === 'channel' ? `${project.path}:${place.session}` : `${project.path}:new:${place.n}`}
              projects={v.projects}
              title={place.kind === 'channel' ? channelTitle(project.path, place.session, v) : t('shell.starting')}
              target={place.kind === 'channel' ? { project: project.path, session: place.session, fresh: false, n: 0 } : { project: project.path, session: null, fresh: true, n: place.n, draft: place.draft, send: place.send }}
              // A fresh discussion becomes its channel once its session exists.
              onSession={(session) => {
                if (place.kind === 'new' && session) go({ kind: 'channel', project: project.path, session })
              }}
            />
          </Acted.Provider>
        </div>
      )
    default:
      return null
  }
}

/** The same view anywhere: Home and the app screens by kind, a project's by its path and what it shows. */
export const samePlace = (a: Place, b: Place): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * Where a view sits among those on screen, drawn as their row of small columns, its own filled — in the accent when it
 * is the active one (Theo, 2026-11-05: the numbers read as counts, « très chelou avec le 2 du nombre de conv »).
 */
export function PaneMap({ n, of, active, className }: { n: number; of: number; active: boolean; className?: string }): React.JSX.Element {
  return (
    <span className={cn('flex shrink-0 items-center gap-px', className)} aria-label={t('shell.beside.shown', { n })} title={t('shell.beside.shown', { n })}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={cn('h-3 w-2 rounded-cell border', i + 1 === n ? (active ? 'border-accent bg-accent' : 'border-text-muted bg-text-muted') : 'border-text-faint/60')} />
      ))}
    </span>
  )
}

/**
 * One of the views on screen when there are several (Theo, 2026-11-05: « scinder mon écran entre une view design et
 * mission ou conversation », « je ne mettrais pas de limite »): a thin head with its place among them — the same as on
 * its entry in the sidebar —, lit when it is the active one, the one a click in the sidebar goes to; a click inside makes it
 * active. Beside the first: make it the first or close it, its left edge drags.
 */
export function Pane({
  n,
  of,
  place,
  go,
  v,
  active,
  onFocus,
  onMain,
  onClose,
}: {
  n: number
  /** how many views are on screen */
  of: number
  place: Place
  go: (p: Place) => void
  v: Views
  active: boolean
  onFocus: () => void
  onMain?: () => void
  onClose: () => void
}): React.JSX.Element {
  const [width, setWidth] = useState<number | null>(null)
  const [host, setHost] = useState<HTMLElement | null>(null)
  const title = placeTitle(place, v)
  return (
    <section
      ref={setHost}
      aria-label={title}
      onPointerDownCapture={onFocus}
      className={cn('relative flex min-w-0 flex-1 flex-col', n > 1 && 'border-l border-region')}
      style={width === null ? undefined : { flex: `0 0 ${width}px` }}
    >
      {n > 1 && <ResizeEdge onWidth={setWidth} />}
      <div className={cn('flex h-7 shrink-0 items-center gap-1.5 border-b pr-1 pl-2 text-xs select-none', active ? 'border-accent/40 bg-accent/10 text-default' : 'border-subtle bg-base-lowest text-muted')}>
        <PaneMap n={n} of={of} active={active} />
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {onMain && (
          <Button variant="quiet" size="icon-xs" type="button" onClick={onMain} title={t('shell.beside.main')} aria-label={t('shell.beside.main')}>
            <Swap />
          </Button>
        )}
        <Button variant="quiet" size="icon-xs" type="button" onClick={onClose} title={t('shell.beside.close')} aria-label={t('shell.beside.close')}>
          <X />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <PaneHost.Provider value={host}>
          <PlaceView place={place} go={go} v={v} />
        </PaneHost.Provider>
      </div>
    </section>
  )
}

/**
 * What a view shows, in a few words, for its tab in the bar and the head of a pane beside (Theo, 2026-11-12: « appwin-v2 »
 * three times said nothing): a project's page by the page then its project (« Discussions · aso-trendy »), a
 * conversation by its title alone.
 */
export function placeTitle(place: Place, v: Views): string {
  const { project, what } = placeParts(place, v)
  return project ? `${what} · ${project}` : what
}

/** The same in its two parts: the project a page belongs to, when it is a project's page, and the page or the conversation. */
export function placeParts(place: Place, v: Views): { project?: string; what: string } {
  const project = place.kind === 'channel' || place.kind === 'new' || place.kind === 'sample' || !('project' in place) ? undefined : v.projects.find((p) => p.path === place.project)?.name
  return { project, what: pageName(place, v) }
}

function pageName(place: Place, v: Views): string {
  switch (place.kind) {
    case 'home':
      return t('shell.home')
    case 'app':
      return t(`desktop.app.${place.app}`)
    case 'overview':
      return t('shell.overview')
    case 'list':
      return t(place.of === 'missions' ? 'shell.group.missions' : 'shell.group.discussions')
    case 'todos':
      return t('shell.todos')
    case 'design':
      return t('shell.design')
    case 'tool':
      return t(`desktop.app.${place.tool}`)
    case 'new':
      return t('shell.starting')
    case 'sample':
      return t('missionChannel.sampleRow')
    case 'channel':
      // Not known yet while Home is read the first time; known nowhere after, a discussion not named yet.
      return channelTitle(place.project, place.session, v) || (v.home ? t('shell.starting') : t('common.loading'))
  }
}

/**
 * A conversation's title, wherever it is known: its project's missions when they are read (the sidebar unfolds it), every
 * project's missions as Home reads them, the discussions; '' while none knows it — a discussion not named yet.
 */
export function channelTitle(project: string, session: string, v: Pick<Views, 'missionsOf' | 'home' | 'talks'>): string {
  return (
    (v.missionsOf(project) ?? []).find((m) => m.session === session)?.title ||
    v.home?.missions.find((m) => m.session === session)?.title ||
    v.talks.find((d) => d.session === session)?.title ||
    ''
  )
}
