import { useEffect, useState } from 'react'
import type { Survey, Project, RepoLink, GhState } from '../../shared/types'
import { isExposed } from '../../shared/types'
import AppSidebar, { type Page } from './AppSidebar'
import { ThemeToggle } from '@/components/theme'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import Connections from './Connections'
import AddProject from './AddProject'
import Settings from './Settings'
import Tickets from './Tickets'
import LiveDrawer from './LiveDrawer'
import TicketCapture from './TicketCapture'
import type { TicketType } from '../../shared/templates'
import type { TicketPhase } from '../../shared/entities'

export default function App(): React.JSX.Element {
  const [page, setPage] = useState<Page>('tickets')
  const [survey, setReleve] = useState<Survey | null>(null)
  const [projects, setProjets] = useState<Project[] | null>(null)
  const [error, setErreur] = useState<string | null>(null)
  const [busy, setOccupe] = useState(false)
  const [adding, setAjout] = useState(false)
  const [settingsFile, setReglages] = useState(false)
  // null = fermé ; objet Empty = capture ; objet rempli = reprise d'un ticket.
  const [capture, setCapture] = useState<
    | null
    | { id: string; type: TicketType; project: string; session?: string; phase?: TicketPhase }
    | Record<string, never>
  >(null)
  const [gh, setGh] = useState<GhState | null>(null)
  // Le panneau de côté se replie, et s'en souvient : c'est un choix de place à
  // l'écran, pas une préférence qu'on redemande à chaque lancement.
  const [drawer, setDrawer] = useState(() => localStorage.getItem('atelier.drawer') !== 'ferme')
  const [repoLinks, setLiens] = useState<Map<string, RepoLink>>(new Map())

  const reload = (): void => {
    setOccupe(true)
    setErreur(null)
    Promise.all([window.atelier.survey(), window.atelier.projects()])
      .then(([r, p]) => {
        setReleve(r)
        setProjets(p)
      })
      .catch((e: Error) => setErreur(e.message))
      .finally(() => setOccupe(false))

    // GitHub est interrogé à part : c'est du réseau, le disque n'attend pas.
    window.atelier.gh().then(setGh)
  }

  useEffect(reload, [])

  // ⌘N open la création d'un ticket depuis n'importe quel écran : une demande
  // arrive quand elle arrive, pas quand on est sur la bonne page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        setPage('tickets')
        setCapture({})
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Les repoLinks suivent la list des projects, sans la bloquer.
  useEffect(() => {
    const slugs = (projects ?? []).map((p) => p.slug)
    if (slugs.length === 0) return
    window.atelier.repoLinks(slugs).then((l) => setLiens(new Map(l.map((x) => [x.slug, x]))))
  }, [projects])

  const issue = survey ? survey.projects.flatMap((p) => p.servers).filter(isExposed).length : 0

  return (
    <div className="flex h-full flex-col">
      {/* La bande de glissement est gérée par le système, pas par le DOM : tout
          ce qui la recouvre perd ses clics, même peint par-dessus. Elle ne
          couvre donc que le bloc du titre — une boîte de dialogue centrée ne
          peut plus se retrouver dessus et y perdre la moitié d'un bouton. */}
      <header className="flex shrink-0 items-center justify-between gap-4 border-b bg-card px-5 pb-3 pt-10">
        <div
          className="flex items-center gap-2.5 pl-16"
          style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
        >
          <span className="flex size-6 items-center justify-center rounded-lg bg-primary">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
              <path d="M4 7h16M4 12h10M4 17h6" />
            </svg>
          </span>
          <span className="text-[15px] font-semibold">L'atelier</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={reload} disabled={busy}>
            <RefreshCw className={busy ? 'animate-spin' : undefined} />
            {busy ? 'Lecture…' : 'Relire le disque'}
          </Button>
          <ThemeToggle />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {settingsFile ? (
          <Settings
            onClose={() => setReglages(false)}
            gh={gh}
            rechargerGh={() => window.atelier.gh().then(setGh)}
            rechargerProjets={reload}
            projects={projects ?? []}
            repoLinks={repoLinks}
            openAdd={() => setAjout(true)}
            removeProject={(path) => {
              setProjets((l) => (l ?? []).filter((p) => p.path !== path))
              window.atelier.remove(path)
            }}
          />
        ) : (
          <SidebarProvider className="min-h-0 flex-1">
            <AppSidebar
              page={page}
              go={setPage}
              badges={{ connexions: issue }}
              onSettings={() => setReglages(true)}
            />

            {/* `relative` : la feuille d'un ticket se pose ICI, sur le contenu,
                et laisse les deux panneaux de côté visibles. */}
            <SidebarInset className="relative min-h-0 overflow-hidden">
              <div className="h-full overflow-y-auto">
              {error && (
                <Alert variant="destructive" className="m-6 w-auto">
                  <AlertTriangle />
                  <AlertTitle>La lecture a échoué</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

          {page === 'connexions' &&
            (survey ? (
              <Connections inv={survey} gh={gh} rechargerGh={() => window.atelier.gh().then(setGh)} />
            ) : (
              <Loading kind="Relevé des connexions…" />
            ))}

          {page === 'tickets' && (
            <Tickets
              projects={projects ?? []}
              onCapture={() => setCapture({})}
              onResume={(t) => setCapture(t)}
              onSettings={() => setReglages(true)}
            />
          )}

          {page === 'decisions' && (
            <Vide
              title="Les décisions"
              text="Rien ne t'attend, parce qu'aucune session d'agent ne isRunning encore. Cet écran se remplira quand l'app saura lancer une session et recevoir son flux."
            />
          )}
              </div>

              {capture && (
                <TicketCapture
                  key={'id' in capture ? capture.id : 'newId'}
                  projects={projects ?? []}
                  onResume={
                    'id' in capture
                      ? (capture as {
                          id: string
                          type: TicketType
                          project: string
                          session?: string
                          phase?: TicketPhase
                        })
                      : null
                  }
                  onClose={() => setCapture(null)}
                  create={() => {
                    setCapture(null)
                    setPage('tickets')
                  }}
                />
              )}
            </SidebarInset>

            <LiveDrawer
              open={drawer}
              onToggle={() =>
                setDrawer((o) => {
                  localStorage.setItem('atelier.drawer', o ? 'ferme' : 'ouvert')
                  return !o
                })
              }
              onOpenTicket={(t) => {
                setPage('tickets')
                setCapture(t)
              }}
            />
          </SidebarProvider>
        )}
      </div>

      <Toaster />

      {adding && (
        <AddProject
          onClose={() => setAjout(false)}
          onAdd={(c) => {
            setAjout(false)
            window.atelier.addProject(c.path, c.slug, c.name).then((p) => {
              if (p) setProjets((l) => [...(l ?? []), p].sort((a, b) => a.name.localeCompare(b.name)))
            })
          }}
        />
      )}
    </div>
  )
}

function Loading({ kind }: { kind: string }): React.JSX.Element {
  return <p className="m-8 text-sm text-muted-foreground">{kind}</p>
}

function Vide({ title, text }: { title: string; text: string }): React.JSX.Element {
  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <h1 className="text-[32px] font-medium leading-tight">{title}</h1>
      <p className="mt-3 max-w-[64ch] text-sm leading-relaxed text-muted-foreground">{text}</p>
    </div>
  )
}
