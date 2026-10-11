import { useEffect, useState } from 'react'
import type { Survey, Project, RepoLink, GhState } from '../../shared/types'
import { isExposed } from '../../shared/types'
import AppSidebar, { type Page } from './AppSidebar'
import { ThemeToggle } from '@/components/theme'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { AlertTriangle, PanelLeft, PanelRight, RefreshCw, Search } from 'lucide-react'
import Connections from './Connections'
import AddProject from './AddProject'
import PrototypeMiseEnPlace from './PrototypeMiseEnPlace'
import Settings from './Settings'
import Tickets from './Tickets'
import NewTicketDialog from './NewTicketDialog'
import TicketCapture from './TicketCapture'
import Palette from './Palette'
import { Shortcut } from '@/components/design/misc'
import type { TicketType } from '../../shared/templates'
import type { TicketPhase } from '../../shared/entities'
import { t } from '../../shared/i18n'

export default function App(): React.JSX.Element {
  const [page, setPage] = useState<Page>('tickets')
  const [survey, setSurvey] = useState<Survey | null>(null)
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  // An OPEN ticket. It always exists: we no longer open it to create it.
  const [capture, setCapture] = useState<{
    id: string
    type: TicketType
    project: string
    session?: string
    phase?: TicketPhase
  } | null>(null)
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

  const issue = survey ? survey.projects.flatMap((p) => p.servers).filter(isExposed).length : 0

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
            onClose={() => setSettingsOpen(false)}
            gh={gh}
            reloadGh={() => window.atelier.gh().then(setGh)}
            reloadProjects={reload}
            projects={projects ?? []}
            repoLinks={repoLinks}
            openAdd={() => setAdding(true)}
            removeProject={(path) => {
              setProjects((l) => (l ?? []).filter((p) => p.path !== path))
              window.atelier.remove(path)
            }}
          />
        ) : (
          <SidebarProvider
            open={railOpen}
            onOpenChange={setRailOpen}
            className="min-h-0 flex-1"
            style={{ '--sidebar-width': '12.5rem' } as React.CSSProperties}
          >
            <AppSidebar
              page={page}
              go={(p) => {
                // An open ticket sits ON TOP of the page: going back to it
                // closes the ticket, otherwise the click does nothing visible.
                setCapture(null)
                setPage(p)
              }}
              badges={{ connections: issue }}
              onSettings={() => setSettingsOpen(true)}
              ticketOpen={!!capture}
            />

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

          {page === 'connections' &&
            (survey ? (
              <Connections inv={survey} />
            ) : (
              <Loading kind={t('app.loadingConnections')} />
            ))}

          {page === 'tickets' && (
            <Tickets
              projects={projects ?? []}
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
        onSettings={() => setSettingsOpen(true)}
      />

      {/* PROTOTYPE: the set-up tunnel replaces « Ajouter un projet » on this branch. */}
      <PrototypeKey onOpen={() => setAdding(true)} />
      {adding && <PrototypeMiseEnPlace onClose={() => setAdding(false)} />}
      {false && (
        <AddProject
          onClose={() => setAdding(false)}
          onAdd={(c) => {
            setAdding(false)
            window.atelier.addProject(c.path, c.slug, c.name).then((p) => {
              if (p) setProjects((l) => [...(l ?? []), p].sort((a, b) => a.name.localeCompare(b.name)))
            })
          }}
        />
      )}
    </div>
  )
}

function Loading({ kind }: { kind: string }): React.JSX.Element {
  return <p className="m-4 text-ui text-muted-foreground">{kind}</p>
}


/** PROTOTYPE: ⌘⇧O opens the set-up tunnel from anywhere. */
function PrototypeKey({ onOpen }: { onOpen: () => void }): null {
  useEffect(() => {
    const f = (e: KeyboardEvent): void => {
      if (e.metaKey && e.shiftKey && e.key.toLowerCase() === 'o') onOpen()
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [onOpen])
  return null
}
