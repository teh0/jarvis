import { useEffect, useMemo, useState } from 'react'
import { ChevronRight, Columns3, Ellipsis, GitBranch, GitPullRequest, Loader2, Plus, Rows3, Trash2 } from 'lucide-react'
import type { Project } from '../../shared/types'
import type { TicketType } from '../../shared/templates'
import {
  MISE_AU_PROPRE,
  termKey,
  type TicketRow,
  type TicketPhase,
} from '../../shared/entities'
import { COLONNES, type EtatGestion, type Gestion } from '../../shared/gestion'
import { identifiant } from '../../shared/format'
import { TypeTicket } from '@/components/langage/type'
import { Etat, IconeEtat, etatDePR, type NomEtat } from '@/components/langage/etat'
import { surValider } from '@/components/langage/dialogue'
import { Ident, Raccourci, TempsRelatif } from '@/components/langage/divers'
import { Progression } from '@/components/langage/progression'
import { IconeProjet } from '@/components/langage/projet'
import { pourquoiPasCochable, type LivraisonRow } from '../../shared/livraison'
import Livraison from './Livraison'
import type { Progression as LaProgression } from '../../shared/progression'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

/**
 * Le tableau ne lit que la base. Aucun appel réseau : un ticket vit dans
 * l'atelier du jour de sa capture à sa pull request, et GitHub n'en reçoit la
 * trace qu'à la fin. Interroger `gh` à chaque ouverture faisait attendre pour
 * des données qui ne sont pas la vérité.
 */
export default function Tickets({
  projects,
  onCapture,
  onResume,
  onSettings,
}: {
  projects: Project[]
  onCapture: () => void
  onResume: (t: {
    id: string
    type: TicketType
    project: string
    session?: string
    phase?: TicketPhase
  }) => void
  onSettings: () => void
}): React.JSX.Element {
  const [tickets, setTickets] = useState<TicketRow[] | null>(null)
  // Les clés vivantes sont « ticket:session ». Un ticket tourne si sa mise au
  // propre répond, ou si sa colonne dit que son workflow travaille.
  const [running, setRunning] = useState<{ id: string; alive: boolean; busy: boolean }[]>([])
  // Les tickets dont l'agent attend une réponse : ce qui t'attend passe avant
  // le reste, même pendant la mise au propre.
  const [waiting, setWaiting] = useState<Set<string>>(new Set())
  // La colonne de chaque ticket et la progression de son workflow, calculées
  // par le processus principal sur des faits (décision 010). Un ticket absent
  // de la table — pas encore relu — est à faire.
  const [gestion, setGestion] = useState<Record<string, Gestion>>({})
  // « Travaille » et « est lancée » sont deux choses : une session peut vivre et
  // attendre au prompt. Le rouet ne tourne que pour la première — sinon il tourne
  // pour un agent qui ne fait rien, et on croit un travail en cours.
  const busy = useMemo(() => new Set(running.filter((e) => e.busy).map((e) => e.id)), [running])
  // Une démo qui attend son tour ne travaille pas : la progression dit « en file ».
  const works = (t: TicketRow): boolean =>
    busy.has(termKey(t.id, MISE_AU_PROPRE)) ||
    (gestion[t.id]?.etat === 'en_cours' &&
      gestion[t.id]?.demo?.etat !== 'en_file' &&
      gestion[t.id]?.demo?.etat !== 'a_venir')
  const [filter, setFilter] = useState('Tous')
  // Les livraisons en cours, et les tickets déjà livrés (ils sortent d'« À livrer »).
  const [livs, setLivs] = useState<{
    enCours: (LivraisonRow & { nom: string; tickets: string[]; attend: boolean })[]
    livres: string[]
  }>({ enCours: [], livres: [] })
  // Les tickets cochés pour la prochaine livraison, et la livraison ouverte.
  const [coches, setCoches] = useState<Set<string>>(new Set())
  const [livraisonOuverte, setLivraisonOuverte] = useState<number | null>(null)
  const [refusLivraison, setRefusLivraison] = useState('')
  // Liste ou tableau : un choix de lecture, retenu d'une fois sur l'autre.
  const [vue, setVue] = useState<Vue>(() => {
    try {
      return localStorage.getItem('atelier.vue') === 'tableau' ? 'tableau' : 'liste'
    } catch {
      return 'liste'
    }
  })
  const choisirVue = (v: Vue): void => {
    setVue(v)
    try {
      localStorage.setItem('atelier.vue', v)
    } catch {
      /* rien : la vue par défaut suffit */
    }
  }
  const [doomed, setDoomed] = useState<TicketRow | null>(null)
  // Ce que son dossier de travail porte et qui n'est commité nulle part. Relevé
  // à l'OUVERTURE de la boîte, pas avant : un état lu il y a dix minutes aurait
  // le défaut exact qu'on veut corriger.
  const [sale, setSale] = useState<{
    combien: number
    fichiers: string[]
    branche: string
    seule: boolean
    ailleurs: string[]
  }>({ combien: 0, fichiers: [], branche: '', seule: false, ailleurs: [] })
  // Ce qu'on emporte avec le ticket. Coché par défaut selon le RISQUE, pas selon
  // une préférence : le dossier de travail ne sert plus à personne, la branche
  // oui dès qu'elle porte quelque chose que personne d'autre ne porte.
  const [emporte, setEmporte] = useState({ worktree: true, branche: false })
  // Supprimer un dossier de travail prend plusieurs secondes — il pèse des
  // gigaoctets. La boîte se fermait avant, et le ticket disparaissait du tableau
  // dix secondes plus tard : on ne savait pas si le clic avait pris.
  const [efface, setEfface] = useState(false)
  const [echec, setEchec] = useState('')
  useEffect(() => {
    if (!doomed) return
    setSale({ combien: 0, fichiers: [], branche: '', seule: false, ailleurs: [] })
    setEmporte({ worktree: true, branche: false })
    setEfface(false)
    setEchec('')
    void window.atelier.ticketSale(doomed.id).then((r) => {
      setSale(r)
      setEmporte({ worktree: true, branche: r.branche !== '' && !r.seule })
    })
  }, [doomed])

  const supprimer = async (): Promise<void> => {
    if (!doomed || efface) return
    setEfface(true)
    setEchec('')
    const r = await window.atelier.deleteTicket(doomed.id, sale.combien > 0, emporte.worktree, emporte.branche)
    setEfface(false)
    if (!r.ok) {
      setEchec(r.raison || "La suppression n'a pas abouti.")
      return
    }
    setDoomed(null)
    load()
  }

  const load = (): void => {
    // Un atelier lancé avant les livraisons n'a pas l'appel : rien ne livre.
    void (window.atelier.etatLivraisons?.() ?? Promise.resolve({ enCours: [], livres: [] })).then(setLivs)
    void window.atelier.localTickets().then(setTickets)
    void window.atelier.terminalStates().then(setRunning)
    void window.atelier.tableau().then(setGestion)
    void window.atelier.enAttente().then((l) => setWaiting(new Set(l)))
  }

  useEffect(load, [])

  // Le tableau se relit tout seul : une session qui démarre ou s'arrête change
  // la colonne d'un ticket, et un agent qui finit sa rédaction change son titre
  // — sans que personne touche à cet écran. Deux lectures locales, pas de
  // réseau : c'est une base SQLite et une liste en mémoire.
  useEffect(() => {
    const t = setInterval(load, 1500)
    return () => clearInterval(t)
  }, [])

  const visible = useMemo(
    () => (tickets ?? []).filter((t) => filter === 'Tous' || t.slug === filter),
    [tickets, filter],
  )

  if (projects.length === 0)
    return (
      <EtatVide
        titre="Aucun projet"
        texte="Un ticket appartient à un dépôt. Déclare-en un dans les réglages."
        action={
          <Button size="sm" onClick={onSettings}>
            Ouvrir les réglages
          </Button>
        }
      />
    )

  if (!tickets) return <p className="m-4 text-ui text-muted-foreground">Lecture…</p>

  const ouvrir = (t: TicketRow): void =>
    onResume({
      id: t.id,
      type: t.type,
      project: t.project,
      session: t.session || undefined,
      phase: t.phase,
    })
  const projetDe = (t: TicketRow): Project | undefined => projects.find((p) => p.path === t.project)
  const etatDe = (t: TicketRow): EtatGestion => gestion[t.id]?.etat ?? 'a_faire'
  // Une fois sa PR ouverte, le ticket passe dans « À livrer » : il attend une
  // livraison, ouverte ou déjà fusionnée à la main. Une PR fermée sans fusion
  // le rend à sa colonne (décisions de .scratch/livraison).
  const aLivrer = (t: TicketRow): boolean =>
    t.pr != null && prEtat(t) !== 'CLOSED' && !livs.livres.includes(t.id)
  const livrables = visible.filter(aLivrer)

  // ── Cocher, puis « Mettre en prod » ──
  const enLivraison = new Set(livs.enCours.flatMap((l) => l.tickets))
  const projetsQuiLivrent = livs.enCours.map((l) => l.project)
  const cochesValides = livrables.filter((t) => coches.has(t.id))
  const projetCoche = cochesValides[0]?.project ?? null
  const raisonDe = (t: TicketRow): string =>
    pourquoiPasCochable(
      { project: t.project, pr_etat: prEtat(t), pr_ci: t.pr_ci },
      { projetCoche, projetsQuiLivrent },
    )
  // Une PR fusionnée à la main est déjà dans main : elle part d'office.
  const partentDoffice = (projet: string): TicketRow[] =>
    livrables.filter((t) => t.project === projet && prEtat(t) === 'MERGED' && !enLivraison.has(t.id))
  const selection = (t: TicketRow): Selection | undefined =>
    enLivraison.has(t.id)
      ? undefined
      : {
          coche: coches.has(t.id) || (prEtat(t) === 'MERGED' && t.project === projetCoche),
          raison: raisonDe(t),
          visible: projetCoche !== null,
          basculer: () =>
            setCoches((c) => {
              const n = new Set(c)
              if (n.has(t.id)) n.delete(t.id)
              else n.add(t.id)
              return n
            }),
        }
  const mettreEnProd = (): void => {
    if (!projetCoche) return
    const ids = [...cochesValides.map((t) => t.id), ...partentDoffice(projetCoche).map((t) => t.id)]
    setRefusLivraison('')
    void window.atelier.lancerLivraison(projetCoche, ids).then((r) => {
      if (!r.ok) return setRefusLivraison(r.raison)
      setCoches(new Set())
      if (r.id) setLivraisonOuverte(r.id)
      load()
    })
  }
  const nombreCoches = projetCoche ? cochesValides.length + partentDoffice(projetCoche).length : 0
  const nomDuProjet = (chemin: string): string =>
    projects.find((p) => p.path === chemin)?.name ?? chemin.split('/').pop() ?? ''
  const livraisonsVisibles = livs.enCours.filter((l) => filter === 'Tous' || visible.some((t) => t.project === l.project) || projects.find((p) => p.path === l.project)?.slug === filter)
  // Une ligne, une carte : les mêmes données, dans les deux vues.
  const donnees = (t: TicketRow): Ligne => {
    const p = projetDe(t)
    const nomProjet = p?.name ?? t.slug.split('/').pop() ?? ''
    return {
      t,
      ident: identifiant(nomProjet, t.number),
      projet: nomProjet,
      progression: gestion[t.id]?.progression ?? null,
      plusieursProjets: projects.length > 1,
      sousAgents: gestion[t.id]?.sousAgents ?? 0,
      travaille: works(t),
      attend: waiting.has(t.id),
      ouvrir: () => ouvrir(t),
      supprimer: () => setDoomed(t),
    }
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {/* L'en-tête d'une page d'outil : une ligne, un compteur, les actions.
          Pas de titre d'affiche ni de phrase d'accroche (Linear, Geist). */}
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-4">
        <h1 className="text-page font-medium">Tickets</h1>
        <span className="font-mono text-note text-muted-foreground">{visible.length}</span>

        {projects.length > 1 && (
          <ToggleGroup
            type="single"
            size="sm"
            value={filter}
            onValueChange={(v) => v && setFilter(v)}
            className="ml-3"
          >
            {['Tous', ...projects.map((p) => p.slug)].map((n) => (
              <ToggleGroupItem key={n} value={n} className="h-6 px-2 text-note">
                {n === 'Tous' ? n : n.split('/').pop()}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}

        <span className="flex-1" />

        <ToggleGroup
          type="single"
          size="sm"
          value={vue}
          onValueChange={(v) => v && choisirVue(v as Vue)}
          aria-label="Disposition"
          className="rounded-md border p-0.5"
        >
          <ToggleGroupItem value="liste" className="h-6 gap-1.5 px-2 text-note" title="Liste groupée par état">
            <Rows3 className="size-3.5" />
            Liste
          </ToggleGroupItem>
          <ToggleGroupItem value="tableau" className="h-6 gap-1.5 px-2 text-note" title="Tableau en colonnes">
            <Columns3 className="size-3.5" />
            Tableau
          </ToggleGroupItem>
        </ToggleGroup>
        {/* Pas de bouton « relire » : la liste se relit d'elle-même toutes
            les 1,5 s, et la barre du haut a déjà « Relire le disque ». */}
        <Button size="sm" className="h-7 gap-1.5 px-2.5" onClick={onCapture}>
          <Plus className="size-3.5" />
          Nouveau ticket
          <Raccourci touches="⌘N" className="ml-0.5" />
        </Button>
      </div>

      {visible.length === 0 ? (
        <EtatVide
          titre="Aucun ticket"
          texte="Un ticket vit ici de sa demande à sa pull request."
          action={
            <Button size="sm" variant="outline" className="h-7 gap-1.5" onClick={onCapture}>
              <Plus className="size-3.5" />
              Nouveau ticket
              <Raccourci touches="⌘N" />
            </Button>
          }
        />
      ) : vue === 'liste' ? (
        <div className="min-h-0 flex-1 overflow-auto">
          {/* Une liste groupée par état, dans l'ordre fixe des quatre états de
              gestion (décision 010, catégories ordonnées de Linear). */}
          {COLONNES.map((c) => {
            const dedans = visible.filter((t) => !aLivrer(t) && etatDe(t) === c.id)
            return (
              <section key={c.id}>
                <div className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b bg-muted px-4">
                  <Etat etat={c.id} grand encre />
                  <span className="font-mono text-note text-muted-foreground">{dedans.length}</span>
                </div>
                {dedans.map((t) => (
                  <LigneTicket key={t.id} l={donnees(t)} etat={c.id} />
                ))}
              </section>
            )
          })}
          {/* À livrer : après les quatre états, dans le même ordre fixe. */}
          {livrables.length > 0 && (
            <section>
              <div className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b bg-muted px-4">
                <GitPullRequest className="size-3.5 shrink-0 text-trait" aria-hidden />
                <span className="text-ui font-medium">À livrer</span>
                <span className="font-mono text-note text-muted-foreground">{livrables.length}</span>
              </div>
              {/* Une livraison en cours : une ligne qui ouvre sa vue, puis ce qui part. */}
              {livraisonsVisibles.map((l) => (
                <div key={l.id}>
                  <button
                    type="button"
                    onClick={() => setLivraisonOuverte(l.id)}
                    className="flex h-8 w-full items-center gap-2.5 border-b border-border/60 px-4 text-left outline-none hover:bg-accent focus-visible:bg-accent"
                  >
                    <Etat etat={l.attend ? 't_attend' : 'actif'} libelle={l.attend ? "Livraison · t'attend" : 'Livraison en cours'} />
                    {projects.length > 1 && <span className="text-note text-muted-foreground">{nomDuProjet(l.project)}</span>}
                    <span className="text-note text-muted-foreground">{l.nom}</span>
                    <span className="flex-1" />
                    <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
                  </button>
                  {livrables
                    .filter((t) => l.tickets.includes(t.id))
                    .map((t) => (
                      <LigneTicket key={t.id} l={donnees(t)} etat={etatDePR(prEtat(t)).etat} />
                    ))}
                </div>
              ))}
              {livraisonsVisibles.length > 0 && livrables.some((t) => !enLivraison.has(t.id)) && (
                <div className="flex h-8 items-center gap-2 border-b border-border/60 px-4 text-note font-medium">
                  Pas dans cette livraison
                </div>
              )}
              {livrables
                .filter((t) => !enLivraison.has(t.id))
                .map((t) => (
                  <LigneTicket key={t.id} l={donnees(t)} etat={etatDePR(prEtat(t)).etat} selection={selection(t)} />
                ))}
            </section>
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto p-3">
          {/* Cinq colonnes qui se partagent la largeur : aucune ne sort de
              l'écran, la dernière pas plus que les autres. */}
          <div className="grid min-h-full min-w-[1100px] grid-cols-5 gap-2">
            {COLONNES.map((c) => {
              const dedans = visible.filter((t) => !aLivrer(t) && etatDe(t) === c.id)
              return (
                <section key={c.id} className="flex min-w-0 flex-col rounded-md bg-surface-panneau">
                  <div className="flex h-8 shrink-0 items-center gap-2 px-2.5">
                    <Etat etat={c.id} grand encre />
                    <span className="font-mono text-note text-muted-foreground">{dedans.length}</span>
                  </div>
                  <div className="flex flex-col gap-1.5 px-1.5 pb-1.5">
                    {dedans.map((t) => (
                      <CarteTicket key={t.id} l={donnees(t)} />
                    ))}
                  </div>
                </section>
              )
            })}
            <section className="flex min-w-0 flex-col rounded-md bg-surface-panneau">
              <div className="flex h-8 shrink-0 items-center gap-2 px-2.5">
                <GitPullRequest className="size-3.5 shrink-0 text-trait" aria-hidden />
                <span className="text-ui font-medium">À livrer</span>
                <span className="font-mono text-note text-muted-foreground">{livrables.length}</span>
              </div>
              <div className="flex flex-col gap-1.5 px-1.5 pb-1.5">
                {livraisonsVisibles.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLivraisonOuverte(l.id)}
                    className="flex flex-col rounded-md border bg-card text-left outline-none hover:border-input focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <span className="flex h-8 items-center gap-2 px-2.5">
                      <Etat etat={l.attend ? 't_attend' : 'actif'} libelle={l.attend ? "T'attend" : 'Livraison en cours'} />
                      <span className="flex-1" />
                      <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
                    </span>
                    {livrables
                      .filter((t) => l.tickets.includes(t.id))
                      .map((t) => (
                        <span key={t.id} className="flex h-8 items-center gap-2 border-t border-border/60 px-2.5 text-ui">
                          <IconeProjet projet={t.project} nom={nomDuProjet(t.project)} taille={14} />
                          <Ident>{donnees(t).ident}</Ident>
                          <span className="min-w-0 flex-1 truncate">{t.title.trim() || 'Sans titre'}</span>
                        </span>
                      ))}
                  </button>
                ))}
                {livraisonsVisibles.length > 0 && livrables.some((t) => !enLivraison.has(t.id)) && (
                  <span className="px-1 pt-1.5 text-note text-muted-foreground">Pas dans cette livraison</span>
                )}
                {livrables
                  .filter((t) => !enLivraison.has(t.id))
                  .map((t) => (
                    <CarteTicket key={t.id} l={donnees(t)} selection={selection(t)} />
                  ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* La barre d'action prend la surface du dock : élevée, bordure, ombre douce, rayon de 8 px. */}
      {projetCoche && nombreCoches > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex flex-col items-center gap-2">
          {refusLivraison && (
            <p className="pointer-events-auto flex items-center gap-2 rounded-lg border bg-surface-elevee px-3 py-1.5 text-ui text-etat-danger-texte shadow-haute">
              <IconeEtat etat="erreur" />
              {refusLivraison}
            </p>
          )}
          <div className="pointer-events-auto flex h-10 items-center gap-3 rounded-lg border bg-surface-elevee pr-1.5 pl-3 shadow-haute">
            <span className="text-ui">
              <span className="font-mono">{nombreCoches}</span> à livrer
              {projects.length > 1 ? ` · ${nomDuProjet(projetCoche)}` : ''}
            </span>
            <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => setCoches(new Set())}>
              Tout décocher
            </Button>
            <Button size="sm" className="h-7 text-ui" onClick={mettreEnProd}>
              Mettre en prod
            </Button>
          </div>
        </div>
      )}

      {livraisonOuverte !== null && (
        <Livraison
          id={livraisonOuverte}
          projects={projects}
          tickets={tickets}
          fermer={() => setLivraisonOuverte(null)}
        />
      )}

      <AlertDialog
        open={doomed !== null}
        onOpenChange={(o) => {
          // Pas pendant le travail : une boîte qui se ferme au milieu laisse
          // croire que c'est fini.
          if (!o && !efface) setDoomed(null)
        }}
      >
        <AlertDialogContent onKeyDown={surValider(() => void supprimer(), !efface)}>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce ticket ?</AlertDialogTitle>
            <AlertDialogDescription>
              {doomed?.title?.trim() || 'Sans titre'} — avec son brouillon et ses sessions.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {/* Ce qui VIT EN DEHORS de l'atelier se coche. Un dossier de travail
              et une branche ne nous appartiennent pas vraiment : les emporter
              sans le dire, c'est décider à la place de quelqu'un. */}
          <div className="flex flex-col gap-1">
            <Aussi
              coche={emporte.worktree}
              bascule={(v) => setEmporte((e) => ({ ...e, worktree: v }))}
              nom="Le dossier de travail"
              detail={doomed?.worktree?.replace(/^\/Users\/[^/]+/, '~') ?? ''}
              alerte={
                sale.combien > 0
                  ? `${sale.combien} fichier${sale.combien > 1 ? 's' : ''} modifié${
                      sale.combien > 1 ? 's' : ''
                    } et jamais commité${sale.combien > 1 ? 's' : ''} — ce travail n'existe nulle part ailleurs`
                  : ''
              }
              note={sale.fichiers.join(' · ')}
            />
            {sale.branche !== '' && (
              <Aussi
                coche={emporte.branche}
                bascule={(v) => setEmporte((e) => ({ ...e, branche: v }))}
                nom="La branche"
                detail={sale.branche}
                alerte={
                  sale.seule
                    ? "elle est la seule à porter ses commits — les perdre serait définitif"
                    : ''
                }
                note={
                  sale.seule
                    ? ''
                    : `déjà contenue dans ${sale.ailleurs.join(', ') || 'une autre branche'}`
                }
              />
            )}
          </div>

          {echec !== '' && (
            <p className="flex items-start gap-2 text-ui text-etat-danger-texte">
              <IconeEtat etat="erreur" className="mt-[3px]" />
              {echec}
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={efface} className="h-7 text-ui">
              Annuler
              <Raccourci touches="Esc" className="text-muted-foreground" />
            </AlertDialogCancel>
            {/* Rouge sobre : supprimer détruit, c'est la seule action rouge. */}
            <AlertDialogAction
              disabled={efface}
              variant="destructive"
              className="h-7 text-ui"
              onClick={(e) => {
                // La boîte reste OUVERTE le temps du travail : `preventDefault`
                // empêche la fermeture que le composant ferait de lui-même.
                e.preventDefault()
                void supprimer()
              }}
            >
              {efface ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin" />
                  Suppression du dossier…
                </span>
              ) : (
                <>
                  {(emporte.worktree && sale.combien > 0) || (emporte.branche && sale.seule)
                    ? 'Supprimer quand même'
                    : 'Supprimer'}
                  <Raccourci touches="⌘↵" />
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

type Vue = 'liste' | 'tableau'

/** L'état de la PR d'un ticket livré, tel que le dernier relevé l'a rangé. */
const prEtat = (t: TicketRow): 'OPEN' | 'MERGED' | 'CLOSED' | '' =>
  t.pr_state === 'OPEN' || t.pr_state === 'MERGED' || t.pr_state === 'CLOSED' ? t.pr_state : ''

/**
 * La CI d'une PR à livrer, en rappel gris ; seul l'échec est rouge, parce
 * qu'il empêche de la livrer. Une PR fusionnée à la main est déjà dans main.
 */
function CiDePR({ t }: { t: TicketRow }): React.JSX.Element | null {
  if (prEtat(t) === 'MERGED') return <Etat etat="fini" libelle="Dans main" neutre />
  if (t.pr_ci === 'rouge') return <Etat etat="erreur" libelle="CI" />
  if (t.pr_ci === 'en_cours') return <Etat etat="actif" libelle="CI" neutre />
  if (t.pr_ci === 'verte') return <Etat etat="fini" libelle="CI" neutre />
  return null
}

/** Ce qu'une ligne ou une carte montre d'un ticket : les mêmes faits, deux formes. */
type Ligne = {
  t: TicketRow
  /** « BAS-12 », vide pour un ticket que la base n'a pas encore numéroté */
  ident: string
  projet: string
  /** où en est le workflow, nulle sans workflow */
  progression: LaProgression | null
  /** la colonne projet ne dit quelque chose que s'il y en a plusieurs */
  plusieursProjets: boolean
  sousAgents: number
  travaille: boolean
  /** l'agent a posé une question et n'avance plus tant qu'on ne répond pas */
  attend: boolean
  ouvrir: () => void
  supprimer: () => void
}

/**
 * Ce que fait la session, quand la colonne ne le dit pas déjà : un ticket
 * « en cours » qui ne travaille pas en ce moment, ou un sous-agent au travail.
 * L'état de gestion est porté par le groupe ; ceci porte celui de la session.
 */
function Activite({ l }: { l: Ligne }): React.JSX.Element | null {
  if (l.attend) return <Etat etat="t_attend" libelle="Question" neutre />
  if (l.travaille)
    return (
      <Etat
        etat="actif"
        neutre
        libelle={l.sousAgents > 0 ? `${l.sousAgents} agent${l.sousAgents > 1 ? 's' : ''}` : 'Actif'}
      />
    )
  return null
}

function MenuTicket({ l }: { l: Ligne }): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-6 text-muted-foreground opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100"
          aria-label="Actions"
          onClick={(e) => e.stopPropagation()}
        >
          <Ellipsis className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onSelect={l.ouvrir}>Ouvrir</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={l.supprimer}>
          <Trash2 />
          Supprimer…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Une ligne de 32 px, façon Linear : identifiant, type, titre, puis les
 * métadonnées alignées à droite — progression, branche, projet, temps.
 */
/**
 * La case d'un ticket à livrer, façon Linear : elle remplace l'icône au
 * survol, et partout dès qu'un ticket est coché. Une case grisée dit pourquoi.
 */
type Selection = { coche: boolean; raison: string; visible: boolean; basculer: () => void }

function CaseALivrer({ s, icone }: { s: Selection; icone: React.ReactNode }): React.JSX.Element {
  const montrer = s.coche || s.visible
  return (
    <span className="relative flex size-3.5 items-center justify-center" onClick={(e) => e.stopPropagation()} title={s.raison}>
      <span className={montrer ? 'hidden' : 'flex group-hover:hidden'}>{icone}</span>
      <Checkbox
        checked={s.coche}
        disabled={s.raison !== ''}
        onCheckedChange={s.basculer}
        className={`size-3.5 ${montrer ? '' : 'hidden group-hover:flex'}`}
        aria-label="Livrer ce ticket"
      />
    </span>
  )
}

function LigneTicket({ l, etat, selection }: { l: Ligne; etat: NomEtat; selection?: Selection }): React.JSX.Element {
  const { t } = l
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={l.ouvrir}
      onKeyDown={(e) => e.key === 'Enter' && l.ouvrir()}
      className="group flex h-8 items-center gap-3 border-b border-border/60 px-4 text-ui outline-none hover:bg-accent focus-visible:bg-accent"
    >
      {selection ? (
        <CaseALivrer s={selection} icone={<IconeEtat etat={etat} neutre />} />
      ) : t.pr != null ? (
        <span title={etatDePR(prEtat(t)).mot} role="img" aria-label={etatDePR(prEtat(t)).mot}>
          <IconeEtat etat={etat} neutre />
        </span>
      ) : (
        <IconeEtat etat={etat} />
      )}
      <Ident className="w-14">{l.ident}</Ident>
      <span className="flex w-[72px] shrink-0">
        <TypeTicket type={t.type} />
      </span>
      <span className="min-w-0 flex-1 truncate">
        {t.title.trim() || <span className="text-muted-foreground">Sans titre</span>}
      </span>
      <Activite l={l} />
      {t.pr != null && <CiDePR t={t} />}
      {t.pr != null ? (
        <span className="w-[104px] shrink-0 font-mono text-note text-muted-foreground">#{t.pr}</span>
      ) : (
        <Progression p={l.progression} className="w-[104px]" />
      )}
      {t.branch && (
        <span className="hidden min-w-0 max-w-[200px] items-center gap-1 lg:inline-flex" title={t.branch}>
          <GitBranch className="size-3 shrink-0 text-trait" />
          <span className="truncate font-mono text-note text-muted-foreground">{t.branch}</span>
        </span>
      )}
      {l.plusieursProjets && (
        <span className="flex w-24 shrink-0 items-center justify-end gap-1.5 text-note text-muted-foreground">
          <IconeProjet projet={t.project} nom={l.projet} taille={14} />
          <span className="truncate">{l.projet}</span>
        </span>
      )}
      <TempsRelatif date={t.updated_at} className="w-16 text-right" />
      <MenuTicket l={l} />
    </div>
  )
}

/** La carte du tableau : trois lignes serrées, aucune phrase. */
function CarteTicket({ l, selection }: { l: Ligne; selection?: Selection }): React.JSX.Element {
  const { t } = l
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={l.ouvrir}
      onKeyDown={(e) => e.key === 'Enter' && l.ouvrir()}
      className="group flex flex-col gap-1.5 rounded-md border bg-card px-2.5 py-2 outline-none hover:border-input focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <div className="flex h-5 items-center gap-2">
        {selection && (
          <span onClick={(e) => e.stopPropagation()} title={selection.raison} className="flex">
            <Checkbox
              checked={selection.coche}
              disabled={selection.raison !== ''}
              onCheckedChange={selection.basculer}
              className="size-3.5"
              aria-label="Livrer ce ticket"
            />
          </span>
        )}
        <IconeProjet projet={t.project} nom={l.projet} taille={14} />
        <Ident>{l.ident}</Ident>
        <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">
          {l.plusieursProjets ? l.projet : ''}
        </span>
        <TempsRelatif date={t.updated_at} />
        <span className="-mr-1">
          <MenuTicket l={l} />
        </span>
      </div>
      <span className="line-clamp-2 text-ui leading-[18px]">
        {t.title.trim() || <span className="text-muted-foreground">Sans titre</span>}
      </span>
      <div className="flex min-w-0 items-center gap-2.5">
        <TypeTicket type={t.type} />
        {t.pr != null ? (
          <span className="font-mono text-note text-muted-foreground">#{t.pr}</span>
        ) : (
          <Progression p={l.progression} />
        )}
        <span className="flex-1" />
        <Activite l={l} />
        {t.pr != null && <CiDePR t={t} />}
      </div>
    </div>
  )
}

/** Un état vide sobre : un mot, une ligne, une action. */
function EtatVide({
  titre,
  texte,
  action,
}: {
  titre: string
  texte: string
  action?: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1 p-8 text-center">
      <p className="text-ui font-medium">{titre}</p>
      <p className="text-note text-muted-foreground">{texte}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

/**
 * Une chose qu'on peut emporter avec le ticket, et ce qu'elle coûte.
 *
 * L'alerte n'est pas un ton, c'est un FAIT : ce qui va disparaître et qui
 * n'existe nulle part ailleurs. Sans elle, cocher n'est pas un choix.
 */
function Aussi({
  coche,
  bascule,
  nom,
  detail,
  alerte,
  note,
}: {
  coche: boolean
  bascule: (v: boolean) => void
  nom: string
  detail: string
  alerte?: string
  note?: string
}): React.JSX.Element {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 transition-colors hover:bg-accent/40">
      <Checkbox checked={coche} onCheckedChange={(v) => bascule(v === true)} className="mt-0.5" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-ui">{nom}</span>
        <span className="truncate font-mono text-note text-muted-foreground">{detail}</span>
        {alerte ? (
          <span className="text-note text-etat-danger-texte">{alerte}</span>
        ) : note ? (
          <span className="truncate text-note text-muted-foreground">{note}</span>
        ) : null}
      </span>
    </label>
  )
}
