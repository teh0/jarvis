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
import Settings from './Settings'
import Tickets from './Tickets'
import Fabrique from './Fabrique'
import TicketCapture from './TicketCapture'
import Palette from './Palette'
import { Raccourci } from '@/components/langage/divers'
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
  // La palette de commandes, ⌘K.
  const [palette, setPalette] = useState(false)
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
  // L'emplacement, dans la barre latérale, où le ticket ouvert pose ses vues.
  const [railTicket, setRailTicket] = useState<HTMLDivElement | null>(null)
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
      if (!(e.metaKey || e.ctrlKey)) return
      const k = e.key.toLowerCase()
      if (k === 'n') {
        // Par-dessus ce qui est ouvert, ticket compris : la création se pose
        // au-dessus, et le ticket créé prend la place de l'ancien.
        e.preventDefault()
        setReglages(false)
        setPage('tickets')
        setNeuf(true)
      } else if (k === 'k') {
        // ⌘K partout, même par-dessus un ticket ouvert (Linear, VS Code).
        e.preventDefault()
        setPalette((v) => !v)
      } else if (k === ',') {
        e.preventDefault()
        setReglages(true)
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
        className="relative flex h-10 shrink-0 items-center gap-1 border-b bg-sidebar pl-[84px] pr-1.5"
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

        <span className="ml-1.5 select-none text-ui font-medium text-muted-foreground">
          L&apos;atelier
        </span>

        <span className="flex-1" />

        {/* La porte d'entrée de la palette, au centre, avec son raccourci :
            on apprend ⌘K en le voyant (Linear, VS Code). */}
        <button
          type="button"
          onClick={() => setPalette(true)}
          className="absolute left-1/2 flex h-6 w-[min(360px,40vw)] -translate-x-1/2 items-center gap-2 rounded-md border bg-background px-2 text-note text-muted-foreground hover:border-input hover:text-foreground"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <Search className="size-3.5" />
          <span className="flex-1 text-left">Aller à un ticket, une commande…</span>
          <Raccourci touches="⌘K" />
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
          <SidebarProvider
            open={railOuvert}
            onOpenChange={setRailOuvert}
            className="min-h-0 flex-1"
            style={{ '--sidebar-width': '12.5rem' } as React.CSSProperties}
          >
            <AppSidebar
              page={page}
              go={(p) => {
                // Un ticket ouvert se pose PAR-DESSUS la page : y revenir,
                // c'est le fermer, sinon le clic ne fait rien de visible.
                setCapture(null)
                setPage(p)
              }}
              badges={{ connexions: issue }}
              onSettings={() => setReglages(true)}
              ticketOuvert={!!capture}
              emplacementTicket={setRailTicket}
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
              <Connections inv={survey} />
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

              </div>

              {/* La boîte formule la demande ; l'écran du ticket la travaille.
                  On atterrit directement dans le second, sa session de
                  normalisation déjà lancée et la demande partie. */}
              {neuf && (
                <Fabrique
                  projects={projects ?? []}
                  onClose={() => setNeuf(false)}
                  onCreate={({ id, type, project }) => {
                    // Le ticket existe avec sa demande en réserve. On l'ouvre,
                    // mais rien ne démarre : lancer la normalisation est un geste
                    // à part, qu'on fait quand on a le temps de suivre.
                    setNeuf(false)
                    setCapture({ id, type, project, phase: 'brut' })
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
                  rail={railTicket}
                />
              )}
            </SidebarInset>

          </SidebarProvider>
        )}
      </div>

      <Toaster />

      <Palette
        ouverte={palette}
        fermer={() => setPalette(false)}
        projects={projects ?? []}
        ouvrirTicket={(t) => {
          setReglages(false)
          setPage('tickets')
          setCapture({
            id: t.id,
            type: t.type,
            project: t.project,
            session: t.session || undefined,
            phase: t.phase,
          })
        }}
        nouveauTicket={() => {
          setReglages(false)
          setPage('tickets')
          setNeuf(true)
        }}
        reglages={() => setReglages(true)}
      />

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
  return <p className="m-4 text-ui text-muted-foreground">{kind}</p>
}

