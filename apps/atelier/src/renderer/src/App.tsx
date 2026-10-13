import { useEffect, useState } from 'react'
import type { Survey, Project, RepoLink, GhState } from '../../shared/types'
import AppSidebar, { type Page } from './AppSidebar'
import { ThemeToggle } from '@/components/theme'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { AlertTriangle, PanelLeft, PanelRight, RefreshCw, Search } from 'lucide-react'
import Projects from './Projects'
import Budget from './Budget'
import SetupTunnel from './setup/SetupTunnel'
import Creation from './Creation'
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
import { Shortcut } from '@/components/design/misc'
import type { TicketType } from '../../shared/templates'
import type { TicketPhase } from '../../shared/entities'
import { t } from '../../shared/i18n'

export default function App(): React.JSX.Element {
  // A newer Jarvis.app to install: said beside Réglages, where the update lives.
  const updateState = useUpdateState()
  const updateHint =
    updateState?.phase === 'ready' || (updateState?.latest && !updateState.dev && newer(updateState.latest, updateState.current.version))
      ? t('settings.jarvis.sidebar', { version: `v${updateState.latest}` })
      : undefined

  // The first page is the discussion (« Lancer une discussion »): which one, and the one on screen.
  const [page, setPage] = useState<Page>('chat')
  const [discussion, setDiscussion] = useState<DiscussionTarget | null>(() => {
    try {
      const project = localStorage.getItem('atelier.chat.project')
      return project ? { project, session: null, fresh: false, n: 0 } : null
    } catch {
      return null
    }
  })
  const [discussionOnScreen, setDiscussionOnScreen] = useState<string | null>(null)
  const showDiscussion = (project: string, session: string | null, fresh = false): void => {
    try {
      localStorage.setItem('atelier.chat.project', project)
    } catch {
      /* private window: not remembered */
    }
    setCapture(null)
    setSettingsOpen(false)
    setPage('chat')
    setDiscussion((d) => ({ project, session, fresh, n: (d?.n ?? 0) + 1 }))
  }
  const [survey, setSurvey] = useState<Survey | null>(null)
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // The old set-up tunnel: only « Reprendre » leads there now, for a project whose set-up is unfinished.
  const [setup, setSetup] = useState<{ resume: Project | null } | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  // Creating a project with the AI, or importing one (« Ajouter un projet… », ticket 17):
  // the same full screen, its session lives on when it closes.
  const [creating, setCreating] = useState<false | 'create' | 'import'>(false)
  // Importing a repo (« Les parcours de mise en place », decision 019): choose
  // the folder, the project is declared, and its setup session opens — the
  // `setup` skill writes the foundation with you.
  const [settingUp, setSettingUp] = useState<Project | null>(null)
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
  // A ticket link clicked in a terminal (« jarvis://ticket/… », written by a discussion): its page opens.
  useEffect(() => {
    const open = (e: Event): void => {
      const id = (e as CustomEvent<string>).detail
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
  const importProject = async (): Promise<void> => {
    const f = await window.atelier.setup.pickFolder()
    if (!f) return
    if (!f.isRepo) await window.atelier.setup.initGit(f.path)
    const p = await window.atelier.addProject(f.path)
    await window.atelier.setup.finish(f.path)
    setProjects(await window.atelier.projects())
    if (p) setSettingUp(p)
  }
  // An OPEN ticket. It always exists: we no longer open it to create it.
  const [capture, setCapture] = useState<{
    id: string
    type: TicketType
    project: string
    session?: string
    phase?: TicketPhase
  } | null>(null)
  // The small creation dialog. The ticket doesn't exist yet at this point.
  // `project`: the project to create it on, when the set-up tunnel opened it.
  const [creatingTicket, setCreatingTicket] = useState<boolean | { project: string }>(false)
  // The command palette, ⌘K.
  const [palette, setPalette] = useState(false)
  const [gh, setGh] = useState<GhState | null>(null)
  // The two side panels, driven from the top bar. Their state is remembered:
  // it's a choice of screen space, not a preference to ask again at every
  // launch.
  const [railOpen, setRailOpen] = useState(
    () => !['closed', 'ferme'].includes(localStorage.getItem('atelier.rail') ?? ''),
  )
  const [rightPanelOpen, setRightPanelOpen] = useState(
    () => !['closed', 'ferme'].includes(localStorage.getItem('atelier.panneau') ?? ''),
  )
  useEffect(() => {
    localStorage.setItem('atelier.rail', railOpen ? 'open' : 'closed')
    localStorage.setItem('atelier.panneau', rightPanelOpen ? 'open' : 'closed')
  }, [railOpen, rightPanelOpen])
  const [repoLinks, setRepoLinks] = useState<Map<string, RepoLink>>(new Map())

  const reload = (): void => {
    setBusy(true)
    setError(null)
    Promise.all([window.atelier.survey(), window.atelier.projects()])
      .then(([r, p]) => {
        setSurvey(r)
        setProjects(p)
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setBusy(false))

    // GitHub is queried separately: it's network, the disk doesn't wait.
    window.atelier.gh().then(setGh)
  }

  useEffect(reload, [])

  // The MCP page reads the .mcp.json files: the tunnel and a project's MCP tab
  // write them, so it is read again when they close.
  const refreshSurvey = (): void => void window.atelier.survey().then(setSurvey)

  // ⌘N opens ticket creation from any screen: a request comes when it comes,
  // not when you happen to be on the right page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.metaKey || e.ctrlKey)) return
      const k = e.key.toLowerCase()
      if (k === 'n') {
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

  return (
    <div className="flex h-full flex-col">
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
        className="relative flex h-10 shrink-0 items-center gap-1 border-b bg-sidebar pl-[84px] pr-1.5"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={() => setRailOpen((v) => !v)}
            title={railOpen ? t('app.collapseMenu') : t('app.expandMenu')}
            aria-label={t('app.toggleMenu')}
          >
            <PanelLeft className="size-4" />
          </Button>
        </div>

        <span className="ml-1.5 select-none text-ui font-medium text-muted-foreground">
          {t('app.appName')}
        </span>

        <span className="flex-1" />

        {/* The palette's front door, in the center, with its shortcut: you
            learn ⌘K by seeing it (Linear, VS Code). */}
        <button
          type="button"
          onClick={() => setPalette(true)}
          className="absolute left-1/2 flex h-6 w-[min(360px,40vw)] -translate-x-1/2 items-center gap-2 rounded-md border bg-background px-2 text-note text-muted-foreground hover:border-input hover:text-foreground"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <Search className="size-3.5" />
          <span className="flex-1 text-left">{t('app.searchHint')}</span>
          <Shortcut keys="⌘K" />
        </button>

        <div
          className="flex items-center gap-1"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={reload}
            disabled={busy}
            title={t('app.reload')}
            aria-label={t('app.reload')}
          >
            <RefreshCw className={busy ? 'size-4 animate-spin' : 'size-4'} />
          </Button>
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={() => setRightPanelOpen((v) => !v)}
            disabled={!capture}
            title={rightPanelOpen ? t('app.collapsePanel') : t('app.expandPanel')}
            aria-label={t('app.togglePanel')}
          >
            <PanelRight className="size-4" />
          </Button>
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
                setPage(p)
              }}
              badges={{}}
              onSettings={() => setSettingsOpen(true)}
              ticketOpen={!!capture}
            >
              <Discussions
                projects={projects ?? []}
                current={page === 'chat' ? discussionOnScreen : null}
                onOpen={(d) => showDiscussion(d.project, d.session)}
                onNew={(p) => {
                  const project = p ?? discussion?.project ?? projects?.[0]?.path
                  if (project) showDiscussion(project, null, true)
                }}
              />
            </AppSidebar>

            {/* `relative`: a ticket's sheet sits HERE, over the content, and
                leaves both side panels visible. */}
            <SidebarInset className="relative min-h-0 overflow-hidden">
              <div className="h-full overflow-y-auto">
              {error && (
                <Alert variant="destructive" className="m-6 w-auto">
                  <AlertTriangle />
                  <AlertTitle>{t('app.readFailed')}</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

          {/* A project is a work object, not a setting: it has its page in the rail. */}
          {page === 'budget' && (
            <div className="w-full px-8 py-6">
              <Budget />
            </div>
          )}
          {page === 'projects' && (
            <div className="w-full px-8 py-6">
              <Projects
                projects={projects ?? []}
                openAdd={() => void importProject()}
                openCreate={() => setCreating('create')}
                resumeSetup={(p) => setSetup({ resume: p })}
                repoLinks={repoLinks}
                gh={gh}
                remove={(path) => {
                  setProjects((l) => (l ?? []).filter((p) => p.path !== path))
                  window.atelier.remove(path)
                }}
              />
            </div>
          )}

          {page === 'chat' && (
            <Chat
              projects={projects ?? []}
              target={discussion}
              onProject={(p) => showDiscussion(p, null)}
              onNew={(p) => showDiscussion(p, null, true)}
              onSession={setDiscussionOnScreen}
            />
          )}

          {page === 'tickets' && (
            <Tickets
              projects={projects ?? []}
              onDiscuss={(p) => showDiscussion(p.path, null)}
              onCapture={() => setCreatingTicket(true)}
              onResume={(t) => setCapture(t)}
              onSettings={() => setSettingsOpen(true)}
            />
          )}

              </div>

              {/* The dialog phrases the request; the ticket screen works on
                  it. We land straight in the latter, its cleanup session
                  already started and the request sent. */}
              {creatingTicket && (
                <NewTicketDialog
                  projects={projects ?? []}
                  initialProject={typeof creatingTicket === 'object' ? creatingTicket.project : undefined}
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
              {settingUp && <SetupView project={settingUp} onClose={() => setSettingUp(null)} />}
              {/* A session asked for a secret: its card, wherever you are. */}
              <SecretRequests projectName={(path) => (projects ?? []).find((p) => p.path === path)?.name ?? path.split('/').pop() ?? path} />
            </SidebarInset>

          </SidebarProvider>
        )}
      </div>

      <Toaster />

      <Palette
        open={palette}
        onClose={() => setPalette(false)}
        projects={projects ?? []}
        onOpenTicket={(t) => {
          setSettingsOpen(false)
          setPage('tickets')
          setCapture({
            id: t.id,
            type: t.type,
            project: t.project,
            session: t.session || undefined,
            phase: t.phase,
          })
        }}
        onNewTicket={() => {
          setSettingsOpen(false)
          setPage('tickets')
          setCreatingTicket(true)
        }}
        onNewProject={() => setCreating('create')}
        onSettings={() => setSettingsOpen(true)}
      />

      {creating && (
        <Creation
          key={creating}
          mode={creating}
          onClose={() => {
            setCreating(false)
            reload()
          }}
        />
      )}

      {setup && (
        <SetupTunnel
          resume={setup.resume}
          onClose={() => {
            setSetup(null)
            refreshSurvey()
          }}
          onProjectsChanged={() => void window.atelier.projects().then(setProjects)}
          onFirstTicket={(project) => {
            setSetup(null)
            refreshSurvey()
            setSettingsOpen(false)
            setPage('tickets')
            setCreatingTicket({ project })
          }}
        />
      )}
    </div>
  )
}

