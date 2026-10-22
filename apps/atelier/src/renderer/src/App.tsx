import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { claimed } from './ticketClaims'
import type { Survey, Project, RepoLink, GhState } from '../../shared/types'
import { BoardSummaryBadge } from '@/components/design/boardSummary'
import { ReleaseBadge } from './Peek'
import LinkChooser from './LinkChooser'
import type { BoardSummary } from '../../shared/board'
import AppSidebar, { type Page } from './AppSidebar'
import Missions from './Missions'
import Home from './Home'
import Footer from './Footer'
import { Releases } from './Release'
import Factory from './Factory'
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

/** « 8,2 Go », « 340 Mo »: a folder's room, as people say it. */
const gigabytes = (bytes: number): string =>
  bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go`
    : `${Math.max(1, Math.round(bytes / 1024 ** 2))} Mo`
import { AlertTriangle, PanelLeft } from '@/components/design/icons'
import ProjectPage from './ProjectPage'
import Budget from './Budget'
import System from './System'
import ProjectTunnel from './ProjectTunnel'
import { FOUNDATION_VERSION } from '../../shared/foundationVersion'
import SetupView from './SetupView'
import SecretRequests from './SecretRequests'
import Settings, { useUpdateState } from './Settings'
import { newer } from '../../shared/update'
import Tickets from './Tickets'
import Chat, { type DiscussionTarget } from './Chat'
import Discussions from './Discussions'
import NewTicketDialog from './NewTicketDialog'
import TicketCapture from './TicketCapture'
import Palette from './Palette'
import { ToolArea, ToolRail, ToolsProvider, useTools } from './Tools'
import { ShadeBackdrop, ShadeFrameProvider, useShadeCovered, useShadeOn } from './Shade'
import type { TicketType } from '../../shared/templates'
import type { TicketPhase, TicketRow } from '../../shared/entities'
import { t } from '../../shared/i18n'

export default function App(): React.JSX.Element {
  // A newer Jarvis.app to install: said beside Réglages, where the update lives.
  const updateState = useUpdateState()
  const updateHint =
    updateState?.phase === 'ready' || (updateState?.latest && !updateState.dev && newer(updateState.latest, updateState.current.version))
      ? t('settings.jarvis.sidebar', { version: `v${updateState.latest}` })
      : undefined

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
    setCapture(null)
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
  // « Fais la mise en place » in a discussion: its setup screen opens, over it.
  useEffect(
    () =>
      window.atelier.onSetupOpen((path) => {
        void window.atelier.projects().then((l) => {
          const p = l.find((x) => x.path === path)
          if (p) setSettingUp(p)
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
        toast.custom(
          (id) => (
            <VersionCard
              id={id}
              name={p.name}
              onAnalyse={() => {
                setRevising(true)
                setSettingUp(p)
              }}
              onLater={() => rememberLater(p.path)}
            />
          ),
          { duration: Infinity },
        )
      })
    }
  }, [projects])

  // The board at a glance, beside « Tickets » in the rail.
  const [boardSummary, setBoardSummary] = useState<Record<string, BoardSummary>>({})
  useEffect(() => {
    if (typeof window.atelier.boardSummary !== 'function') return
    const read = (): void => void window.atelier.boardSummary().then(setBoardSummary)
    read()
    const timer = setInterval(read, 2000)
    return () => clearInterval(timer)
  }, [])
  // A ticket link clicked in a terminal (« jarvis://ticket/… », written by a discussion): its page opens.
  useEffect(() => {
    const open = (e: Event): void => {
      const id = (e as CustomEvent<string>).detail
      // A screen that holds it opens it there: a mission's ticket, in its mission (ticketClaims.ts).
      if (claimed(id)) return
      void window.atelier.ticket(id).then((t) => {
        if (!t) return
        setSettingsOpen(false)
        setPage('tickets')
        setCapture({ id: t.id, type: t.type, project: t.project, phase: t.phase })
      })
    }
    window.addEventListener('jarvis:open-ticket', open)
    return () => window.removeEventListener('jarvis:open-ticket', open)
  }, [])
  // A session puts something in front of the person (screen_open): a ticket, the board, the
  // releases. A web page opens in the discussion's own browser (Chat.tsx).
  useEffect(
    () =>
      window.atelier.onScreenOpen((r) => {
        if (r.what === 'ticket' && r.ticket) window.dispatchEvent(new CustomEvent('jarvis:open-ticket', { detail: r.ticket }))
        if (r.what === 'board' || r.what === 'releases') {
          setSettingsOpen(false)
          setCapture(null)
          setPage(r.what === 'board' ? 'tickets' : 'releases')
        }
      }),
    [],
  )
  // An OPEN ticket. It always exists: we no longer open it to create it.
  const [capture, setCapture] = useState<{
    id: string
    type: TicketType
    project: string
    session?: string
    phase?: TicketPhase
    /** the side view to bring in front on opening (`demo`: a ticket to test) */
    view?: string
  } | null>(null)
  // Ticket folders that could go: a short card that stands out, one click to free them (Theo, 2026-10-14).
  useEffect(
    () =>
      window.atelier.onPurgeOffer?.((o) =>
        toast.custom((id) => <PurgeCard id={id} count={o.count} bytes={o.bytes} />, { duration: Infinity }),
      ),
    [],
  )
  // A session kept a remark in a project's memory: said wherever you are, quietly (Theo, 2026-10-14).
  useEffect(
    () =>
      window.atelier.onMemoryWritten?.((m) =>
        toast(t('app.remembered', { project: m.projectName }), { description: m.text, duration: 6000 }),
      ),
    [],
  )
  /** Open a ticket from anywhere (⌘K, a shipped ticket on the Livraisons page). */
  const openTicket = (t: TicketRow, view?: string): void => {
    followProject(t.project)
    setSettingsOpen(false)
    setPage('tickets')
    setCapture({ id: t.id, type: t.type, project: t.project, session: t.session || undefined, phase: t.phase, view })
  }
  // The Usine page, on a project's block: what waits on you there is at its top.
  const [factoryFocus, setFactoryFocus] = useState<string | null>(null)
  // The small creation dialog. The ticket doesn't exist yet at this point.
  const [creatingTicket, setCreatingTicket] = useState(false)
  // The command palette, ⌘K.
  const [palette, setPalette] = useState(false)
  const [gh, setGh] = useState<GhState | null>(null)
  // The two side panels, driven from the top bar. Their state is remembered:
  // it's a choice of screen space, not a preference to ask again at every
  // launch.
  const [railOpen, setRailOpen] = useState(
    () => !['closed', 'ferme'].includes(localStorage.getItem('atelier.rail') ?? ''),
  )
  const [rightPanelOpen] = useState(
    () => !['closed', 'ferme'].includes(localStorage.getItem('atelier.panneau') ?? ''),
  )
  useEffect(() => {
    localStorage.setItem('atelier.rail', railOpen ? 'open' : 'closed')
    localStorage.setItem('atelier.panneau', rightPanelOpen ? 'open' : 'closed')
  }, [railOpen, rightPanelOpen])
  const [repoLinks, setRepoLinks] = useState<Map<string, RepoLink>>(new Map())
  const project = (projects ?? []).find((p) => p.path === projectPath) ?? (projects ?? [])[0] ?? null
  const chooseProject = (path: string): void => {
    try {
      localStorage.setItem('atelier.project', path)
    } catch {
      /* private window: not remembered */
    }
    setProjectPath(path)
    setCapture(null)
    if (page === 'chat') showDiscussion(path, null)
  }
  /** Something of another project opens (a ticket from ⌘K, the home, a link): the rail follows it. */
  const followProject = (path: string): void => {
    try {
      localStorage.setItem('atelier.project', path)
    } catch {
      /* private window: not remembered */
    }
    setProjectPath(path)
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

  // ⌘N opens ticket creation from any screen: a request comes when it comes,
  // not when you happen to be on the right page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.metaKey || e.ctrlKey)) return
      const k = e.key.toLowerCase()
      if (k === 'n' && e.shiftKey) {
        // ⇧⌘N: a new discussion, in the project on screen.
        e.preventDefault()
        setSettingsOpen(false)
        if (project) showDiscussion(project.path, null, true)
      } else if (k === 'n') {
        // On top of whatever is open, ticket included: creation sits above it,
        // and the created ticket takes the old one's place.
        e.preventDefault()
        setSettingsOpen(false)
        setPage('tickets')
        setCreatingTicket(true)
      } else if (k === 'k') {
        // ⌘K everywhere, even over an open ticket (Linear, VS Code).
        e.preventDefault()
        setPalette((v) => !v)
      } else if (k === ',') {
        e.preventDefault()
        setSettingsOpen(true)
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
  // Whose pages the tool area shows: the screen on display (a ticket, a setup, a discussion), else
  // the pages of no screen in particular.
  const scope = capture
    ? `ticket:${capture.id}`
    : settingUp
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
              go={(p) => {
                // An open ticket sits ON TOP of the page: going back to it
                // closes the ticket, otherwise the click does nothing visible.
                setCapture(null)
                // The Usine from the rail: its overview, not the project « À toi » last opened.
                if (p === 'factory') setFactoryFocus(null)
                setPage(p)
              }}
              badges={{}}
              summaries={{
                tickets: <BoardSummaryBadge s={project ? (boardSummary[project.path] ?? null) : null} />,
                ...(project ? { releases: <ReleaseBadge project={project.path} /> } : {}),
              }}
              boards={boardSummary}
              onSettings={() => setSettingsOpen(true)}
              onSearch={() => setPalette(true)}
              ticketOpen={!!capture}
              underBar={merged || folded}
              projects={projects ?? []}
              project={project}
              onProject={chooseProject}
              onNewProject={() => setCreating(true)}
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
          {page === 'releases' && (
            <PageContainer>
              <Releases projects={projects ?? []} onOpenTicket={openTicket} />
            </PageContainer>
          )}
          {page === 'factory' && <Factory projects={projects ?? []} onOpenTicket={openTicket} focus={factoryFocus} />}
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

          {page === 'home' && (
            <Home
              onOpenTicket={(id, view) =>
                void window.atelier.localTickets().then((l) => {
                  const x = l.find((y) => y.id === id)
                  if (x) openTicket(x, view)
                })
              }
              onOpenReleases={() => setPage('releases')}
              onOpenFactory={(project) => {
                setFactoryFocus(project)
                setPage('factory')
              }}
              onNewTicket={() => {
                setPage('tickets')
                setCreatingTicket(true)
              }}
              onNewDiscussion={() => {
                if (project) showDiscussion(project.path, null, true)
              }}
              onOpenDiscussion={(project, session) => showDiscussion(project, session)}
            />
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

          {page === 'tickets' && project && (
            <Tickets
              key={project.path}
              project={project}
              onDiscuss={(p) => showDiscussion(p.path, null)}
              onCapture={() => setCreatingTicket(true)}
              onResume={(t) => setCapture(t)}
            />
          )}

              </FramePage>

              {/* The dialog phrases the request; the ticket screen works on
                  it. We land straight in the latter, its cleanup session
                  already started and the request sent. */}
              {creatingTicket && (
                <NewTicketDialog
                  projects={projects ?? []}
                  current={project?.path}
                  onClose={() => setCreatingTicket(false)}
                  onCreate={({ id, type, project }) => {
                    // The ticket exists with its request held back. We open
                    // it, but nothing starts: launching the cleanup is a
                    // separate gesture, made when there's time to follow it.
                    setCreatingTicket(false)
                    setCapture({ id, type, project, phase: 'raw' })
                  }}
                />
              )}

              {capture && (
                <TicketCapture
                  key={capture.id}
                  projects={projects ?? []}
                  onResume={capture}
                  onClose={() => setCapture(null)}
                  rightPanel={rightPanelOpen}
                />
              )}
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
              {/* A session asked for a secret: its card, wherever you are. */}
              <SecretRequests projectName={(path) => (projects ?? []).find((p) => p.path === path)?.name ?? path.split('/').pop() ?? path} />
            </FrameInset>
            <ToolArea />
            <ToolRail />
            </ScreenFrame>

          </SidebarProvider>
        )}
      </div>

      <Footer
        onOpenSession={(s) => {
          if (s.kind === 'discussion') return showDiscussion(s.project, s.target || null)
          if (s.kind === 'release') return setPage('releases')
          if (s.kind === 'factory') return setPage('factory')
          if (s.kind === 'setup') {
            const p = (projects ?? []).find((x) => x.path === s.target)
            if (p) setSettingUp(p)
            return
          }
          void window.atelier.localTickets().then((l) => {
            const x = l.find((y) => y.id === s.target)
            if (x) openTicket(x)
          })
        }}
      />

      {/* Above the footer (32 px), not over it. */}
      <Toaster offset={{ bottom: 44, right: 16 }} />

      <Palette
        open={palette}
        onClose={() => setPalette(false)}
        projects={projects ?? []}
        onOpenTicket={openTicket}
        onNewTicket={() => {
          setSettingsOpen(false)
          setPage('tickets')
          setCreatingTicket(true)
        }}
        onNewProject={() => setCreating(true)}
        onSettings={() => setSettingsOpen(true)}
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
