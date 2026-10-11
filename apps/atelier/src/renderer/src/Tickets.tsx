import { useEffect, useMemo, useState } from 'react'
import { Columns3, Ellipsis, GitBranch, GitPullRequest, Loader2, Plus, Rows3, Trash2 } from 'lucide-react'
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
import PrototypeVueLivraison from './PrototypeVueLivraison'
import { IconeProjet } from '@/components/langage/projet'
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
  // PROTOTYPE (à jeter) : la vue d'une livraison, en dev seulement.
  const [maquette, setMaquette] = useState(false)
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
  const aLivrer = (t: TicketRow): boolean => t.pr != null && prEtat(t) !== 'CLOSED'
  const livrables = visible.filter(aLivrer)
  // Une ligne, une carte : les mêmes données, dans les deux vues.
  const donnees = (t: TicketRow): Ligne => {
    const p = projetDe(t)
    const nomProjet = p?.name ?? t.slug.split('/').pop() ?? ''
    return {
      t,
      ident: identifiant(nomProjet, t.numero),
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
              {livrables.map((t) => (
                <LigneTicket key={t.id} l={donnees(t)} etat={etatDePR(prEtat(t)).etat} />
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
                {livrables.map((t) => (
                  <CarteTicket key={t.id} l={donnees(t)} />
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {(import.meta as { env?: { DEV?: boolean } }).env?.DEV && (
        <>
          {maquette && (
            <PrototypeVueLivraison
              projet={projects.find((p) => p.name.toLowerCase() === 'basta')?.path ?? ''}
              fermer={() => setMaquette(false)}
            />
          )}
          {!maquette && (
            <button
              onClick={() => setMaquette(true)}
              className="fixed bottom-4 left-16 z-50 rounded-full bg-black px-3 py-1 font-mono text-xs text-white shadow-2xl"
            >
              Maquette · vue de livraison
            </button>
          )}
        </>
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
  t.pr_etat === 'OPEN' || t.pr_etat === 'MERGED' || t.pr_etat === 'CLOSED' ? t.pr_etat : ''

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
function LigneTicket({ l, etat }: { l: Ligne; etat: NomEtat }): React.JSX.Element {
  const { t } = l
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={l.ouvrir}
      onKeyDown={(e) => e.key === 'Enter' && l.ouvrir()}
      className="group flex h-8 items-center gap-3 border-b border-border/60 px-4 text-ui outline-none hover:bg-accent focus-visible:bg-accent"
    >
      {t.pr != null ? (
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
function CarteTicket({ l }: { l: Ligne }): React.JSX.Element {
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
