import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { HomeData } from '../../../../shared/home'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { navigation, isProjectTool, type AppId } from '@/lib/navigation'
import { DesktopToast } from '@/components/ui/toast'
import { ProjectSquare } from '@/components/project/projectSquare'
import { play } from '@/components/shell/sounds'
import { freshWaiting } from '@/components/shell/waitingToasts'
import { Plus, X } from '@/components/ui/icons'
import { Dialog, DialogClose, DialogContent, DialogSheet, DialogTitle } from '@/components/ui/dialog'
import { TodoList, useTodos } from '@/components/shell/todoPage'
import { Sidebar, useRail } from '@/components/shell/sidebar'
import { useSetupsUnderway } from '@/components/shell/setupsUnderway'
import { busyIn, listedTalks, waitingIn, waitingOn, type Talk } from '@/components/shell/lists'
import { useUnfolded } from '@/components/shell/unfolded'
import { Me } from '@/components/conversation/members'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/section-header'
import { type Place, type Panel, PLACE, LAST, BESIDE, read, readLast, keep, settled, projectOf } from '@/components/shell/place'
import { Pane, PlaceView, channelTitle, samePlace, type Views } from '@/components/shell/placeView'
import { ProjectEntries, ProjectMenuItems } from '@/components/shell/columns'
import { SidePanel } from '@/components/shell/sidePanel'
import { Taskbar } from '@/components/shell/taskbar'
import { unseenIn, useAnswered, useTabs, useTidyAtLaunch } from '@/components/shell/tabs'
import { useAskingSessions } from '@/components/question/elicitations'
import { KeptViews } from '@/components/shell/keptViews'
import { keepPages, readPages, remember, type RecentPage } from '@/lib/recentPages'
import { usePoll, useSteady } from '@/lib/poll'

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
  // What every project does, and the discussions that never became missions: read every four seconds while the window
  // shows, the whole window drawn again only when a reading changed (lib/poll.ts).
  const [home, setHome] = useSteady<HomeData | null>(null)
  const [discussions, setDiscussions] = useSteady<Awaited<ReturnType<typeof window.atelier.discussions>>>([])
  usePoll(
    (alive) => {
      void window.atelier.home().then((d) => alive() && setHome(d)).catch(() => undefined)
      void window.atelier.discussions().then((d) => alive() && setDiscussions(d)).catch(() => undefined)
    },
    4000,
    [],
  )
  const missionsKey = (home?.missions ?? []).map((m) => m.session).join('\n')
  const talks = useMemo(() => listedTalks(discussions, projects, new Set(missionsKey.split('\n'))), [discussions, projects, missionsKey])

  const [place, setPlace] = useState<Place>(() => settled(read<Place>(PLACE, { kind: 'home' })))
  const last = useRef<Record<string, Place>>(readLast()) // where each project was left: coming back to it goes there
  const tabs = useTabs()
  // The sessions waiting for a secret or an MCP server's request: their tab waits on you too.
  const askingFor = useAskingSessions()
  const go = (p: Place): void => {
    setSetup(null)
    setPlace((was) => {
      tabs.opened(was, p)
      return p
    })
    const project = projectOf(p)
    if (project) {
      last.current = { ...last.current, [project]: settled(p) }
      keep(LAST, last.current)
    }
  }
  useEffect(() => keep(PLACE, settled(place)), [place])
  const [panel, setPanel] = useState<Panel | null>(null)
  // The views beside the main one, remembered across launches; one already there isn't opened twice.
  const [beside, setBesideState] = useState<Place[]>(() => read<Place[]>(BESIDE, []).map(settled))
  const setBeside = (next: Place[]): void => {
    setBesideState(next)
    keep(BESIDE, next.map(settled))
  }
  // The views on screen, the main one first; the active one (the last clicked) is where the sidebar's clicks go.
  const panes = [place, ...beside]
  const [active, setActive] = useState(0)
  const focus = Math.min(active, panes.length - 1)
  const setPane = (i: number, p: Place): void => (i === 0 ? go(p) : setBeside(beside.map((x, j) => (j === i - 1 ? p : x))))
  const shownAt = (p: Place): number => panes.findIndex((x) => samePlace(x, p))
  useAnswered(home, talks, panes, tabs.mark) // a conversation that answers while you are elsewhere lights its tab
  // A click in the sidebar: a view already on screen becomes the active one, never opened twice; else the active one goes there.
  const railGo = (p: Place): void => (shownAt(p) >= 0 ? setActive(shownAt(p)) : setPane(focus, p))
  const openBeside = (p: Place): void => {
    if (shownAt(p) >= 0) return setActive(shownAt(p))
    setBeside([...beside, p])
    setActive(panes.length)
  }
  const swapPane = (i: number): void => {
    setBeside(beside.map((x, j) => (j === i - 1 ? place : x)))
    go(beside[i - 1])
    setActive(0)
  }
  const closePane = (i: number): void => {
    if (i === 0) {
      go(beside[0])
      setBeside(beside.slice(1))
    } else setBeside(beside.filter((_, j) => j !== i - 1))
    setActive((a) => (a >= i ? Math.max(0, a - 1) : a))
  }
  // The web pages shown in the panel, to open again from the rail once closed (lib/recentPages.ts); the device's last
  // address, the same way.
  const [pages, setPages] = useState<RecentPage[]>(readPages)
  const lastDevice = useRef<Panel>({ kind: 'device', url: '' })
  const shown = useRef<Panel | null>(null)
  // A link followed inside the panel (its own change), not a page opened anew: the same entry moves on.
  const followed = useRef(false)
  useEffect(() => {
    const was = shown.current
    const inside = followed.current
    shown.current = panel
    followed.current = false
    if (panel?.kind === 'device' && panel.url) lastDevice.current = panel
    if (panel?.kind !== 'page') return
    setPages((list) => {
      const next = remember(list, { url: panel.url, title: panel.title ?? '', project: panel.project }, inside && was?.kind === 'page' ? was.url : '')
      if (next !== list) keepPages(next)
      return next
    })
  }, [panel])
  const [settings, setSettings] = useState(false)
  const [rail, toggleRail] = useRail()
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
  const talksOf = (path: string): Talk[] => talks.filter((d) => d.project === path && !(missionsOf(path) ?? []).some((m) => m.session === d.session))

  const openProject = (path: string): void => go(last.current[path] && projects.some((p) => p.path === path) ? last.current[path] : { kind: 'overview', project: path })
  const openChannel = (path: string, session: string): void => go({ kind: 'channel', project: path, session })
  const startDiscussion = (path: string, draft?: string, send = false): void => go({ kind: 'new', project: path, n: Date.now(), ...(draft ? { draft, send } : {}) })
  const openApp = (app: AppId, path = ''): void => {
    if (app === 'settings') return setSettings(true)
    if (app === 'setup' || app === 'revise') return setSetup({ app, project: path })
    if (path && isProjectTool(app)) return go({ kind: 'tool', project: path, tool: app })
    if (app === 'device') return setPanel({ kind: 'device', url: '' })
    if (app === 'consumption' || app === 'kit' || app === 'git' || app === 'catalogue') return go({ kind: 'app', app })
    // The task manager is gone with the desktop (GLOSSARY.md): Home says what runs.
    go({ kind: 'home' })
  }

  // The shell's gestures, for what lives outside it: a session's page, a link, a notification, the ⌘K.
  const surface = useRef({ openProject, openChannel, startDiscussion, openApp, setPanel, go, openBeside })
  surface.current = { openProject, openChannel, startDiscussion, openApp, setPanel, go, openBeside }
  useEffect(() => {
    navigation.current = {
      openUrl: (url, project = '') => surface.current.setPanel({ kind: 'page', url, project }),
      showDevice: (url, _project, phone) => surface.current.setPanel({ kind: 'device', url, ...(phone && { phone }) }),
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
      startDiscussion: (project, draft, send) => surface.current.startDiscussion(project, draft, send),
      openApp: (app, project) => surface.current.openApp(app, project),
      openAgent: (a) => surface.current.setPanel({ kind: 'agent', ...a }),
      openChanges: (c) => surface.current.setPanel({ kind: 'changes', ...c }), openFolder: (f) => surface.current.setPanel({ kind: 'folder', ...f }),
      openDesign: (project) => surface.current.openBeside({ kind: 'design', project }),
      openTodos: (project) => surface.current.openBeside({ kind: 'todos', project }),
    }
    return () => {
      navigation.current = null
    }
  }, [])

  // What starts waiting on you, told once (waitingToasts.ts): a toast — the project's square, the verb, one line —, a
  // click opens the channel; one short chime for what arrived together.
  const told = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!home) return
    const { told: next, fresh } = freshWaiting(told.current, home.waiting)
    told.current = next
    if (fresh.length) play('message')
    for (const w of fresh) showWaiting(w)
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

  // At a launch, once what waits on you and what works is known, the tabs not seen for a day close (tabs.ts).
  useTidyAtLaunch(home !== null, () => tabs.tidy((p) => samePlace(p, place) || (p.kind === 'channel' && (busyIn(home, talks, p.session) || askingFor.has(p.session)))))
  const views: Views = { projects, home, talks, you, missionsOf, talksOf, setPanel, renderApp, keep: tabs.keep, addProject: () => openApp('setup') }
  // ⌘J: the « À faire » of the project on screen, in a window over it, from anywhere (Theo, 2026-12-09: « je suis
  // obligé de changer de page »); from Home, the first project. Again, or Escape, closes it.
  const [quickTodos, setQuickTodos] = useState<{ project: string; n: number } | null>(null)
  const todoProject = projects.find((p) => p.path === (projectOf(panes[focus]) ?? '')) ?? projects[0]
  const todoNow = useRef(todoProject)
  todoNow.current = todoProject
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'j') return
      e.preventDefault()
      const p = todoNow.current
      setQuickTodos((was) => (was || !p ? null : { project: p.path, n: Date.now() }))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const quickProject = quickTodos ? projects.find((p) => p.path === quickTodos.project) : undefined
  const nameOf = (path: string): string => projects.find((p) => p.path === path)?.name ?? ''
  const setupProject = setup ? projects.find((p) => p.path === setup.project) : undefined

  return (
    <Me.Provider value={{ account }}>
    <div ref={root} className="absolute inset-0 flex flex-col overflow-hidden">
      {/* The Mac's three buttons sit on the sidebar's top, as Linear's: its first 40 px drag the window, no words — the page's head says where you are. Folded into the rail, too narrow for them, the strip runs over the whole window and the page starts under it. */}
      <div aria-hidden className={`absolute top-0 left-0 z-10 h-10 ${rail ? 'w-full' : 'w-sidebar'}`} style={{ WebkitAppRegion: 'drag' } as React.CSSProperties} />

      <div className="relative flex min-h-0 flex-1 bg-base-lowest">
        <div className={`flex shrink-0 flex-col overflow-hidden pt-10 transition-[width] duration-150 ease-out motion-reduce:transition-none ${rail ? 'w-rail' : 'w-sidebar'}`}>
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
                  place={panes[focus]}
                  missions={missionsOf(p.path)}
                  talks={talksOf(p.path)}
                  waitingOn={(session) => waitingOn(home, talks, session)}
                  go={railGo}
                  shown={panes}
                  goBeside={openBeside}
                  onStart={() => startDiscussion(p.path)} rail={rail} unseen={(s) => unseenIn(tabs.list, s)}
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
            // A click on a project folds it or unfolds it, as Linear's teams, whatever is on screen (Theo, 2026-11-06: « ça ne ferme pas mais ça sélectionne un onglet »); its pages open from its entries.
            onProject={(path) => (isOpen(path) ? fold(path) : unfold(path))}
            onSetUp={(path) => openApp('setup', path)}
            onAdd={() => openApp('setup')}
            onSearch={onSearch}
            onOpen={openChannel}
            pages={pages}
            browsing={panel?.kind === 'page'}
            onPage={(p) => setPanel({ kind: 'page', url: p.url, project: p.project, title: p.title })}
            onNewPage={() => setPanel({ kind: 'page', url: '', project: here ?? '' })}
            device={panel?.kind === 'device'}
            onDevice={() => setPanel(panel?.kind === 'device' ? null : lastDevice.current)}
            onApp={(app) => go({ kind: 'app', app })}
            rail={rail} onRail={toggleRail} // folded into a rail of icons: its width alone moves, briefly
          />
        </div>

        {/* Adding a project, or its setup, as a page of its own (Theo, 2026-11-03: « hors de la popup, dans une page ») — it
            lasts tens of minutes; any other place left in the rail takes it away, the session going on. */}
        {setup ? (
          <div className={`${rail ? 'mt-10 mb-2' : 'my-2'} mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-card border border-region bg-pane`}>
            <PageHeader size="shell" mark={<Plus />} title={setupProject ? `${t(`desktop.app.${setup.app}`)} - ${setupProject.name}` : t('desktop.app.setup')} />
            <div className="flex min-h-0 flex-1 flex-col">{renderApp(setup.app, setupProject, () => setSetup(null))}</div>
          </div>
        ) : (
        // The column sits on the window's ground, dimmed; what is at work lies in one rounded panel beside it, the side
        // panel within (Theo, 2026-11-03: « moderne, à la Linear » — .scratch/linear-veille/veille.md).
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className={`${rail ? 'mt-10 mb-2' : 'my-2'} mr-2 flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-card border border-region bg-pane`}>
          {panes.length === 1 ? (
            <main className="relative flex min-w-0 flex-1 flex-col">
              <KeptViews place={place} tabs={tabs.list.map((x) => x.place)} render={(p) => <PlaceView place={p} go={go} v={views} />} />
            </main>
          ) : (
            // Several views side by side (⌘-click in the sidebar), as many as the person wants; the active one is lit.
            panes.map((pane, i) => (
              <Pane
                key={i}
                n={i + 1}
                of={panes.length}
                place={pane}
                v={views}
                active={i === focus}
                onFocus={() => setActive(i)}
                go={(p) => setPane(i, p)}
                onMain={i > 0 ? () => swapPane(i) : undefined}
                onClose={() => closePane(i)}
              />
            ))
          )}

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
      </div>
      <Taskbar
        tabs={tabs.list}
        place={place}
        v={views}
        waiting={(p) => p.kind === 'channel' && (waitingOn(home, talks, p.session) > 0 || askingFor.has(p.session))}
        shown={(p) => shownAt(p) >= 0}
        onShow={go}
        onClose={(p) => (samePlace(p, place) ? go(tabs.close(p)) : tabs.close(p))}
        onKeep={tabs.keep} onPin={tabs.pin} onSweep={(p, how) => tabs.sweep(p, how, place, go)}
        account={account} onSettings={() => setSettings(true)}
      />

      {quickProject && quickTodos && (
        <QuickTodos
          project={quickProject}
          n={quickTodos.n}
          titleOf={(session) => channelTitle(quickProject.path, session, views)}
          onClose={() => setQuickTodos(null)}
          go={(p) => {
            setQuickTodos(null)
            railGo(p)
          }}
        />
      )}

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

/** The « À faire » window ⌘J opens: the project's list, its field ready to type in. */
function QuickTodos({ project, n, titleOf, onClose, go }: { project: Project; n: number; titleOf: (session: string) => string; onClose: () => void; go: (p: Place) => void }): React.JSX.Element {
  const open = (useTodos(project.path) ?? []).filter((x) => !x.done_at).length
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[min(640px,80vh)] sm:max-w-xl"
        bodyClassName="flex min-h-0 flex-col gap-0 px-3 pt-0 pb-3"
        heading={
          <DialogTitle className="flex min-w-0 items-baseline gap-2 heading-md">
            {t('shell.todos')}
            {open > 0 && <span className="font-normal text-muted tabular-nums">{open}</span>}
            <span className="min-w-0 truncate text-sm font-normal text-muted">{project.name}</span>
          </DialogTitle>
        }
      >
        <TodoList project={project} focus={n} titleOf={titleOf} go={go} />
      </DialogContent>
    </Dialog>
  )
}
