import { useEffect, useState } from 'react'
import type { Survey, Project, RepoLink, GhState } from '../../shared/types'
import { isExposed } from '../../shared/types'
import AppSidebar, { type Page } from './AppSidebar'
import { ThemeToggle } from '@/components/theme'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { AlertTriangle, PanelLeft, PanelRight, RefreshCw } from 'lucide-react'
import Connections from './Connections'
import AddProject from './AddProject'
import Settings from './Settings'
import Tickets from './Tickets'
import Fabrique from './Fabrique'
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
  // Un ticket OUVERT. Il existe forcément : on ne l'ouvre plus pour le créer.
  const [capture, setCapture] = useState<{
    id: string
    type: TicketType
    project: string
    session?: string
    phase?: TicketPhase
  } | null>(null)
  // La petite boîte de création. Le ticket n'existe pas encore à ce stade.
  const [neuf, setNeuf] = useState(false)
  const [gh, setGh] = useState<GhState | null>(null)
  // Les deux panneaux de côté, pilotés depuis la barre du haut. Leur état se
  // retient : c'est un choix de place à l'écran, pas une préférence qu'on
  // redemande à chaque lancement.
  const [railOuvert, setRailOuvert] = useState(
    () => localStorage.getItem('atelier.rail') !== 'ferme',
  )
  const [panneauDroit, setPanneauDroit] = useState(
    () => localStorage.getItem('atelier.panneau') !== 'ferme',
  )
  useEffect(() => {
    localStorage.setItem('atelier.rail', railOuvert ? 'ouvert' : 'ferme')
    localStorage.setItem('atelier.panneau', panneauDroit ? 'ouvert' : 'ferme')
  }, [railOuvert, panneauDroit])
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
        setNeuf(true)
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
      {/* Une barre de 44 px, dans laquelle les pastilles du système se centrent. Les replis des
          panneaux sont à ses extrémités, du côté du panneau qu'ils ferment : on
          ne cherche pas le bouton, il est là où va la chose. Le reste de la barre
          est la zone de glissement — elle est gérée par le système, donc tout ce
          qui s'y pose doit s'en exclure explicitement, sinon il perd ses clics. */}
      <header
        className="flex h-11 shrink-0 items-center gap-1 border-b bg-card pl-[96px] pr-1.5"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={() => setRailOuvert((v) => !v)}
            title={railOuvert ? 'Replier le menu' : 'Déplier le menu'}
            aria-label="Replier ou déplier le menu"
          >
            <PanelLeft className="size-4" />
          </Button>
        </div>

        <span className="ml-1.5 select-none text-[12.5px] font-medium text-muted-foreground">
          L&apos;atelier
        </span>

        <span className="flex-1" />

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
            title="Relire le disque"
            aria-label="Relire le disque"
          >
            <RefreshCw className={busy ? 'size-4 animate-spin' : 'size-4'} />
          </Button>
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={() => setPanneauDroit((v) => !v)}
            disabled={!capture}
            title={panneauDroit ? 'Replier le panneau' : 'Déplier le panneau'}
            aria-label="Replier ou déplier le panneau"
          >
            <PanelRight className="size-4" />
          </Button>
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
          <SidebarProvider open={railOuvert} onOpenChange={setRailOuvert} className="min-h-0 flex-1">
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
              onCapture={() => setNeuf(true)}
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

                      {/* La fabrique se pose DANS le contenu, comme la feuille d'un
                          ticket : la barre du système reste à elle, et rien ne vient
                          sous les pastilles de la fenêtre. */}
              {neuf && (
                <Fabrique
                  projects={projects ?? []}
                  onClose={() => setNeuf(false)}
                  onValide={({ id, type, project }) => {
                    // Validé : le ticket existe pour de bon et entre dans le flux, à sa
                    // première vraie phase.
                    // On RELIT le ticket avant de le promouvoir : écrire un titre vide
                    // effacerait celui que l'agent vient de rédiger.
                    void window.atelier.ticket(id).then(async (t) => {
                      await window.atelier.putTicket({
                        id,
                        project,
                        slug: t?.slug ?? (projects ?? []).find((p) => p.path === project)?.slug ?? '',
                        type,
                        title: t?.title ?? '',
                        phase: 'plan',
                      })
                      setNeuf(false)
                      setCapture({ id, type, project, phase: 'plan' })
                    })
                  }}
                />
              )}

              {capture && (
                <TicketCapture
                  key={capture.id}
                  projects={projects ?? []}
                  onResume={capture}
                  onClose={() => setCapture(null)}
                  panneauDroit={panneauDroit}
                  create={() => {
                    setCapture(null)
                    setPage('tickets')
                  }}
                />
              )}
            </SidebarInset>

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
