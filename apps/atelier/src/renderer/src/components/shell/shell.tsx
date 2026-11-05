import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { HomeData } from '../../../../shared/home'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { navigation, isProjectTool, type AppId } from '@/lib/navigation'
import { DesktopToast } from '@/components/ui/toast'
import { ProjectSquare } from '@/components/project/projectSquare'
import { play } from '@/components/shell/sounds'
import { AppIcon } from '@/components/shell/appIcon'
import { Home, LayoutDashboard, Plus, X } from '@/components/ui/icons'
import { Dialog, DialogClose, DialogSheet } from '@/components/ui/dialog'
import { Sidebar } from '@/components/shell/sidebar'
import { useSetupsUnderway } from '@/components/shell/setupsUnderway'
import { UserBar } from '@/components/shell/userBar'
import { HomeRecap } from '@/components/shell/homeRecap'
import { waitingIn, waitingOn, type Talk } from '@/components/shell/lists'
import { useUnfolded } from '@/components/shell/unfolded'
import { ProjectOverview } from '../project/overview'
import Conversation from '../conversation/conversation'
import { Me } from '@/components/conversation/members'
import { MissionSampleChannel } from '@/components/mission/channel'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/section-header'
import { type Place, type Panel, PLACE, LAST, read, readLast, keep, settled, projectOf } from '@/components/shell/place'
import { ProjectEntries, ProjectMenuItems } from '@/components/shell/columns'
import { ConversationList } from '@/components/shell/conversationList'
import { AppScreen } from '@/components/shell/appScreen'
import { SidePanel } from '@/components/shell/sidePanel'
import { keepPages, readPages, remember, type RecentPage } from '@/lib/recentPages'

/**
 * Jarvis in one window, shaped as Discord (GLOSSARY.md, 'The screen', 2026-10-27): no desktop, no bar, no floating
 * window. At the left the column of projects, then the side column — Home's channels of every project by state, or
 * the project's own: its overview, its discussions, its missions —, the user bar floating over the bottom of both;
 * the main area in the middle; the browser or the device in a panel at the right. The settings are a large modal
 * over it, adding a project is a dialog. It answers `navigation` as the desktop did, so a notification, the ⌘K or
 * the main process still lead somewhere: a mission to its channel, a ticket to its mission's channel and its panel.
 */
export default function Shell({
  projects,
  account,
  you,
  onSearch,
  renderApp,
  removeProject,
}: {
  projects: Project[]
  /** your GitHub account, for the user bar */
  account: string | null
  /** the name Home greets you by */
  you: string
  onSearch: () => void
  /** one of Jarvis's screens: the settings, a project's tool, the setup */
  renderApp: (app: AppId, project: Project | undefined, close: () => void) => React.ReactNode
  removeProject: (project: Project) => void
}): React.JSX.Element {
  // What every project does, and the discussions that never became missions: read every four seconds.
  const [home, setHome] = useState<HomeData | null>(null)
  const [discussions, setDiscussions] = useState<Awaited<ReturnType<typeof window.atelier.discussions>>>([])
  useEffect(() => {
    let alive = true
    const tick = (): void => {
      void window.atelier.home().then((d) => alive && setHome(d)).catch(() => undefined)
      void window.atelier.discussions().then((d) => alive && setDiscussions(d)).catch(() => undefined)
    }
    tick()
    const timer = setInterval(tick, 4000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])
  const ofMission = new Set((home?.missions ?? []).map((m) => m.session))
  const talks: Talk[] = discussions.flatMap((d) => {
    const p = projects.find((x) => x.path === d.project)
    return p && !ofMission.has(d.session) ? [{ ...d, projectName: p.name }] : []
  })

  const [place, setPlace] = useState<Place>(() => settled(read<Place>(PLACE, { kind: 'home' })))
  // Where each project was left: coming back to it goes there, as Discord does with a server's channel.
  const last = useRef<Record<string, Place>>(readLast())
  const go = (p: Place): void => {
    setSetup(null)
    setPlace(p)
    const project = projectOf(p)
    if (project) {
      last.current = { ...last.current, [project]: settled(p) }
      keep(LAST, last.current)
    }
  }
  useEffect(() => keep(PLACE, settled(place)), [place])
  const [panel, setPanel] = useState<Panel | null>(null)
  // The web pages shown in the panel, to open again from the rail once closed (lib/recentPages.ts); the device's last
  // address, the same way.
  const [pages, setPages] = useState<RecentPage[]>(readPages)
  const lastDevice = useRef('')
  const shown = useRef<Panel | null>(null)
  // A link followed inside the panel (its own change), not a page opened anew: the same entry moves on.
  const followed = useRef(false)
  useEffect(() => {
    const was = shown.current
    const inside = followed.current
    shown.current = panel
    followed.current = false
    if (panel?.kind === 'device' && panel.url) lastDevice.current = panel.url
    if (panel?.kind !== 'page') return
    setPages((list) => {
      const next = remember(list, { url: panel.url, title: panel.title ?? '', project: panel.project }, inside && was?.kind === 'page' ? was.url : '')
      if (next !== list) keepPages(next)
      return next
    })
  }, [panel])
  const [settings, setSettings] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const [setup, setSetup] = useState<{ app: 'setup' | 'revise'; project: string } | null>(null)

  // The project on screen; one removed meanwhile sends back to Home.
  const here = projectOf(place)
  const project = here ? projects.find((p) => p.path === here) : undefined
  // The projects being set up: their square says how far, a click goes back to their setup.
  const underway = useSetupsUnderway(projects)
  useEffect(() => {
    if (here && projects.length > 0 && !project) setPlace({ kind: 'home' })
  }, [here, projects, project])

  // The projects unfolded in the sidebar, and the missions of each, the one on screen's among them.
  const { isOpen, fold, unfold, missionsOf } = useUnfolded(here)
  const missions = missionsOf(here)
  const talksOf = (path: string): Talk[] => talks.filter((d) => d.project === path && !(missionsOf(path) ?? []).some((m) => m.session === d.session))

  const openProject = (path: string): void => go(last.current[path] && projects.some((p) => p.path === path) ? last.current[path] : { kind: 'overview', project: path })
  const openChannel = (path: string, session: string): void => go({ kind: 'channel', project: path, session })
  const startMission = (path: string): void => go({ kind: 'new', project: path, n: Date.now() })
  const openApp = (app: AppId, path = ''): void => {
    if (app === 'settings') return setSettings(true)
    if (app === 'setup' || app === 'revise') return setSetup({ app, project: path })
    if (path && isProjectTool(app)) return go({ kind: 'tool', project: path, tool: app })
    if (app === 'device') return setPanel({ kind: 'device', url: '' })
    if (app === 'consumption' || app === 'kit') return go({ kind: 'app', app })
    // The task manager is gone with the desktop (GLOSSARY.md): Home says what runs.
    go({ kind: 'home' })
  }

  // The shell's gestures, for what lives outside it: a session's page, a link, a notification, the ⌘K.
  // The design tool, on the project on screen: the panel shows it starting, then the editor once its server is up.
  const openDesign = (): void => {
    if (panel?.kind === 'design') return setPanel(null)
    const project = here ?? ''
    setPanel({ kind: 'design', project, url: '' })
    if (project) void window.atelier.openDesign(project).then((r) => setPanel((p) => (p?.kind === 'design' && p.project === project ? { ...p, url: 'url' in r ? r.url : '', missing: 'missing' in r } : p)))
  }
  const surface = useRef({ openProject, openChannel, startMission, openApp, setPanel })
  surface.current = { openProject, openChannel, startMission, openApp, setPanel }
  useEffect(() => {
    navigation.current = {
      openUrl: (url, project = '') => surface.current.setPanel({ kind: 'page', url, project }),
      showDevice: (url) => surface.current.setPanel({ kind: 'device', url }),
      showDesign: (url, project) => surface.current.setPanel({ kind: 'design', url, project }),
      openTicket: (project, session, ticket, label) => {
        surface.current.openChannel(project, session)
        surface.current.setPanel({ kind: 'ticket', project, session, ticket, label })
      },
      // A project whose setup isn't over opens on its setup assistant.
      openProject: (project) =>
        void window.atelier
          .foundation(project)
          .then((r) => (r.source === 'repo' && r.foundation ? surface.current.openProject(project) : surface.current.openApp('setup', project)))
          .catch(() => surface.current.openProject(project)),
      openMission: (project, session) => surface.current.openChannel(project, session),
      startMission: (project) => surface.current.startMission(project),
      openApp: (app, project) => surface.current.openApp(app, project),
      openAgent: (a) => surface.current.setPanel({ kind: 'agent', ...a }),
      openChanges: (c) => surface.current.setPanel({ kind: 'changes', ...c }),
    }
    return () => {
      navigation.current = null
    }
  }, [])

  // What starts waiting on you, told once: a toast — the project's square, the verb, one line —, a click opens the
  // channel; one short chime for what arrived together. Not for what already waited when Jarvis opened.
  const told = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!home) return
    const key = (w: HomeData['waiting'][number]): string => `${w.mission}:${w.kind}:${w.detail}`
    const now = new Set(home.waiting.map(key))
    if (told.current === null) {
      told.current = now
      return
    }
    const fresh = home.waiting.filter((w) => !told.current?.has(key(w)))
    if (fresh.length) play('message')
    for (const w of fresh) showWaiting(w)
    told.current = now
  }, [home])
  const showWaiting = (w: HomeData['waiting'][number]): void =>
    void toast.custom(
      (id) => (
        <DesktopToast
          square={<ProjectSquare project={w.project} name={w.projectName} size={28} />}
          title={`${t(`desktop.verb.${w.kind}`)} · ${w.label}`}
          tone="attention"
          line={w.kind === 'release' ? t('desktop.toastRelease', { detail: w.detail }) : w.kind === 'demo' ? t('desktop.toastTest') : w.detail || t('desktop.toastQuestion')}
          onOpen={() => {
            toast.dismiss(id)
            openChannel(w.project, w.session)
          }}
          onClose={() => toast.dismiss(id)}
        />
      ),
      { duration: 8000, unstyled: true },
    )
  // A handle for a script that drives Jarvis in development (scripts/capture.mjs, `window.jarvisDemo`).
  useEffect(() => {
    const w = window as unknown as { jarvisDemo?: { showWaiting: typeof showWaiting; go: typeof go; setPanel: typeof setPanel } }
    w.jarvisDemo = { showWaiting, go, setPanel }
    return () => {
      delete w.jarvisDemo
    }
  })

  const nameOf = (path: string): string => projects.find((p) => p.path === path)?.name ?? ''
  const setupProject = setup ? projects.find((p) => p.path === setup.project) : undefined

  return (
    <Me.Provider value={{ account }}>
    <div ref={root} className="absolute inset-0 flex flex-col overflow-hidden">
      {/* The Mac's three buttons sit on the sidebar's top, as Linear's: its first 40 px drag the window, no words — the
          page's head says where you are. */}
      <div aria-hidden className="absolute top-0 left-0 z-10 h-10 w-sidebar" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties} />

      <div className="relative flex min-h-0 flex-1 bg-base-lowest">
        <div className="flex shrink-0 flex-col pt-10">
          <Sidebar
            projects={projects}
            here={setup ? setup.project || null : here}
            place={place}
            home={home}
            talks={talks}
            underway={underway}
            waitingIn={(path) => waitingIn(home, talks, path)}
            isOpen={isOpen}
            entries={(p) =>
              setup?.project === p.path ? null : (
                <ProjectEntries
                  project={p}
                  place={place}
                  missions={missionsOf(p.path)}
                  talks={talksOf(p.path)}
                  waitingOn={(session) => waitingOn(home, talks, session)}
                  go={go}
                  onStart={() => startMission(p.path)}
                />
              )
            }
            menu={(p) => (
              <ProjectMenuItems
                project={p}
                go={go}
                onRemove={() => {
                  // A setup under way stops with it: no session left working on a project Jarvis forgot.
                  if (underway.has(p.path)) void window.atelier.stopProjectSession(p.path, 'setup')
                  if (here === p.path) go({ kind: 'home' })
                  removeProject(p)
                }}
              />
            )}
            onHome={() => go({ kind: 'home' })}
            onProject={(path) => {
              // A click on the project on screen folds it or unfolds it again; on another, opens it, the others staying unfolded.
              if (path === here && isOpen(path)) return fold(path)
              unfold(path)
              openProject(path)
            }}
            onSetUp={(path) => openApp('setup', path)}
            onAdd={() => openApp('setup')}
            onSearch={onSearch}
            onOpen={openChannel}
            pages={pages}
            browsing={panel?.kind === 'page'}
            onPage={(p) => setPanel({ kind: 'page', url: p.url, project: p.project, title: p.title })}
            onNewPage={() => setPanel({ kind: 'page', url: '', project: here ?? '' })}
            device={panel?.kind === 'device'}
            onDevice={() => setPanel(panel?.kind === 'device' ? null : { kind: 'device', url: lastDevice.current })}
            designing={panel?.kind === 'design'}
            onDesign={openDesign}
          />
        </div>

        {/* Adding a project, or its setup, as a page of its own (Theo, 2026-11-03: « hors de la popup, dans une page ») — it
            lasts tens of minutes; any other place left in the rail takes it away, the session going on. */}
        {setup ? (
          <div className="my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-card border border-region bg-pane">
            <PageHeader size="shell" mark={<Plus />} title={setupProject ? `${t(`desktop.app.${setup.app}`)} - ${setupProject.name}` : t('desktop.app.setup')} />
            {/* The user bar floats over its bottom left: the column there keeps clear of it, as a project's column does. */}
            <div className="flex min-h-0 flex-1 flex-col">{renderApp(setup.app, setupProject, () => setSetup(null))}</div>
          </div>
        ) : (
        // The column sits on the window's ground, dimmed; what is at work lies in one rounded panel beside it, the side
        // panel within (Theo, 2026-11-03: « moderne, à la Linear » — .scratch/linear-veille/veille.md).
        <div className="flex min-w-0 flex-1 overflow-hidden">
          <div className="my-2 mr-2 flex min-w-0 flex-1 overflow-hidden rounded-card border border-region bg-pane">
          <main className="flex min-w-0 flex-1 flex-col">
            {place.kind === 'home' || !project ? (
              place.kind === 'app' ? (
                <AppScreen app={place.app} />
              ) : (
                <>
                  <PageHeader size="shell" mark={<Home />} title={t('shell.home')} />
                  <HomeRecap home={home} talks={talks} projects={projects} you={you} onOpen={openChannel} onProject={openProject} />
                </>
              )
            ) : place.kind === 'overview' ? (
              <>
                <PageHeader size="shell" mark={<LayoutDashboard />} title={t('shell.overview')} sub={project.name} />
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                  <div className="mx-auto flex min-h-full w-full max-w-page flex-col">
                    <ProjectOverview
                      project={project}
                      missions={missions}
                      onOpen={(session) => openChannel(project.path, session)}
                      onStart={() => startMission(project.path)}
                      onDevice={() => setPanel({ kind: 'device', url: '' })}
                      onEntry={(entry) => go({ kind: 'list', project: project.path, of: entry })}
                    />
                  </div>
                </div>
              </>
            ) : place.kind === 'list' ? (
              <ConversationList of={place.of} project={project} missions={missions} talks={talksOf(project.path)} waitingOn={(session) => waitingOn(home, talks, session)} go={go} />
            ) : place.kind === 'tool' ? (
              <>
                <PageHeader size="shell" mark={<AppIcon app={place.tool} />} title={t(`desktop.app.${place.tool}`)} sub={project.name} />
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{renderApp(place.tool, project, () => go({ kind: 'overview', project: project.path }))}</div>
              </>
            ) : place.kind === 'sample' ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <MissionSampleChannel />
              </div>
            ) : place.kind === 'channel' || place.kind === 'new' ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <Conversation
                  key={place.kind === 'channel' ? `${project.path}:${place.session}` : `${project.path}:new:${place.n}`}
                  projects={projects}
                  title={place.kind === 'channel' ? ((missions ?? []).find((m) => m.session === place.session)?.title ?? talks.find((d) => d.session === place.session)?.title ?? '') : t('shell.starting')}
                  target={place.kind === 'channel' ? { project: project.path, session: place.session, fresh: false, n: 0 } : { project: project.path, session: null, fresh: true, n: place.n }}
                  // A fresh discussion becomes its channel once its session exists.
                  onSession={(session) => {
                    if (place.kind === 'new' && session) go({ kind: 'channel', project: project.path, session })
                  }}
                />
              </div>
            ) : null}
          </main>

          {panel && (
            <SidePanel
              panel={panel}
              projectName={panel.kind === 'device' ? '' : nameOf(panel.project)}
              projects={projects}
              onChange={(p) => {
                followed.current = true
                setPanel(p)
              }}
              onClose={() => setPanel(null)}
            />
          )}
          </div>
        </div>
        )}

        <UserBar account={account} onSettings={() => setSettings(true)} />
      </div>

      {/* The settings, a large modal over the window as Discord's (GLOSSARY.md): Escape, the × or a click on the veil
          closes them. Drawn inside the shell, so its tokens hold. */}
      <Dialog open={settings} onOpenChange={setSettings}>
        <DialogSheet container={root.current} title={t('shell.settings')} className="h-[min(900px,90%)] w-[min(1400px,90%)]">
          {settings && renderApp('settings', undefined, () => setSettings(false))}
          <DialogClose asChild>
            <Button
              variant="quiet"
              size="icon"
              type="button"
              title={`${t('shell.closeSettings')}  (Esc)`}
              aria-label={t('shell.closeSettings')}
              className="absolute top-6 right-6 rounded-full border-muted"
            >
              <X className="size-4" />
            </Button>
          </DialogClose>
        </DialogSheet>
      </Dialog>

    </div>
    </Me.Provider>
  )
}
