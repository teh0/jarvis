import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { claimed } from './ticketClaims'
import type { Survey, Project, RepoLink, GhState } from '../../shared/types'
import LinkChooser from './LinkChooser'
import AppSidebar, { type Page } from './AppSidebar'
import Missions from './Missions'
import Footer from './Footer'
import Desktop from './Desktop'
import { Balloon } from '@/components/bureau/balloon'
import { Og } from '@/components/bureau/og'
import { ErrorDialog } from '@/components/bureau/errorDialog'
import { desktopSurface } from '@/components/bureau/windows'
import PurgeDialog from './PurgeDialog'
import { gigabytes } from '../../shared/format'
import { PageContainer } from '@/components/design/page'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { StateIcon } from '@/components/design/state'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { toast } from 'sonner'

/**
 * The warning that ticket folders could go: what it frees, in a few words, and why nothing is lost —
 * on the raised surface, with the attention tone, so it stands out of whatever is behind.
 */
function PurgeCard({ id, count, bytes }: { id: string | number; count: number; bytes: number }): React.JSX.Element {
  const [freeing, setFreeing] = useState(false)
  return (
    <div className="flex w-[356px] items-start gap-3 rounded-md border border-etat-attention/50 bg-surface-elevee p-3.5 shadow-haute">
      <StateIcon state="waitingOnYou" size={16} className="mt-0.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div>
          <p className="text-ui font-semibold">{t('app.purgeTitle', { size: gigabytes(bytes) })}</p>
          <p className="text-note text-muted-foreground">{t('app.purgeLine', { count })}</p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            className="h-7 text-ui"
            disabled={freeing}
            onClick={() => {
              setFreeing(true)
              void window.atelier.purge().then((r) => {
                toast.dismiss(id)
                toast.success(t('app.purged', { size: gigabytes(r.bytes) }), {
                  description: r.kept > 0 ? t('app.purgeKept', { count: r.kept }) : undefined,
                })
              })
            }}
          >
            {freeing ? t('app.purging') : t('app.purgeRun')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-ui"
            disabled={freeing}
            onClick={() => {
              toast.dismiss(id)
              window.dispatchEvent(new Event('jarvis:purge-detail'))
            }}
          >
            {t('app.purgeDetail')}
          </Button>
          <Button variant="ghost" size="sm" className="h-7 text-ui text-muted-foreground" onClick={() => toast.dismiss(id)}>
            {t('app.purgeLater')}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** « Plus tard » on the version card, remembered per project for the version it was said for. */
const LATER = 'jarvis.foundationVersion.later'
const laterFor = (path: string): number => {
  try {
    return Number((JSON.parse(localStorage.getItem(LATER) ?? '{}') as Record<string, number>)[path] ?? 0)
  } catch {
    return 0
  }
}
const rememberLater = (path: string): void => {
  try {
    const m = JSON.parse(localStorage.getItem(LATER) ?? '{}') as Record<string, number>
    localStorage.setItem(LATER, JSON.stringify({ ...m, [path]: FOUNDATION_VERSION }))
  } catch {
    /* nothing to remember */
  }
}

/** The version whose update balloon was clicked or closed: it isn't told again. */
const UPDATE_SEEN = 'jarvis.update.balloon'
const updateSeen = (): string | null => {
  try {
    return localStorage.getItem(UPDATE_SEEN)
  } catch {
    return null
  }
}
const rememberUpdate = (version: string): void => {
  try {
    localStorage.setItem(UPDATE_SEEN, version)
  } catch {
    /* told again next time */
  }
}

/** A project's foundation is older than what Jarvis expects now: analyse it again. */
function VersionCard({ id, name, onAnalyse, onLater }: { id: string | number; name: string; onAnalyse: () => void; onLater: () => void }): React.JSX.Element {
  return (
    <div className="flex w-[356px] items-start gap-3 rounded-md border border-etat-attention/50 bg-surface-elevee p-3.5 shadow-haute">
      <StateIcon state="waitingOnYou" size={16} className="mt-0.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div>
          <p className="text-ui font-semibold">{t('app.versionTitle', { name })}</p>
          <p className="text-note text-muted-foreground">{t('app.versionLine')}</p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            className="h-7 text-ui"
            onClick={() => {
              toast.dismiss(id)
              onAnalyse()
            }}
          >
            {t('app.versionRun')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-ui text-muted-foreground"
            onClick={() => {
              onLater()
              toast.dismiss(id)
            }}
          >
            {t('app.purgeLater')}
          </Button>
        </div>
      </div>
    </div>
  )
}

import { AlertTriangle, PanelLeft } from '@/components/design/icons'
import ProjectPage from './ProjectPage'
import Budget from './Budget'
import System from './System'
import ProjectTunnel from './ProjectTunnel'
import { FOUNDATION_VERSION } from '../../shared/foundationVersion'
import SetupView from './SetupView'
import { SetupAssistant, SetupStart } from './SetupWizard'
import SecretRequests from './SecretRequests'
import Settings, { openSettings, useUpdateState } from './Settings'
import { newer } from '../../shared/update'
import Chat, { type DiscussionTarget } from './Chat'
import Discussions from './Discussions'
import Palette from './Palette'
import { ToolArea, ToolRail, ToolsProvider, useTools } from './Tools'
import { ShadeBackdrop, ShadeFrameProvider, useShadeCovered, useShadeOn } from './Shade'
import { t } from '../../shared/i18n'

export default function App(): React.JSX.Element {
  // A newer Jarvis.app to install: said beside Réglages, where the update lives.
  const updateState = useUpdateState()
  const updateHint =
    updateState?.phase === 'ready' || (updateState?.latest && !updateState.dev && newer(updateState.latest, updateState.current.version))
      ? t('settings.jarvis.sidebar', { version: `v${updateState.latest}` })
      : undefined
  // On the desktop, Windows Update's balloon over the notification area (docs/design/references-xp.md): once per
  // version — its ✕ or a click is remembered for that version; a click opens the settings on Jarvis's update.
  const updateTold = useRef<string | null>(null)
  useEffect(() => {
    const u = updateState
    if (!u?.latest || !updateHint || !desktopSurface.current) return
    const version = `v${u.latest}`
    if (updateTold.current === version || updateSeen() === version) return
    updateTold.current = version
    const seen = (id: string | number): void => {
      rememberUpdate(version)
      toast.dismiss(id)
    }
    toast.custom(
      (id) => (
        <Balloon
          icon={<Og name="shield--exclamation" size={16} />}
          title={t('app.updateTitle')}
          onOpen={() => {
            seen(id)
            openSettings('jarvis')
          }}
          onClose={() => seen(id)}
        >
          {u.phase === 'ready' ? t('app.updateReadyLine', { version }) : t('app.updateLine', { version })} {t('app.updateBalloon')}
        </Balloon>
      ),
      { duration: 30_000, unstyled: true },
    )
  }, [updateHint])

  // The first page is the discussion (« Lancer une discussion »): which one, and the one on screen.
  // Jarvis opens on its home: what waits on you, what moves without you (Theo, 2026-10-14).
  const [page, setPage] = useState<Page>('home')
  // The project the rail is about: everything but the home belongs to it. Remembered.
  const [projectPath, setProjectPath] = useState<string | null>(() => {
    try {
      return localStorage.getItem('atelier.project')
    } catch {
      return null
    }
  })
  const [discussion, setDiscussion] = useState<DiscussionTarget | null>(null)
  const [discussionOnScreen, setDiscussionOnScreen] = useState<string | null>(null)
  const showDiscussion = (project: string, session: string | null, fresh = false): void => {
    // A discussion belongs to a project: opening one moves the rail onto it.
    try {
      localStorage.setItem('atelier.project', project)
    } catch {
      /* private window: not remembered */
    }
    setProjectPath(project)
    // The desktop is the only interface (Theo, 2026-10-24: « il faut que le bureau soit la seule interface »): a
    // discussion is its mission's window, a new one a new mission's.
    const desk = desktopSurface.current
    if (desk) return session && !fresh ? desk.openMission(project, session) : desk.startMission(project)
    setSettingsOpen(false)
    setPage('chat')
    setDiscussion((d) => ({ project, session, fresh, n: (d?.n ?? 0) + 1 }))
  }
  const [survey, setSurvey] = useState<Survey | null>(null)
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  // Creating a project with the AI: a full screen, its session lives on when it closes.
  const [creating, setCreating] = useState(false)
  // Importing a repo (« Les parcours de mise en place », decision 019): choose
  // the folder, the project is declared, and its setup session opens — the
  // `foundation` skill writes the foundation with you.
  const [settingUp, setSettingUp] = useState<Project | null>(null)
  // A setup in revision: a foundation written for an older version of what Jarvis expects.
  const [revising, setRevising] = useState(false)
  // On the desktop, bringing a project in is the assistant's window (langage.md, « Le bureau »); elsewhere, the screen over the page.
  const newProject = (): void => (desktopSurface.current ? desktopSurface.current.openApp('setup') : setCreating(true))
  const setUp = (p: Project, revision = false): void => {
    if (desktopSurface.current) return desktopSurface.current.openApp(revision ? 'revise' : 'setup', p.path)
    setRevising(revision)
    setSettingUp(p)
  }
  // « Fais la mise en place » in a discussion: its setup screen opens, over it.
  useEffect(
    () =>
      window.atelier.onSetupOpen((path) => {
        void window.atelier.projects().then((l) => {
          const p = l.find((x) => x.path === path)
          if (p) setUp(p)
        })
      }),
    [],
  )
  // A foundation written for an older version of what Jarvis expects (shared/foundationVersion.ts):
  // a card offers to analyse the project again, once per project and per version — « Plus tard »
  // is remembered for that version.
  const versionChecked = useRef(new Set<string>())
  useEffect(() => {
    for (const p of projects ?? []) {
      if (versionChecked.current.has(p.path)) continue
      versionChecked.current.add(p.path)
      void window.atelier.foundation(p.path).then((r) => {
        const v = r.foundation?.version ?? 0
        if (r.source !== 'repo' || !r.foundation || v >= FOUNDATION_VERSION) return
        if (laterFor(p.path) >= FOUNDATION_VERSION) return
        // On the desktop, XP's balloon: a click analyses the project again, its ✕ is « plus tard ».
        if (desktopSurface.current)
          return void toast.custom(
            (id) => (
              <Balloon
                icon={<Og name="exclamation" size={16} />}
                title={t('app.versionTitle', { name: p.name })}
                onOpen={() => {
                  toast.dismiss(id)
                  setUp(p, true)
                }}
                onClose={() => {
                  rememberLater(p.path)
                  toast.dismiss(id)
                }}
              >
                {t('app.versionLine')} {t('app.versionBalloon')}
              </Balloon>
            ),
            { duration: Infinity, unstyled: true },
          )
        toast.custom(
          (id) => (
            <VersionCard
              id={id}
              name={p.name}
              onAnalyse={() => {
                setUp(p, true)
              }}
              onLater={() => rememberLater(p.path)}
            />
          ),
          { duration: Infinity },
        )
      })
    }
  }, [projects])

  /**
   * A ticket opens in its mission: the mission's window, whose explorer then opens the ticket once it has read its
   * tickets (it claims them, ticketClaims.ts) — or, if it never does, the ticket's own window beside it. A ticket of
   * no mission opens nothing.
   */
  const openMissionOf = (id: string): void => {
    void window.atelier.mission.ofTicket(id).then((m) => {
      if (!m) return
      showDiscussion(m.project, m.session)
      let tries = 0
      const claim = (): void => {
        if (claimed(id)) return
        if (++tries <= 20) return void setTimeout(claim, 200)
        const desk = desktopSurface.current
        if (!desk) return
        // Its name for the window's title: the ticket's own, read from its mission.
        void window.atelier.mission
          .ofSession(m.session)
          .then((v) => v?.tickets.find((x) => x.id === id)?.title || id)
          .catch(() => id)
          .then((label) => desk.openTicket(m.project, m.session, id, label))
      }
      setTimeout(claim, 200)
    })
  }
  // A ticket named anywhere (« jarvis://ticket/… », a « LAR-4 » link, its preview): the screen that holds it
  // opens it there (ticketClaims.ts), else its mission's page. On the desktop, its mission's window first, brought to
  // the front, which opens it in its explorer.
  useEffect(() => {
    const open = (e: Event): void => {
      const id = (e as CustomEvent<string>).detail
      if (desktopSurface.current || !claimed(id)) openMissionOf(id)
    }
    window.addEventListener('jarvis:open-ticket', open)
    return () => window.removeEventListener('jarvis:open-ticket', open)
  }, [])
  // A ticket's notification, clicked: its mission's page. A web page opens in the discussion's own browser (ScreenPages).
  useEffect(
    () =>
      window.atelier.onScreenOpen((r) => {
        if (r.what === 'mission' && r.project && r.session) showDiscussion(r.project, r.session)
      }),
    [],
  )
  // Ticket folders that could go: a short card that stands out, one click to free them (Theo, 2026-10-14).
  useEffect(
    () =>
      window.atelier.onPurgeOffer?.((o) =>
        // On the desktop, XP's balloon over the notification area (docs/design/references-xp.md; Theo, 2026-10-24: « ça
        // ne fait pas très raccord avec notre DA »): a click opens the trash, where what goes is seen before it goes.
        desktopSurface.current
          ? toast.custom(
              (id) => (
                <Balloon
                  icon={<Og name="bin-full" size={16} />}
                  title={t('bureau.trashBalloon')}
                  onOpen={() => {
                    toast.dismiss(id)
                    desktopSurface.current?.openApp('trash')
                  }}
                  onClose={() => toast.dismiss(id)}
                >
                  {t('bureau.trashBalloonLine', { count: o.count, size: gigabytes(o.bytes) })}
                </Balloon>
              ),
              { duration: 20_000, unstyled: true },
            )
          : toast.custom((id) => <PurgeCard id={id} count={o.count} bytes={o.bytes} />, { duration: Infinity }),
      ),
    [],
  )
  // The folders that can go, one by one (Theo, 2026-10-23: « voir le détail de la suppression »).
  const [purgeDetail, setPurgeDetail] = useState(false)
  useEffect(() => {
    // On the desktop, the detail is the trash's window (Theo, 2026-10-24).
    const show = (): void => (desktopSurface.current ? desktopSurface.current.openApp('trash') : setPurgeDetail(true))
    window.addEventListener('jarvis:purge-detail', show)
    return () => window.removeEventListener('jarvis:purge-detail', show)
  }, [])
  // A session kept a remark in a project's memory: said wherever you are, quietly (Theo, 2026-10-14).
  useEffect(
    () =>
      window.atelier.onMemoryWritten?.((m) =>
        // On the desktop, XP's balloon (docs/design/references-xp.md): a click opens the project's memory.
        desktopSurface.current
          ? toast.custom(
              (id) => (
                <Balloon
                  icon={<Og name="brain" size={16} />}
                  title={t('app.remembered', { project: m.projectName })}
                  onOpen={() => {
                    toast.dismiss(id)
                    desktopSurface.current?.openApp('memory', m.project)
                  }}
                  onClose={() => toast.dismiss(id)}
                >
                  {m.text}
                </Balloon>
              ),
              { duration: 6000, unstyled: true },
            )
          : toast(t('app.remembered', { project: m.projectName }), { description: m.text, duration: 6000 }),
      ),
    [],
  )
  // The command palette, ⌘K.
  const [palette, setPalette] = useState(false)
  const [gh, setGh] = useState<GhState | null>(null)
  // The rail, driven from the top bar. Its state is remembered: it's a choice of
  // screen space, not a preference to ask again at every launch.
  const [railOpen, setRailOpen] = useState(
    () => !['closed', 'ferme'].includes(localStorage.getItem('atelier.rail') ?? ''),
  )
  useEffect(() => {
    localStorage.setItem('atelier.rail', railOpen ? 'open' : 'closed')
  }, [railOpen])
  const [repoLinks, setRepoLinks] = useState<Map<string, RepoLink>>(new Map())
  const project = (projects ?? []).find((p) => p.path === projectPath) ?? (projects ?? [])[0] ?? null
  const chooseProject = (path: string): void => {
    try {
      localStorage.setItem('atelier.project', path)
    } catch {
      /* private window: not remembered */
    }
    setProjectPath(path)
    if (page === 'chat') showDiscussion(path, null)
  }

  const reload = (): void => {
    setError(null)
    Promise.all([window.atelier.survey(), window.atelier.projects()])
      .then(([r, p]) => {
        setSurvey(r)
        setProjects(p)
      })
      .catch((e: Error) => setError(e.message))

    // GitHub is queried separately: it's network, the disk doesn't wait.
    window.atelier.gh().then(setGh)
  }

  useEffect(reload, [])

  // The MCP page reads the .mcp.json files: a project's MCP tab writes them,
  // so it is read again when it closes.
  const refreshSurvey = (): void => void window.atelier.survey().then(setSurvey)

  // The keys are listened to once: they read the project of the moment here, not the one of the first render.
  const projectNow = useRef(project)
  projectNow.current = project
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.metaKey || e.ctrlKey)) return
      const k = e.key.toLowerCase()
      if (k === 'n' && e.shiftKey) {
        // ⇧⌘N: a new mission, in the project of the moment.
        e.preventDefault()
        const p = projectNow.current
        if (p) showDiscussion(p.path, null, true)
      } else if (k === 'k') {
        // ⌘K everywhere (Linear, VS Code).
        e.preventDefault()
        setPalette((v) => !v)
      } else if (k === ',') {
        // ⌘, : the settings' window, as any of the desktop's applications.
        e.preventDefault()
        desktopSurface.current?.openApp('settings')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // repoLinks follow the project list, without blocking it.
  useEffect(() => {
    const slugs = (projects ?? []).map((p) => p.slug)
    if (slugs.length === 0) return
    window.atelier.repoLinks(slugs).then((l) => setRepoLinks(new Map(l.map((x) => [x.slug, x]))))
  }, [projects])

  // The rail open, its column runs up to the window's top and the bar only covers it: the page
  // starts at the top, level with the window's buttons — no empty band over it (Theo, 2026-10-16).
  // Folded, the rail is too narrow for the window's buttons: the bar spans the width, as before.
  const merged = railOpen && !settingsOpen
  // Folded, no bar of its own either (Theo, 2026-10-20: « pourquoi un double header quand le rail est replié ? »):
  // the window's buttons and the toggle sit over the rail's top and the start of the page's header, which
  // makes room for them (`--bar-inset`, `--bar-clear`).
  const folded = !railOpen && !settingsOpen
  // Whose pages the tool area shows: the screen on display (a setup, a discussion), else the pages of
  // no screen in particular.
  const scope = settingUp
    ? `setup:${settingUp.path}`
    : page === 'chat' && (discussion?.project ?? projects?.[0]?.path)
      ? // With no project remembered, the discussion shows the first one (Chat.tsx): so does its scope.
        `discussion:${discussion?.project ?? projects?.[0]?.path}`
      : 'global'
  return (
    <ToolsProvider scope={scope} cwd={project?.path}>
    <LinkChooser />
    <ShadeFrameProvider>
    <ScreenPages scope={scope} />
    <div
      className="relative flex h-full flex-col"
      style={{ '--bar-inset': folded ? '68px' : '0px', '--bar-clear': folded ? '44px' : '0px' } as React.CSSProperties}
    >
      {/* The drag strip is handled by the OS, not the DOM: anything covering it
          loses its clicks, even when painted on top. So it only covers the
          title block — a centered dialog can no longer land on it and lose
          half a button there. */}
      {/* A 44 px bar, in which the OS traffic lights are centered. The panel
          toggles sit at its ends, on the side of the panel they close: you
          don't look for the button, it's where the thing goes. The rest of the
          bar is the drag zone — handled by the OS, so anything placed on it
          must explicitly opt out, or it loses its clicks. */}
      <header
        className={cn(
          'flex h-10 shrink-0 items-center gap-1 bg-sidebar pl-[84px] pr-1.5',
          // Folded rail: the bar spans the width over the page, its line under it (a line up the rail
          // would cross the window's buttons).
          merged ? 'absolute top-0 left-0 z-20 w-[calc(15rem-1px)]' : folded ? 'absolute top-0 left-0 z-20 w-[120px] bg-transparent' : 'relative border-b',
        )}
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <Button
            variant="ghost"
            size="icon"
            // A pixel lower: level with the window's buttons, which the OS draws.
            className="size-7 translate-y-px"
            onClick={() => setRailOpen((v) => !v)}
            title={railOpen ? t('app.collapseMenu') : t('app.expandMenu')}
            aria-label={t('app.toggleMenu')}
          >
            <PanelLeft className="size-4" />
          </Button>
        </div>

        {/* Jarvis's name and the search moved into the sidebar, as its first entries (Theo, after
            Conductor): this bar keeps the window's buttons, the panel toggles and the player. */}
        <span className="flex-1" />

        <div
          className="flex items-center gap-1"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          {/* The right side is the tool area's now, opened from each screen's header (Tools.tsx). */}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {settingsOpen ? (
          <Settings
            onClose={() => {
              setSettingsOpen(false)
              refreshSurvey()
            }}
            gh={gh}
            reloadGh={() => window.atelier.gh().then(setGh)}
            reloadProjects={reload}
            survey={survey}
          />
        ) : (
          <SidebarProvider
            open={railOpen}
            onOpenChange={setRailOpen}
            className="min-h-0 flex-1"
            style={{ '--sidebar-width': '15rem' } as React.CSSProperties}
          >
            <AppSidebar
              update={updateHint}
              page={page}
              go={setPage}
              badges={{}}
              onSettings={() => setSettingsOpen(true)}
              onSearch={() => setPalette(true)}
              underBar={merged || folded}
              projects={projects ?? []}
              project={project}
              onProject={chooseProject}
              onNewProject={newProject}
            >
              <Discussions
                projects={projects ?? []}
                project={project?.path ?? null}
                current={page === 'chat' ? discussionOnScreen : null}
                onOpen={(d) => showDiscussion(d.project, d.session)}
                onNew={(p) => {
                  const where = p ?? project?.path
                  if (where) showDiscussion(where, null, true)
                }}
              />
            </AppSidebar>

            {/* `relative`: a ticket's sheet sits HERE, over the content, and
                leaves both side panels visible. */}
            <ScreenFrame>
            <FrameInset>
              <FramePage>
              {error && (
                <Alert variant="destructive" className="m-6 w-auto">
                  <AlertTriangle />
                  <AlertTitle>{t('app.readFailed')}</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

          {/* A project is a work object, not a setting: it has its page in the rail. */}
          {page === 'budget' && (
            <PageContainer>
              <Budget />
            </PageContainer>
          )}
          {page === 'system' && <System />}
          {project && (['foundation', 'memory', 'figma', 'secrets', 'mcp'] as const).includes(page as 'mcp') && (
            <PageContainer>
              <ProjectPage
                key={`${project.path}:${page}`}
                project={project}
                section={page as 'foundation' | 'memory' | 'figma' | 'secrets' | 'mcp'}
                link={repoLinks.get(project.slug)}
                remove={() => {
                  setProjects((l) => (l ?? []).filter((p) => p.path !== project.path))
                  window.atelier.remove(project.path)
                }}
              />
            </PageContainer>
          )}


          {page === 'chat' && (
            <Chat
              projects={projects ?? []}
              // The rail's project, always: its last discussion unless one was asked for in it.
              target={discussion?.project === project?.path ? discussion : project ? { project: project.path, session: null, fresh: false, n: 0 } : null}
              onSession={setDiscussionOnScreen}
              onMissions={() => setPage('missions')}
            />
          )}

          {page === 'missions' && project && (
            <Missions key={project.path} project={project} onOpen={(session) => showDiscussion(project.path, session)} onStart={() => showDiscussion(project.path, null, true)} />
          )}

              </FramePage>

              {/* The setup of a project just added: over the content, like a release, not over the title bar. */}
              {settingUp && (
                <SetupView
                  project={settingUp}
                  revision={revising}
                  onClose={() => {
                    setSettingUp(null)
                    setRevising(false)
                  }}
                />
              )}
              {/* The one way to bring a project in: its code first, then the interview. */}
              {creating && (
                <ProjectTunnel
                  onClose={() => setCreating(false)}
                  onDone={(p) => {
                    setCreating(false)
                    reload()
                    setSettingUp(p)
                  }}
                />
              )}
            </FrameInset>
            <ToolArea />
            <ToolRail />
            </ScreenFrame>

          </SidebarProvider>
        )}
      </div>

      {/* The desktop is the interface (langage.md, « Le bureau »; Theo, 2026-10-24: « il faut que le bureau soit la seule
          interface »): over the whole window, the app's own bars included; every screen opens in a window of it. */}
      <Desktop
        projects={projects ?? []}
        onSearch={() => setPalette(true)}
        renderApp={(app, p, close) =>
          app === 'settings' ? (
            <Settings onClose={close} gh={gh} reloadGh={() => window.atelier.gh().then(setGh)} reloadProjects={reload} survey={survey} />
          ) : app === 'system' ? (
            <System />
          ) : app === 'setup' && !p ? (
            // The assistant's first page, the code; the project made, the same window goes on to its interview.
            <SetupStart
              onClose={close}
              onDone={(made) => {
                close()
                reload()
                desktopSurface.current?.openApp('setup', made.path)
              }}
            />
          ) : (app === 'setup' || app === 'revise') && p ? (
            <SetupAssistant key={p.path} project={p} revision={app === 'revise'} onClose={close} />
          ) : p && app !== 'tasks' && app !== 'device' && app !== 'setup' && app !== 'revise' && app !== 'trash' ? (
            // In its window, the page's band runs edge to edge: no page margins.
            <>
              <ProjectPage
                key={`${p.path}:${app}`}
                project={p}
                section={app}
                link={repoLinks.get(p.slug)}
                remove={() => {
                  close()
                  setProjects((l) => (l ?? []).filter((x) => x.path !== p.path))
                  window.atelier.remove(p.path)
                }}
              />
            </>
          ) : null
        }
      />

      {/* Projects that couldn't be read: XP's error box over the desktop, the machine's words in it, « Réessayer ». */}
      <ErrorDialog open={error !== null} title={t('app.readFailed')} line={t('app.readFailedLine')} detail={error ?? undefined} onRetry={reload} onClose={() => setError(null)} />

      {/* A session asked for a secret: its card, wherever you are. */}
      <SecretRequests projectName={(path) => (projects ?? []).find((p) => p.path === path)?.name ?? path.split('/').pop() ?? path} />

      <Footer
        onOpenSession={(s) => {
          if (s.kind === 'discussion') return showDiscussion(s.project, s.target || null)
          const p = (projects ?? []).find((x) => x.path === s.target)
          if (p) setUp(p)
        }}
      />

      {/* Above the footer (32 px), not over it. */}
      <Toaster offset={{ bottom: 44, right: 16 }} />
      <PurgeDialog open={purgeDetail} onOpenChange={setPurgeDetail} />

      <Palette
        open={palette}
        onClose={() => setPalette(false)}
        onNewProject={newProject}
        onSettings={() => desktopSurface.current?.openApp('settings')}
        projects={projects ?? []}
      />


    </div>
    </ShadeFrameProvider>
    </ToolsProvider>
  )
}

/**
 * A page or a device a session shows (`preview`, `device` or `screen_open` outside a ticket): in the tool area, in the
 * pages of the screen it belongs to — this one if it's the session's project, else its discussion.
 */
function ScreenPages({ scope }: { scope: string }): null {
  const tools = useTools()
  const ref = useRef({ tools, scope })
  ref.current = { tools, scope }
  useEffect(
    () =>
      window.atelier.onScreenOpen((r) => {
        if ((r.what !== 'url' && r.what !== 'device') || !r.url) return
        const { tools: x, scope: here } = ref.current
        const project = r.project ?? ''
        // On the desktop, it opens in a window of it.
        const desk = desktopSurface.current
        if (desk) return r.what === 'device' ? desk.showDevice(r.url, project) : desk.openUrl(r.url, project)
        const to = !project || here.endsWith(`:${project}`) ? here : `discussion:${project}`
        if (r.what === 'device') x.showDevice(r.url, { scope: to, by: 'jarvis' })
        else x.openUrl(r.url, { scope: to, by: 'jarvis' })
      }),
    [],
  )
  return null
}


/**
 * The frame: the screen and the tool area, one terrain under both (Shade.tsx, `ShadeBackdrop`) while
 * the screen on display asks for it — behind the side panels too, through their glass.
 */
function ScreenFrame({ children }: { children: React.ReactNode }): React.JSX.Element {
  const tools = useTools()
  // « Agrandir » gives it 60 % of the frame: near enough for where the figure stands.
  const aside = !tools.open ? 0 : tools.shownWidth
  return (
    <ShadeBackdrop aside={aside} className="flex min-h-0 min-w-0 flex-1">
      {children}
    </ShadeBackdrop>
  )
}

/** The screen's place: see-through while the terrain is drawn under it. */
function FrameInset({ children }: { children: React.ReactNode }): React.JSX.Element {
  const on = useShadeOn()
  return <SidebarInset className={cn('relative min-h-0 overflow-hidden', on && 'bg-transparent')}>{children}</SidebarInset>
}

/** The page: out of sight under a screen opened over it (a ticket, a setup), which is see-through. */
function FramePage({ children }: { children: React.ReactNode }): React.JSX.Element {
  const covered = useShadeCovered()
  return <div className={cn('h-full overflow-y-auto', covered && 'invisible')}>{children}</div>
}
