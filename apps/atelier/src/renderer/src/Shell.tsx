import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { toast } from 'sonner'
import type { HomeData } from '../../shared/home'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { PROJECT_TOOLS, desktopSurface, isProjectTool, type AppId, type ProjectTool } from '@/components/bureau/windows'
import { DesktopToast } from '@/components/bureau/toast'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { JarvisMark } from '@/components/design/jarvisMark'
import { EmptyState } from '@/components/bureau/pane'
import { play } from '@/components/bureau/sounds'
import { AppIcon } from '@/components/bureau/appIcon'
import { ChartBar, Chat, ChevronDown, FolderOpen, LayoutDashboard, Rocket, Search, Trash2, X } from '@/components/design/icons'
import { Shortcut } from '@/components/design/misc'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { ProjectRail } from '@/components/shell/projectRail'
import { Category, EmptyRow, SalonRow } from '@/components/shell/rows'
import { UserBar } from '@/components/shell/userBar'
import { HomeRecap, greetingOf } from '@/components/shell/homeRecap'
import { homeGroups, waitingIn, waitingOn, type HomeSalon, type Talk } from '@/components/shell/lists'
import { GROUPS, groupOf, type Mission } from './lib/missions'
import { ProjectOverview } from './ProjectOverview'
import Conversation from './Chat'
import { AgentThread } from './ChatThread'
import { Me } from '@/components/conversation/members'
import { ShellPanel } from '@/components/shell/panelSlot'
import { MissionSampleSalon } from '@/components/mission/salon'
import { SHOW_SWITCHER } from '@/components/mission/variant'
import Browser from './Browser'
import { DeviceStart } from './DeviceStart'
import TicketWindow from './TicketWindow'
import Trash from './Trash'

/** Where the main area is: Accueil, a project's overview or one of its tools, a salon, a fresh discussion, a screen of Jarvis. */
type Place =
  | { kind: 'home' }
  | { kind: 'overview'; project: string }
  | { kind: 'tool'; project: string; tool: ProjectTool }
  | { kind: 'salon'; project: string; session: string }
  | { kind: 'new'; project: string; n: number }
  /** in development only: the System page's mission in the salon, to compare its versions with five tickets */
  | { kind: 'sample'; project: string }
  | { kind: 'app'; app: 'system' | 'trash' | 'consumption' }

/** What the right-hand panel holds, one at a time: a web page, the device, a mission's ticket, a subagent's thread. */
type Panel =
  | { kind: 'page'; url: string; project: string; title?: string }
  | { kind: 'device'; url: string }
  | { kind: 'ticket'; project: string; session: string; ticket: string; label: string }
  /** a subagent's thread (GLOSSARY.md, « Fil »): its conversation, its call */
  | { kind: 'agent'; project: string; chatKey: string; cwd: string; callId: string; type?: string; task?: string; at?: string }

const PLACE = 'jarvis.shell.place'
const LAST = 'jarvis.shell.last'

const read = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
const keep = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private window: not remembered */
  }
}
/** A fresh discussion isn't remembered as such: it comes back on its project's overview. */
const settled = (p: Place): Place => (p.kind === 'new' || (p.kind === 'sample' && !SHOW_SWITCHER) ? { kind: 'overview', project: p.project } : p)
const projectOf = (p: Place): string | null => ('project' in p ? p.project : null)

/**
 * Jarvis in one window, shaped as Discord (GLOSSARY.md, « L'écran », 2026-10-27): no desktop, no bar, no floating
 * window. At the left the column of projects, then the side column — Accueil's salons of every project by state, or
 * the project's own: its overview, its discussions, its missions —, the user bar floating over the bottom of both;
 * the main area in the middle; the browser or the device in a panel at the right. The settings are a large modal
 * over it, adding a project is a dialog. It answers `desktopSurface` as the desktop did, so a notification, the ⌘K or
 * the main process still lead somewhere: a mission to its salon, a ticket to its mission's salon and its panel.
 */
export default function Shell({
  projects,
  account,
  onSearch,
  renderApp,
  removeProject,
}: {
  projects: Project[]
  /** your GitHub account, for the user bar */
  account: string | null
  onSearch: () => void
  /** one of Jarvis's screens: the settings, the design system, a project's tool, the setup */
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
  const last = useRef<Record<string, Place>>(read(LAST, {}))
  const go = (p: Place): void => {
    setPlace(p)
    const project = projectOf(p)
    if (project) {
      last.current = { ...last.current, [project]: settled(p) }
      keep(LAST, last.current)
    }
  }
  useEffect(() => keep(PLACE, settled(place)), [place])
  const [panel, setPanel] = useState<Panel | null>(null)
  const [settings, setSettings] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const [setup, setSetup] = useState<{ app: 'setup' | 'revise'; project: string } | null>(null)

  // The project on screen; one removed meanwhile sends back to Accueil.
  const here = projectOf(place)
  const project = here ? projects.find((p) => p.path === here) : undefined
  useEffect(() => {
    if (here && projects.length > 0 && !project) setPlace({ kind: 'home' })
  }, [here, projects, project])

  // Its missions, read every two seconds while it is on screen.
  const [missions, setMissions] = useState<Mission[] | null>(null)
  useEffect(() => {
    setMissions(null)
    if (!here) return
    let alive = true
    const tick = (): void => void window.atelier.mission.list(here).then((l) => alive && setMissions(l)).catch(() => undefined)
    tick()
    const timer = setInterval(tick, 2000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [here])

  const openProject = (path: string): void => go(last.current[path] && projects.some((p) => p.path === path) ? last.current[path] : { kind: 'overview', project: path })
  const openSalon = (path: string, session: string): void => go({ kind: 'salon', project: path, session })
  const startMission = (path: string): void => go({ kind: 'new', project: path, n: Date.now() })
  const openApp = (app: AppId, path = ''): void => {
    if (app === 'settings') return setSettings(true)
    if (app === 'setup' || app === 'revise') return setSetup({ app, project: path })
    if (path && isProjectTool(app)) return go({ kind: 'tool', project: path, tool: app })
    if (app === 'device') return setPanel({ kind: 'device', url: '' })
    if (app === 'system' || app === 'trash' || app === 'consumption') return go({ kind: 'app', app })
    // The task manager is gone with the desktop (GLOSSARY.md): Accueil says what runs.
    go({ kind: 'home' })
  }

  // The shell's gestures, for what lives outside it: a session's page, a link, a notification, the ⌘K.
  const surface = useRef({ openProject, openSalon, startMission, openApp, setPanel })
  surface.current = { openProject, openSalon, startMission, openApp, setPanel }
  useEffect(() => {
    desktopSurface.current = {
      openUrl: (url, project = '') => surface.current.setPanel({ kind: 'page', url, project }),
      showDevice: (url) => surface.current.setPanel({ kind: 'device', url }),
      openTicket: (project, session, ticket, label) => {
        surface.current.openSalon(project, session)
        surface.current.setPanel({ kind: 'ticket', project, session, ticket, label })
      },
      // A project whose setup isn't over opens on its setup assistant.
      openProject: (project) =>
        void window.atelier
          .foundation(project)
          .then((r) => (r.source === 'repo' && r.foundation ? surface.current.openProject(project) : surface.current.openApp('setup', project)))
          .catch(() => surface.current.openProject(project)),
      openMission: (project, session) => surface.current.openSalon(project, session),
      startMission: (project) => surface.current.startMission(project),
      openApp: (app, project) => surface.current.openApp(app, project),
      openAgent: (a) => surface.current.setPanel({ kind: 'agent', ...a }),
    }
    return () => {
      desktopSurface.current = null
    }
  }, [])

  // What starts waiting on you, told once: a toast — the project's square, the verb, one line —, a click opens the
  // salon; one short chime for what arrived together. Not for what already waited when Jarvis opened.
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
          title={`${t(`bureau.verb.${w.kind}`)} · ${w.label}`}
          tone="attention"
          line={w.kind === 'release' ? t('bureau.toastRelease', { detail: w.detail }) : w.kind === 'demo' ? t('bureau.toastTest') : w.detail || t('bureau.toastQuestion')}
          onOpen={() => {
            toast.dismiss(id)
            openSalon(w.project, w.session)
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
    <div ref={root} className="bureau light absolute inset-0 flex flex-col overflow-hidden">
      {/* The strip under the Mac's three buttons, as Discord's: it drags the window and says where you are, in a
          whisper — the header below says it in full. */}
      <div className="flex h-10 shrink-0 items-center justify-center gap-1.5 bg-shell-rail text-caption text-[var(--bureau-ink-faint)] select-none" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
        {project ? <ProjectSquare project={project.path} name={project.name} size={14} radius="4px" /> : <JarvisMark size={14} />}
        <span className="truncate">{project ? project.name : t('shell.home')}</span>
      </div>

      <div className="relative flex min-h-0 flex-1 bg-shell-rail">
        <ProjectRail
          projects={projects}
          selected={place.kind === 'home' ? '' : here}
          waitingIn={(path) => waitingIn(home, talks, path)}
          onHome={() => go({ kind: 'home' })}
          onProject={openProject}
          onAdd={() => openApp('setup')}
        />

        <div className="flex min-w-0 flex-1 overflow-hidden rounded-tl-control border-t border-l border-shell-hairline">
          <aside className="flex w-[248px] shrink-0 flex-col border-r border-shell-hairline bg-shell-side select-none">
            {project ? (
              <ProjectColumn
                project={project}
                place={place}
                missions={missions}
                talks={talks.filter((d) => d.project === project.path && !(missions ?? []).some((m) => m.session === d.session))}
                waitingOn={(session) => waitingOn(home, talks, session)}
                go={go}
                onStart={() => startMission(project.path)}
                onRemove={() => {
                  go({ kind: 'home' })
                  removeProject(project)
                }}
              />
            ) : (
              <HomeColumn home={home} talks={talks} place={place} onSearch={onSearch} onOpen={openSalon} />
            )}
          </aside>

          <main className="flex min-w-0 flex-1 flex-col bg-shell-main">
            {place.kind === 'home' || !project ? (
              place.kind === 'app' ? (
                <AppScreen app={place.app} renderApp={renderApp} />
              ) : (
                <>
                  <MainHeader icon={<JarvisMark size={20} />} title={t('shell.home')} sub={home ? greetingOf(home, talks) : undefined} />
                  <HomeRecap home={home} talks={talks} projects={projects} onOpen={openSalon} onProject={openProject} />
                </>
              )
            ) : place.kind === 'overview' ? (
              <>
                <MainHeader icon={<LayoutDashboard />} title={t('shell.overview')} sub={project.name} />
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                  <div className="mx-auto flex min-h-full w-full max-w-[1200px] flex-col">
                    <ProjectOverview
                      project={project}
                      missions={missions}
                      onOpen={(session) => openSalon(project.path, session)}
                      onStart={() => startMission(project.path)}
                      onDevice={() => setPanel({ kind: 'device', url: '' })}
                      onEntry={(entry) => {
                        // The lists are the side column's now: the most recent of them opens.
                        const first = entry === 'missions' ? (missions ?? []).find((m) => m.status !== 'done')?.session : talks.find((d) => d.project === project.path)?.session
                        if (first) openSalon(project.path, first)
                        else startMission(project.path)
                      }}
                    />
                  </div>
                </div>
              </>
            ) : place.kind === 'tool' ? (
              <>
                <MainHeader icon={<AppIcon app={place.tool} />} title={t(`bureau.app.${place.tool}`)} sub={project.name} />
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{renderApp(place.tool, project, () => go({ kind: 'overview', project: project.path }))}</div>
              </>
            ) : place.kind === 'sample' ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <ShellPanel.Provider value={{ open: panel !== null, close: () => setPanel(null) }}>
                  <MissionSampleSalon />
                </ShellPanel.Provider>
              </div>
            ) : place.kind === 'salon' || place.kind === 'new' ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <ShellPanel.Provider value={{ open: panel !== null, close: () => setPanel(null) }}>
                <Conversation
                  key={place.kind === 'salon' ? `${project.path}:${place.session}` : `${project.path}:new:${place.n}`}
                  projects={projects}
                  title={place.kind === 'salon' ? ((missions ?? []).find((m) => m.session === place.session)?.title ?? talks.find((d) => d.session === place.session)?.title ?? '') : t('shell.starting')}
                  target={place.kind === 'salon' ? { project: project.path, session: place.session, fresh: false, n: 0 } : { project: project.path, session: null, fresh: true, n: place.n }}
                  // A fresh discussion becomes its salon once its session exists.
                  onSession={(session) => {
                    if (place.kind === 'new' && session) go({ kind: 'salon', project: project.path, session })
                  }}
                />
                </ShellPanel.Provider>
              </div>
            ) : null}
          </main>

          {panel && <SidePanel panel={panel} projectName={panel.kind === 'device' ? '' : nameOf(panel.project)} projects={projects} onChange={setPanel} onClose={() => setPanel(null)} />}
        </div>

        <UserBar account={account} onSettings={() => setSettings(true)} />
      </div>

      {/* The settings, a large modal over the window as Discord's (GLOSSARY.md): Échap, the × or a click on the veil
          closes them. Drawn inside the shell, so its tokens hold. */}
      <DialogPrimitive.Root open={settings} onOpenChange={setSettings}>
        <DialogPrimitive.Portal container={root.current}>
          <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-[rgb(0_0_0/0.6)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed top-1/2 left-1/2 z-40 flex h-[min(900px,90%)] w-[min(1400px,90%)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-card border border-shell-hairline bg-shell-main shadow-shell outline-none duration-150 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
          >
            <DialogPrimitive.Title className="sr-only">{t('shell.settings')}</DialogPrimitive.Title>
            {settings && renderApp('settings', undefined, () => setSettings(false))}
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                title={`${t('shell.closeSettings')}  (Esc)`}
                aria-label={t('shell.closeSettings')}
                className="absolute top-6 right-6 grid size-9 place-items-center rounded-full border border-shell-hairline text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]"
              >
                <X className="size-4" />
              </button>
            </DialogPrimitive.Close>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Adding a project, or its setup: the setup assistant in a centred dialog. */}
      <Dialog open={setup !== null} onOpenChange={(o) => !o && setSetup(null)}>
        {setup && (
          <DialogContent
            bar={setupProject ? `${t(`bureau.app.${setup.app}`)} - ${setupProject.name}` : t('bureau.app.setup')}
            className="h-[min(780px,calc(100%-4rem))] w-[min(1240px,calc(100%-4rem))] max-w-none overflow-hidden rounded-control sm:max-w-none"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-0 overflow-y-auto p-0"
            onInteractOutside={(e) => e.preventDefault()}
          >
            {renderApp(setup.app, setupProject, () => setSetup(null))}
          </DialogContent>
        )}
      </Dialog>
    </div>
    </Me.Provider>
  )
}

/** The main area's head: 48 px, aligned with the side column's, a hairline under both. */
function MainHeader({ icon, title, sub }: { icon: React.ReactNode; title: string; sub?: string }): React.JSX.Element {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-shell-hairline px-4 select-none">
      <span className="grid size-5 shrink-0 place-items-center text-muted-foreground [&_svg]:size-5">{icon}</span>
      <h1 className="truncate text-row font-semibold text-[var(--strong-foreground)]">{title}</h1>
      {sub && (
        <>
          <i aria-hidden className="h-5 w-px shrink-0 bg-shell-hairline" />
          <span className="truncate text-row text-muted-foreground">{sub}</span>
        </>
      )}
    </header>
  )
}

/** A screen of Jarvis that belongs to no project: the design system, the trash, the consumption. */
function AppScreen({ app, renderApp }: { app: 'system' | 'trash' | 'consumption'; renderApp: (app: AppId, project: Project | undefined, close: () => void) => React.ReactNode }): React.JSX.Element {
  return (
    <>
      <MainHeader icon={<AppIcon app={app} />} title={t(`bureau.app.${app}`)} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {app === 'trash' ? <Trash /> : app === 'consumption' ? <EmptyState icon={ChartBar}>{t('bureau.tokens.soon')}</EmptyState> : renderApp(app, undefined, () => undefined)}
      </div>
    </>
  )
}

/**
 * Accueil's column: the search on its well (the ⌘K), then the discussions and missions of every project by state —
 * what waits on you, what I am doing, the rest lately —, each row on two lines as Discord's direct messages: its
 * project's square, its title, then what it is (a mission, a discussion) and of which project.
 */
function HomeColumn({ home, talks, place, onSearch, onOpen }: { home: HomeData | null; talks: Talk[]; place: Place; onSearch: () => void; onOpen: (project: string, session: string) => void }): React.JSX.Element {
  const groups = homeGroups(home, talks)
  const row = (s: HomeSalon): React.JSX.Element => (
    <SalonRow
      key={s.key}
      mark={<ProjectSquare project={s.project} name={s.projectName} size={32} radius="var(--radius-control)" />}
      name={s.title || t('shell.untitled')}
      sub={
        <>
          {s.kind === 'mission' ? <Rocket /> : <Chat />}
          <span className="truncate">{t(s.kind === 'mission' ? 'shell.kind.mission' : 'shell.kind.discussion', { project: s.projectName })}</span>
        </>
      }
      title={`${s.title || t('shell.untitled')} · ${s.projectName}`}
      selected={place.kind === 'salon' && place.session === s.session}
      waiting={s.waiting}
      working={s.working}
      onClick={() => onOpen(s.project, s.session)}
    />
  )
  return (
    <>
      <header className="flex h-12 shrink-0 items-center border-b border-shell-hairline px-2.5">
        <button type="button" onClick={onSearch} className="flex h-8 w-full min-w-0 items-center gap-2 rounded-control bg-shell-rail px-2.5 text-left text-small text-muted-foreground transition-colors duration-120 hover:text-[var(--reading-foreground)]">
          <Search className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{t('shell.search')}</span>
          <Shortcut keys="⌘K" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-[76px]">
        {groups.waiting.length > 0 && (
          <Category id="home.waiting" name={t('shell.group.waiting')}>
            {groups.waiting.map(row)}
          </Category>
        )}
        {groups.running.length > 0 && (
          <Category id="home.running" name={t('shell.group.running')}>
            {groups.running.map(row)}
          </Category>
        )}
        <Category id="home.recent" name={t('shell.group.recent')}>
          {groups.recent.length > 0 ? groups.recent.map(row) : <EmptyRow />}
        </Category>
      </div>
    </>
  )
}

/**
 * A project's column: its name as the head, a click opens its menu — foundation, memory, Figma, secrets, MCP, then
 * the Finder and « Retirer de Jarvis » —; the salon « aperçu » first, then its discussions and its missions, each
 * category with its « + ». A mission's rows go as the project window listed them: what waits on you first, the done
 * ones last and fainter.
 */
function ProjectColumn({
  project,
  place,
  missions,
  talks,
  waitingOn,
  go,
  onStart,
  onRemove,
}: {
  project: Project
  place: Place
  missions: Mission[] | null
  talks: Talk[]
  waitingOn: (session: string) => number
  go: (p: Place) => void
  onStart: () => void
  onRemove: () => void
}): React.JSX.Element {
  const sorted = [...(missions ?? [])].sort((a, b) => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)) || b.updated_at.localeCompare(a.updated_at))
  const isSalon = (session: string): boolean => place.kind === 'salon' && place.session === session
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            title={t('shell.projectMenu', { name: project.name })}
            className="flex h-12 shrink-0 items-center gap-2 border-b border-shell-hairline px-4 text-left transition-colors duration-120 outline-none hover:bg-shell-hover data-[state=open]:bg-shell-hover"
          >
            <span className="min-w-0 flex-1 truncate text-[16px] leading-6 font-semibold text-[var(--strong-foreground)]">{project.name}</span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={6} className="w-[232px] rounded-control">
          {PROJECT_TOOLS.map((id) => (
            <DropdownMenuItem key={id} onSelect={() => go({ kind: 'tool', project: project.path, tool: id })}>
              <AppIcon app={id} />
              {t(`bureau.app.${id}`)}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(project.path)}>
            <FolderOpen />
            {t('shell.reveal')}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={onRemove}>
            <Trash2 />
            {t('shell.remove')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pt-2 pb-[76px]">
        <SalonRow mark={<LayoutDashboard />} name={t('shell.overview')} selected={place.kind === 'overview'} onClick={() => go({ kind: 'overview', project: project.path })} />
        <Category id="project.discussions" name={t('shell.group.discussions')} onAdd={onStart} addLabel={t('shell.newDiscussion')}>
          {place.kind === 'new' && <SalonRow mark={<Chat />} name={t('shell.starting')} selected onClick={() => undefined} />}
          {talks.map((d) => (
            <SalonRow key={d.session} mark={<Chat />} name={d.title || t('shell.untitled')} selected={isSalon(d.session)} waiting={waitingOn(d.session)} working={d.state === 'working'} onClick={() => go({ kind: 'salon', project: project.path, session: d.session })} />
          ))}
          {talks.length === 0 && place.kind !== 'new' && <EmptyRow />}
        </Category>
        <Category id="project.missions" name={t('shell.group.missions')} onAdd={onStart} addLabel={t('shell.newMission')}>
          {sorted.map((m) => {
            const group = groupOf(m)
            return (
              <SalonRow
                key={m.id}
                mark={<Rocket />}
                name={m.title || t('shell.untitled')}
                selected={isSalon(m.session)}
                waiting={Math.max(waitingOn(m.session), group === 'waiting' ? 1 : 0)}
                working={group === 'working'}
                muted={group === 'done' || group === 'paused'}
                onClick={() => go({ kind: 'salon', project: project.path, session: m.session })}
              />
            )
          })}
          {missions && missions.length === 0 && <EmptyRow />}
          {/* The two versions of a mission's salon, compared on a mission of five tickets: in development only. */}
          {SHOW_SWITCHER && <SalonRow mark={<Rocket />} name={t('missionSalon.sampleRow')} selected={place.kind === 'sample'} muted onClick={() => go({ kind: 'sample', project: project.path })} />}
        </Category>
      </div>
    </>
  )
}

/**
 * The right-hand panel (GLOSSARY.md, « Panneau de droite »): the browser, the device or a mission's ticket beside the
 * main area, one at a time; its head says what it holds, its × closes it.
 */
function SidePanel({ panel, projectName, projects, onChange, onClose }: { panel: Panel; projectName: string; projects: Project[]; onChange: (p: Panel) => void; onClose: () => void }): React.JSX.Element {
  const host = (u: string): string => {
    try {
      return new URL(u).host
    } catch {
      return u
    }
  }
  const title = panel.kind === 'page' ? panel.title || (panel.url ? host(panel.url) : t('shell.panel.browser')) : panel.kind === 'device' ? t('shell.panel.device') : (panel.kind === 'ticket' && panel.label) || t('shell.panel.ticket')
  const project = panel.kind === 'ticket' ? projects.find((p) => p.path === panel.project) : undefined
  // A subagent's thread brings its own head: its face, its task, who sent it.
  if (panel.kind === 'agent')
    return (
      <aside className="flex w-[min(520px,42%)] shrink-0 flex-col border-l border-shell-hairline bg-shell-main">
        <AgentThread key={panel.callId} chatKey={panel.chatKey} project={panel.project} cwd={panel.cwd} callId={panel.callId} known={{ type: panel.type ?? '', task: panel.task ?? '', at: panel.at ?? '' }} onClose={onClose} />
      </aside>
    )
  return (
    <aside className={cn('flex shrink-0 flex-col border-l border-shell-hairline bg-shell-main', panel.kind === 'device' ? 'w-[420px]' : 'w-[min(560px,45%)]')}>
      <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-shell-hairline pr-2 pl-4 select-none">
        <AppIcon app={panel.kind === 'page' ? 'browser' : panel.kind} className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-row font-semibold text-[var(--strong-foreground)]">{title}</span>
        {projectName && <span className="max-w-[40%] shrink-0 truncate text-small text-muted-foreground">{projectName}</span>}
        <button type="button" onClick={onClose} title={t('shell.panel.close')} aria-label={t('shell.panel.close')} className="grid size-8 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
          <X className="size-4" />
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        {panel.kind === 'ticket' ? (
          project ? <TicketWindow project={project} session={panel.session} ticket={panel.ticket} /> : null
        ) : panel.kind === 'device' && !panel.url ? (
          <DeviceStart onStarted={(url) => onChange({ kind: 'device', url })} />
        ) : (
          <Browser
            key={panel.kind}
            url={panel.url}
            ticket={`discussion:${panel.kind === 'page' ? panel.project : 'device'}`.replace(/[^a-z0-9-]/gi, '-').slice(0, 80)}
            onNavigate={(url) => onChange({ ...panel, url })}
            onTitle={panel.kind === 'page' ? (title) => onChange({ ...panel, title }) : undefined}
          />
        )}
      </div>
    </aside>
  )
}
