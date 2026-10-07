import { useEffect, useState } from 'react'
import type { Releve, Projet, LienGitHub, EtatGh } from '../../partage/types'
import { enClair } from '../../partage/types'
import Rail, { type Page } from './Rail'
import { BasculeTheme } from '@/components/theme'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import Projets from './Projets'
import Connexions from './Connexions'
import AjoutProjet from './AjoutProjet'
import Reglages from './Reglages'
import Tickets from './Tickets'
import NouveauTicket from './NouveauTicket'
import type { TypeTicket } from '../../partage/modeles'

export default function App(): React.JSX.Element {
  const [page, setPage] = useState<Page>('projets')
  const [releve, setReleve] = useState<Releve | null>(null)
  const [projets, setProjets] = useState<Projet[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [ajout, setAjout] = useState(false)
  const [reglages, setReglages] = useState(false)
  // null = fermé ; objet vide = nouveau ; objet rempli = reprise d'un ticket.
  const [capture, setCapture] = useState<
    null | { id: string; type: TypeTicket; projet: string; session?: string } | Record<string, never>
  >(null)
  const [gh, setGh] = useState<EtatGh | null>(null)
  const [liens, setLiens] = useState<Map<string, LienGitHub>>(new Map())

  const relire = (): void => {
    setOccupe(true)
    setErreur(null)
    Promise.all([window.atelier.relever(), window.atelier.projets()])
      .then(([r, p]) => {
        setReleve(r)
        setProjets(p)
      })
      .catch((e: Error) => setErreur(e.message))
      .finally(() => setOccupe(false))

    // GitHub est interrogé à part : c'est du réseau, le disque n'attend pas.
    window.atelier.gh().then(setGh)
  }

  useEffect(relire, [])

  // ⌘N ouvre la création d'un ticket depuis n'importe quel écran : une demande
  // arrive quand elle arrive, pas quand on est sur la bonne page.
  useEffect(() => {
    const auClavier = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        setPage('tickets')
        setCapture({})
      }
    }
    window.addEventListener('keydown', auClavier)
    return () => window.removeEventListener('keydown', auClavier)
  }, [])

  // Les liens suivent la liste des projets, sans la bloquer.
  useEffect(() => {
    const slugs = (projets ?? []).map((p) => p.slug)
    if (slugs.length === 0) return
    window.atelier.liens(slugs).then((l) => setLiens(new Map(l.map((x) => [x.slug, x]))))
  }, [projets])

  const souci = releve ? releve.projets.flatMap((p) => p.serveurs).filter(enClair).length : 0

  return (
    <div className="flex h-full flex-col">
      <header
        className="flex shrink-0 items-center justify-between gap-4 border-b bg-card px-5 pb-3 pt-10"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div className="flex items-center gap-2.5 pl-16">
          <span className="flex size-6 items-center justify-center rounded-lg bg-primary">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
              <path d="M4 7h16M4 12h10M4 17h6" />
            </svg>
          </span>
          <span className="text-[15px] font-semibold">L'atelier</span>
        </div>
        <div
          className="flex items-center gap-1.5"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <Button variant="outline" size="sm" onClick={relire} disabled={occupe}>
            <RefreshCw className={occupe ? 'animate-spin' : undefined} />
            {occupe ? 'Lecture…' : 'Relire le disque'}
          </Button>
          <BasculeTheme />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {reglages ? (
          <Reglages
            fermer={() => setReglages(false)}
            gh={gh}
            rechargerGh={() => window.atelier.gh().then(setGh)}
            rechargerProjets={relire}
          />
        ) : (
          <SidebarProvider className="min-h-0 flex-1">
            <Rail
              page={page}
              aller={setPage}
              alertes={{ connexions: souci }}
              ouvrirReglages={() => setReglages(true)}
            />

            <SidebarInset className="min-h-0 overflow-y-auto">
              {erreur && (
                <Alert variant="destructive" className="m-6 w-auto">
                  <AlertTriangle />
                  <AlertTitle>La lecture a échoué</AlertTitle>
                  <AlertDescription>{erreur}</AlertDescription>
                </Alert>
              )}

          {page === 'projets' &&
            (projets ? (
              <Projets
                projets={projets}
                ouvrirAjout={() => setAjout(true)}
                liens={liens}
                gh={gh}
                retirer={(chemin) => {
                  setProjets((l) => (l ?? []).filter((p) => p.chemin !== chemin))
                  window.atelier.retirer(chemin)
                }}
              />
            ) : (
              <Attente quoi="Lecture des dépôts…" />
            ))}

          {page === 'connexions' &&
            (releve ? (
              <Connexions inv={releve} gh={gh} rechargerGh={() => window.atelier.gh().then(setGh)} />
            ) : (
              <Attente quoi="Relevé des connexions…" />
            ))}

          {page === 'tickets' && (
            <Tickets
              projets={projets ?? []}
              ouvrirNouveau={() => setCapture({})}
              reprendre={(t) => setCapture(t)}
            />
          )}

          {page === 'decisions' && (
            <Vide
              titre="Les décisions"
              texte="Rien ne t'attend, parce qu'aucune session d'agent ne tourne encore. Cet écran se remplira quand l'app saura lancer une session et recevoir son flux."
            />
          )}
            </SidebarInset>
          </SidebarProvider>
        )}
      </div>

      <Toaster />

      {capture && (
        <NouveauTicket
          key={'id' in capture ? capture.id : 'neuf'}
          projets={projets ?? []}
          reprendre={
            'id' in capture
              ? (capture as { id: string; type: TypeTicket; projet: string; session?: string })
              : null
          }
          fermer={() => setCapture(null)}
          cree={() => {
            setCapture(null)
            setPage('tickets')
          }}
        />
      )}

      {ajout && (
        <AjoutProjet
          fermer={() => setAjout(false)}
          ajoute={(c) => {
            setAjout(false)
            window.atelier.ajouter(c.chemin, c.slug, c.nom).then((p) => {
              if (p) setProjets((l) => [...(l ?? []), p].sort((a, b) => a.nom.localeCompare(b.nom)))
            })
          }}
        />
      )}
    </div>
  )
}

function Attente({ quoi }: { quoi: string }): React.JSX.Element {
  return <p className="m-8 text-sm text-muted-foreground">{quoi}</p>
}

function Vide({ titre, texte }: { titre: string; texte: string }): React.JSX.Element {
  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <h1 className="text-[32px] font-medium leading-tight">{titre}</h1>
      <p className="mt-3 max-w-[64ch] text-sm leading-relaxed text-muted-foreground">{texte}</p>
    </div>
  )
}
