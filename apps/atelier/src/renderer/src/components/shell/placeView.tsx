// One view of the main area — Home, a project's overview, a list, its design, a tool, a conversation —, drawn the same
// whether it is the main one or one of those open beside it.
import { useState } from 'react'
import type { HomeData } from '../../../../shared/home'
import type { Project } from '../../../../shared/types'
import type { Mission } from '../../lib/missions'
import { t } from '../../../../shared/i18n'
import type { AppId } from '@/lib/navigation'
import { AppIcon } from '@/components/shell/appIcon'
import { Home, LayoutDashboard, SplitScreen, Swap, X } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/section-header'
import { HomeRecap } from '@/components/shell/homeRecap'
import { waitingOn, type Talk } from '@/components/shell/lists'
import { DesignPage } from '@/components/shell/designPage'
import { ProjectOverview } from '../project/overview'
import Conversation from '../conversation/conversation'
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
  setPanel: (p: Panel) => void
  renderApp: (app: AppId, project: Project | undefined, close: () => void) => React.ReactNode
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
        <PageHeader size="shell" mark={<Home />} title={t('shell.home')} />
        <HomeRecap home={v.home} talks={v.talks} projects={v.projects} you={v.you} onOpen={openChannel} onProject={(path) => go({ kind: 'overview', project: path })} />
      </>
    )
  switch (place.kind) {
    case 'overview':
      return (
        <>
          <PageHeader size="shell" mark={<LayoutDashboard />} title={t('shell.overview')} sub={project.name} />
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <div className="mx-auto flex min-h-full w-full max-w-page flex-col">
              <ProjectOverview
                project={project}
                missions={missions}
                onOpen={(session) => openChannel(project.path, session)}
                onStart={() => go({ kind: 'new', project: project.path, n: Date.now() })}
                onDevice={() => v.setPanel({ kind: 'device', url: '' })}
                onEntry={(entry) => go({ kind: 'list', project: project.path, of: entry })}
              />
            </div>
          </div>
        </>
      )
    case 'list':
      return <ConversationList of={place.of} project={project} missions={missions} talks={v.talksOf(project.path)} waitingOn={(session) => waitingOn(v.home, v.talks, session)} go={go} />
    case 'design':
      return <DesignPage key={project.path} project={project} onOpen={(url) => v.setPanel({ kind: 'page', url, project: project.path })} />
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
          <Conversation
            key={place.kind === 'channel' ? `${project.path}:${place.session}` : `${project.path}:new:${place.n}`}
            projects={v.projects}
            title={place.kind === 'channel' ? ((missions ?? []).find((m) => m.session === place.session)?.title ?? v.talks.find((d) => d.session === place.session)?.title ?? '') : t('shell.starting')}
            target={place.kind === 'channel' ? { project: project.path, session: place.session, fresh: false, n: 0 } : { project: project.path, session: null, fresh: true, n: place.n }}
            // A fresh discussion becomes its channel once its session exists.
            onSession={(session) => {
              if (place.kind === 'new' && session) go({ kind: 'channel', project: project.path, session })
            }}
          />
        </div>
      )
    default:
      return null
  }
}

/** The same view anywhere: Home and the app screens by kind, a project's by its path and what it shows. */
export const samePlace = (a: Place, b: Place): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * A view open beside the main one (Theo, 2026-11-05: « scinder mon écran entre une view design et mission ou
 * conversation », « je ne mettrais pas de limite »): a thin head to make it the main one or close it; its left edge
 * drags.
 */
export function BesidePane({ place, go, v, title, onMain, onClose }: { place: Place; go: (p: Place) => void; v: Views; title: string; onMain: () => void; onClose: () => void }): React.JSX.Element {
  const [width, setWidth] = useState<number | null>(null)
  return (
    <section aria-label={title} className="relative flex min-w-0 flex-1 flex-col border-l border-region" style={width === null ? undefined : { flex: `0 0 ${width}px` }}>
      <ResizeEdge onWidth={setWidth} />
      <div className="flex h-7 shrink-0 items-center gap-1.5 border-b border-subtle bg-base-lowest pr-1 pl-3 text-xs text-muted select-none">
        <SplitScreen className="size-3.5 shrink-0 text-faint" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{title}</span>
        <Button variant="quiet" size="icon-xs" type="button" onClick={onMain} title={t('shell.beside.main')} aria-label={t('shell.beside.main')}>
          <Swap />
        </Button>
        <Button variant="quiet" size="icon-xs" type="button" onClick={onClose} title={t('shell.beside.close')} aria-label={t('shell.beside.close')}>
          <X />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <PlaceView place={place} go={go} v={v} />
      </div>
    </section>
  )
}

/** What a view shows, in a few words, for the head of a pane beside: its page, and its project. */
export function placeTitle(place: Place, v: Views): string {
  const project = 'project' in place ? v.projects.find((p) => p.path === place.project) : undefined
  const of = (what: string): string => (project ? `${what} · ${project.name}` : what)
  switch (place.kind) {
    case 'home':
    case 'app':
      return t('shell.home')
    case 'overview':
      return of(t('shell.overview'))
    case 'list':
      return of(t(place.of === 'missions' ? 'shell.group.missions' : 'shell.group.discussions'))
    case 'design':
      return of(t('shell.design'))
    case 'tool':
      return of(t(`desktop.app.${place.tool}`))
    case 'new':
      return of(t('shell.starting'))
    case 'sample':
    case 'channel': {
      const session = place.kind === 'channel' ? place.session : ''
      return of((v.missionsOf(place.project) ?? []).find((m) => m.session === session)?.title || v.talks.find((d) => d.session === session)?.title || t('shell.untitled'))
    }
  }
}
