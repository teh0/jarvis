import { useEffect, useMemo, useState } from 'react'
import { ChevronRight, Columns3, Ellipsis, GitBranch, GitPullRequest, Loader2, Plus, Rows3, Trash2 } from 'lucide-react'
import type { Project } from '../../shared/types'
import type { TicketType } from '../../shared/templates'
import {
  CLEANUP,
  termKey,
  type TicketRow,
  type TicketPhase,
} from '../../shared/entities'
import { BOARD_COLUMNS, type BoardState, type BoardStatus } from '../../shared/gestion'
import { shortId } from '../../shared/format'
import { TicketTypeLabel } from '@/components/langage/type'
import { StateLabel, StateIcon, prStateOf, type StateName } from '@/components/langage/etat'
import { submitOnCmdEnter } from '@/components/langage/dialogue'
import { Ident, Shortcut, RelativeTime } from '@/components/langage/divers'
import { StageProgress } from '@/components/langage/progression'
import { ProjectIcon } from '@/components/langage/projet'
import { whyNotCheckable, type ReleaseRow } from '../../shared/livraison'
import Release from './Livraison'
import type { Progress as LaProgression } from '../../shared/progression'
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
  const [boardStates, setBoardStates] = useState<Record<string, BoardStatus>>({})
  // « Travaille » et « est lancée » sont deux choses : une session peut vivre et
  // attendre au prompt. Le rouet ne tourne que pour la première — sinon il tourne
  // pour un agent qui ne fait rien, et on croit un travail en cours.
  const busy = useMemo(() => new Set(running.filter((e) => e.busy).map((e) => e.id)), [running])
  // Une démo qui attend son tour ne travaille pas : la progression dit « en file ».
  const works = (t: TicketRow): boolean =>
    busy.has(termKey(t.id, CLEANUP)) ||
    (boardStates[t.id]?.state === 'en_cours' &&
      boardStates[t.id]?.demo?.state !== 'en_file' &&
      boardStates[t.id]?.demo?.state !== 'a_venir')
  const [filter, setFilter] = useState('Tous')
  // Les livraisons en cours, et les tickets déjà livrés (ils sortent d'« À livrer »).
  const [releases, setReleases] = useState<{
    running: (ReleaseRow & { name: string; tickets: string[]; waitingOnYou: boolean })[]
    shipped: string[]
  }>({ running: [], shipped: [] })
  // Les tickets cochés pour la prochaine livraison, et la livraison ouverte.
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [openRelease, setOpenRelease] = useState<number | null>(null)
  const [releaseRefusal, setReleaseRefusal] = useState('')
  // Liste ou tableau : un choix de lecture, retenu d'une fois sur l'autre.
  const [layout, setLayout] = useState<Layout>(() => {
    try {
      return localStorage.getItem('atelier.vue') === 'tableau' ? 'tableau' : 'liste'
    } catch {
      return 'liste'
    }
  })
  const chooseLayout = (v: Layout): void => {
    setLayout(v)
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
  const [dirty, setDirty] = useState<{
    count: number
    files: string[]
    branch: string
    unique: boolean
    elsewhere: string[]
  }>({ count: 0, files: [], branch: '', unique: false, elsewhere: [] })
  // Ce qu'on emporte avec le ticket. Coché par défaut selon le RISQUE, pas selon
  // une préférence : le dossier de travail ne sert plus à personne, la branche
  // oui dès qu'elle porte quelque chose que personne d'autre ne porte.
  const [takeAlong, setTakeAlong] = useState({ worktree: true, branch: false })
  // Supprimer un dossier de travail prend plusieurs secondes — il pèse des
  // gigaoctets. La boîte se fermait avant, et le ticket disparaissait du tableau
  // dix secondes plus tard : on ne savait pas si le clic avait pris.
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  useEffect(() => {
    if (!doomed) return
    setDirty({ count: 0, files: [], branch: '', unique: false, elsewhere: [] })
    setTakeAlong({ worktree: true, branch: false })
    setDeleting(false)
    setDeleteError('')
    void window.atelier.ticketDirtyState(doomed.id).then((r) => {
      setDirty(r)
      setTakeAlong({ worktree: true, branch: r.branch !== '' && !r.unique })
    })
  }, [doomed])

  const confirmDelete = async (): Promise<void> => {
    if (!doomed || deleting) return
    setDeleting(true)
    setDeleteError('')
    const r = await window.atelier.deleteTicket(doomed.id, dirty.count > 0, takeAlong.worktree, takeAlong.branch)
    setDeleting(false)
    if (!r.ok) {
      setDeleteError(r.reason || "La suppression n'a pas abouti.")
      return
    }
    setDoomed(null)
    load()
  }

  const load = (): void => {
    // Un atelier lancé avant les livraisons n'a pas l'appel : rien ne livre.
    void (window.atelier.releaseStatus?.() ?? Promise.resolve({ running: [], shipped: [] })).then(setReleases)
    void window.atelier.localTickets().then(setTickets)
    void window.atelier.terminalStates().then(setRunning)
    void window.atelier.board().then(setBoardStates)
    void window.atelier.waitingTickets().then((l) => setWaiting(new Set(l)))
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
      <EmptyState
        title="Aucun projet"
        text="Un ticket appartient à un dépôt. Déclare-en un dans les réglages."
        action={
          <Button size="sm" onClick={onSettings}>
            Ouvrir les réglages
          </Button>
        }
      />
    )

  if (!tickets) return <p className="m-4 text-ui text-muted-foreground">Lecture…</p>

  const openTicket = (t: TicketRow): void =>
    onResume({
      id: t.id,
      type: t.type,
      project: t.project,
      session: t.session || undefined,
      phase: t.phase,
    })
  const projectOf = (t: TicketRow): Project | undefined => projects.find((p) => p.path === t.project)
  const boardStateOf = (t: TicketRow): BoardState => boardStates[t.id]?.state ?? 'a_faire'
  // Une fois sa PR ouverte, le ticket passe dans « À livrer » : il attend une
  // livraison, ouverte ou déjà fusionnée à la main. Une PR fermée sans fusion
  // le rend à sa colonne (décisions de .scratch/livraison).
  const isToShip = (t: TicketRow): boolean =>
    t.pr != null && prState(t) !== 'CLOSED' && !releases.shipped.includes(t.id)
  const toShip = visible.filter(isToShip)

  // ── Cocher, puis « Mettre en prod » ──
  const inRelease = new Set(releases.running.flatMap((l) => l.tickets))
  const releasingProjects = releases.running.map((l) => l.project)
  const validChecked = toShip.filter((t) => checked.has(t.id))
  const checkedProject = validChecked[0]?.project ?? null
  const uncheckableReasonOf = (t: TicketRow): string =>
    whyNotCheckable(
      { project: t.project, pr_state: prState(t), pr_ci: t.pr_ci },
      { checkedProject: checkedProject, releasingProjects: releasingProjects },
    )
  // Une PR fusionnée à la main est déjà dans main : elle part d'office.
  const mergedByHand = (project: string): TicketRow[] =>
    toShip.filter((t) => t.project === project && prState(t) === 'MERGED' && !inRelease.has(t.id))
  const selection = (t: TicketRow): Selection | undefined =>
    inRelease.has(t.id)
      ? undefined
      : {
          checked: checked.has(t.id) || (prState(t) === 'MERGED' && t.project === checkedProject),
          reason: uncheckableReasonOf(t),
          visible: checkedProject !== null,
          toggle: () =>
            setChecked((c) => {
              const n = new Set(c)
              if (n.has(t.id)) n.delete(t.id)
              else n.add(t.id)
              return n
            }),
        }
  const shipToProd = (): void => {
    if (!checkedProject) return
    const ids = [...validChecked.map((t) => t.id), ...mergedByHand(checkedProject).map((t) => t.id)]
    setReleaseRefusal('')
    void window.atelier.startRelease(checkedProject, ids).then((r) => {
      if (!r.ok) return setReleaseRefusal(r.reason)
      setChecked(new Set())
      if (r.id) setOpenRelease(r.id)
      load()
    })
  }
  const checkedCount = checkedProject ? validChecked.length + mergedByHand(checkedProject).length : 0
  const projectNameOf = (path: string): string =>
    projects.find((p) => p.path === path)?.name ?? path.split('/').pop() ?? ''
  const visibleReleases = releases.running.filter((l) => filter === 'Tous' || visible.some((t) => t.project === l.project) || projects.find((p) => p.path === l.project)?.slug === filter)
  // Une ligne, une carte : les mêmes données, dans les deux vues.
  const lineOf = (t: TicketRow): TicketLine => {
    const p = projectOf(t)
    const projectName = p?.name ?? t.slug.split('/').pop() ?? ''
    return {
      t,
      ident: shortId(projectName, t.number),
      project: projectName,
      progress: boardStates[t.id]?.progress ?? null,
      multipleProjects: projects.length > 1,
      subagents: boardStates[t.id]?.subagents ?? 0,
      working: works(t),
      waitingOnYou: waiting.has(t.id),
      open: () => openTicket(t),
      remove: () => setDoomed(t),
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
          value={layout}
          onValueChange={(v) => v && chooseLayout(v as Layout)}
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
          <Shortcut keys="⌘N" className="ml-0.5" />
        </Button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="Aucun ticket"
          text="Un ticket vit ici de sa demande à sa pull request."
          action={
            <Button size="sm" variant="outline" className="h-7 gap-1.5" onClick={onCapture}>
              <Plus className="size-3.5" />
              Nouveau ticket
              <Shortcut keys="⌘N" />
            </Button>
          }
        />
      ) : layout === 'liste' ? (
        <div className="min-h-0 flex-1 overflow-auto">
          {/* Une liste groupée par état, dans l'ordre fixe des quatre états de
              gestion (décision 010, catégories ordonnées de Linear). */}
          {BOARD_COLUMNS.map((c) => {
            const inColumn = visible.filter((t) => !isToShip(t) && boardStateOf(t) === c.id)
            return (
              <section key={c.id}>
                <div className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b bg-muted px-4">
                  <StateLabel state={c.id} large ink />
                  <span className="font-mono text-note text-muted-foreground">{inColumn.length}</span>
                </div>
                {inColumn.map((t) => (
                  <TicketListRow key={t.id} l={lineOf(t)} state={c.id} />
                ))}
              </section>
            )
          })}
          {/* À livrer : après les quatre états, dans le même ordre fixe. */}
          {toShip.length > 0 && (
            <section>
              <div className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b bg-muted px-4">
                <GitPullRequest className="size-3.5 shrink-0 text-trait" aria-hidden />
                <span className="text-ui font-medium">À livrer</span>
                <span className="font-mono text-note text-muted-foreground">{toShip.length}</span>
              </div>
              {/* Une livraison en cours : une ligne qui ouvre sa vue, puis ce qui part. */}
              {visibleReleases.map((l) => (
                <div key={l.id}>
                  <button
                    type="button"
                    onClick={() => setOpenRelease(l.id)}
                    className="flex h-8 w-full items-center gap-2.5 border-b border-border/60 px-4 text-left outline-none hover:bg-accent focus-visible:bg-accent"
                  >
                    <StateLabel state={l.waitingOnYou ? 't_attend' : 'actif'} label={l.waitingOnYou ? "Livraison · t'attend" : 'Livraison en cours'} />
                    {projects.length > 1 && <span className="text-note text-muted-foreground">{projectNameOf(l.project)}</span>}
                    <span className="text-note text-muted-foreground">{l.name}</span>
                    <span className="flex-1" />
                    <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
                  </button>
                  {toShip
                    .filter((t) => l.tickets.includes(t.id))
                    .map((t) => (
                      <TicketListRow key={t.id} l={lineOf(t)} state={prStateOf(prState(t)).state} />
                    ))}
                </div>
              ))}
              {visibleReleases.length > 0 && toShip.some((t) => !inRelease.has(t.id)) && (
                <div className="flex h-8 items-center gap-2 border-b border-border/60 px-4 text-note font-medium">
                  Pas dans cette livraison
                </div>
              )}
              {toShip
                .filter((t) => !inRelease.has(t.id))
                .map((t) => (
                  <TicketListRow key={t.id} l={lineOf(t)} state={prStateOf(prState(t)).state} selection={selection(t)} />
                ))}
            </section>
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto p-3">
          {/* Cinq colonnes qui se partagent la largeur : aucune ne sort de
              l'écran, la dernière pas plus que les autres. */}
          <div className="grid min-h-full min-w-[1100px] grid-cols-5 gap-2">
            {BOARD_COLUMNS.map((c) => {
              const inColumn = visible.filter((t) => !isToShip(t) && boardStateOf(t) === c.id)
              return (
                <section key={c.id} className="flex min-w-0 flex-col rounded-md bg-surface-panneau">
                  <div className="flex h-8 shrink-0 items-center gap-2 px-2.5">
                    <StateLabel state={c.id} large ink />
                    <span className="font-mono text-note text-muted-foreground">{inColumn.length}</span>
                  </div>
                  <div className="flex flex-col gap-1.5 px-1.5 pb-1.5">
                    {inColumn.map((t) => (
                      <TicketCard key={t.id} l={lineOf(t)} />
                    ))}
                  </div>
                </section>
              )
            })}
            <section className="flex min-w-0 flex-col rounded-md bg-surface-panneau">
              <div className="flex h-8 shrink-0 items-center gap-2 px-2.5">
                <GitPullRequest className="size-3.5 shrink-0 text-trait" aria-hidden />
                <span className="text-ui font-medium">À livrer</span>
                <span className="font-mono text-note text-muted-foreground">{toShip.length}</span>
              </div>
              <div className="flex flex-col gap-1.5 px-1.5 pb-1.5">
                {visibleReleases.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setOpenRelease(l.id)}
                    className="flex flex-col rounded-md border bg-card text-left outline-none hover:border-input focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <span className="flex h-8 items-center gap-2 px-2.5">
                      <StateLabel state={l.waitingOnYou ? 't_attend' : 'actif'} label={l.waitingOnYou ? "T'attend" : 'Livraison en cours'} />
                      <span className="flex-1" />
                      <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
                    </span>
                    {toShip
                      .filter((t) => l.tickets.includes(t.id))
                      .map((t) => (
                        <span key={t.id} className="flex h-8 items-center gap-2 border-t border-border/60 px-2.5 text-ui">
                          <ProjectIcon project={t.project} name={projectNameOf(t.project)} size={14} />
                          <Ident>{lineOf(t).ident}</Ident>
                          <span className="min-w-0 flex-1 truncate">{t.title.trim() || 'Sans titre'}</span>
                        </span>
                      ))}
                  </button>
                ))}
                {visibleReleases.length > 0 && toShip.some((t) => !inRelease.has(t.id)) && (
                  <span className="px-1 pt-1.5 text-note text-muted-foreground">Pas dans cette livraison</span>
                )}
                {toShip
                  .filter((t) => !inRelease.has(t.id))
                  .map((t) => (
                    <TicketCard key={t.id} l={lineOf(t)} selection={selection(t)} />
                  ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* La barre d'action prend la surface du dock : élevée, bordure, ombre douce, rayon de 8 px. */}
      {checkedProject && checkedCount > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex flex-col items-center gap-2">
          {releaseRefusal && (
            <p className="pointer-events-auto flex items-center gap-2 rounded-lg border bg-surface-elevee px-3 py-1.5 text-ui text-etat-danger-texte shadow-haute">
              <StateIcon state="erreur" />
              {releaseRefusal}
            </p>
          )}
          <div className="pointer-events-auto flex h-10 items-center gap-3 rounded-lg border bg-surface-elevee pr-1.5 pl-3 shadow-haute">
            <span className="text-ui">
              <span className="font-mono">{checkedCount}</span> à livrer
              {projects.length > 1 ? ` · ${projectNameOf(checkedProject)}` : ''}
            </span>
            <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => setChecked(new Set())}>
              Tout décocher
            </Button>
            <Button size="sm" className="h-7 text-ui" onClick={shipToProd}>
              Mettre en prod
            </Button>
          </div>
        </div>
      )}

      {openRelease !== null && (
        <Release
          id={openRelease}
          projects={projects}
          tickets={tickets}
          onClose={() => setOpenRelease(null)}
        />
      )}

      <AlertDialog
        open={doomed !== null}
        onOpenChange={(o) => {
          // Pas pendant le travail : une boîte qui se ferme au milieu laisse
          // croire que c'est fini.
          if (!o && !deleting) setDoomed(null)
        }}
      >
        <AlertDialogContent onKeyDown={submitOnCmdEnter(() => void confirmDelete(), !deleting)}>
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
            <AlsoDelete
              checked={takeAlong.worktree}
              onToggle={(v) => setTakeAlong((e) => ({ ...e, worktree: v }))}
              name="Le dossier de travail"
              detail={doomed?.worktree?.replace(/^\/Users\/[^/]+/, '~') ?? ''}
              warning={
                dirty.count > 0
                  ? `${dirty.count} fichier${dirty.count > 1 ? 's' : ''} modifié${
                      dirty.count > 1 ? 's' : ''
                    } et jamais commité${dirty.count > 1 ? 's' : ''} — ce travail n'existe nulle part ailleurs`
                  : ''
              }
              note={dirty.files.join(' · ')}
            />
            {dirty.branch !== '' && (
              <AlsoDelete
                checked={takeAlong.branch}
                onToggle={(v) => setTakeAlong((e) => ({ ...e, branch: v }))}
                name="La branche"
                detail={dirty.branch}
                warning={
                  dirty.unique
                    ? "elle est la seule à porter ses commits — les perdre serait définitif"
                    : ''
                }
                note={
                  dirty.unique
                    ? ''
                    : `déjà contenue dans ${dirty.elsewhere.join(', ') || 'une autre branche'}`
                }
              />
            )}
          </div>

          {deleteError !== '' && (
            <p className="flex items-start gap-2 text-ui text-etat-danger-texte">
              <StateIcon state="erreur" className="mt-[3px]" />
              {deleteError}
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting} className="h-7 text-ui">
              Annuler
              <Shortcut keys="Esc" className="text-muted-foreground" />
            </AlertDialogCancel>
            {/* Rouge sobre : supprimer détruit, c'est la seule action rouge. */}
            <AlertDialogAction
              disabled={deleting}
              variant="destructive"
              className="h-7 text-ui"
              onClick={(e) => {
                // La boîte reste OUVERTE le temps du travail : `preventDefault`
                // empêche la fermeture que le composant ferait de lui-même.
                e.preventDefault()
                void confirmDelete()
              }}
            >
              {deleting ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin" />
                  Suppression du dossier…
                </span>
              ) : (
                <>
                  {(takeAlong.worktree && dirty.count > 0) || (takeAlong.branch && dirty.unique)
                    ? 'Supprimer quand même'
                    : 'Supprimer'}
                  <Shortcut keys="⌘↵" />
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

type Layout = 'liste' | 'tableau'

/** L'état de la PR d'un ticket livré, tel que le dernier relevé l'a rangé. */
const prState = (t: TicketRow): 'OPEN' | 'MERGED' | 'CLOSED' | '' =>
  t.pr_state === 'OPEN' || t.pr_state === 'MERGED' || t.pr_state === 'CLOSED' ? t.pr_state : ''

/**
 * La CI d'une PR à livrer, en rappel gris ; seul l'échec est rouge, parce
 * qu'il empêche de la livrer. Une PR fusionnée à la main est déjà dans main.
 */
function PrCi({ t }: { t: TicketRow }): React.JSX.Element | null {
  if (prState(t) === 'MERGED') return <StateLabel state="fini" label="Dans main" muted />
  if (t.pr_ci === 'red') return <StateLabel state="erreur" label="CI" />
  if (t.pr_ci === 'running') return <StateLabel state="actif" label="CI" muted />
  if (t.pr_ci === 'green') return <StateLabel state="fini" label="CI" muted />
  return null
}

/** Ce qu'une ligne ou une carte montre d'un ticket : les mêmes faits, deux formes. */
type TicketLine = {
  t: TicketRow
  /** « BAS-12 », vide pour un ticket que la base n'a pas encore numéroté */
  ident: string
  project: string
  /** où en est le workflow, nulle sans workflow */
  progress: LaProgression | null
  /** la colonne projet ne dit quelque chose que s'il y en a plusieurs */
  multipleProjects: boolean
  subagents: number
  working: boolean
  /** l'agent a posé une question et n'avance plus tant qu'on ne répond pas */
  waitingOnYou: boolean
  open: () => void
  remove: () => void
}

/**
 * Ce que fait la session, quand la colonne ne le dit pas déjà : un ticket
 * « en cours » qui ne travaille pas en ce moment, ou un sous-agent au travail.
 * L'état de gestion est porté par le groupe ; ceci porte celui de la session.
 */
function Activity({ l }: { l: TicketLine }): React.JSX.Element | null {
  if (l.waitingOnYou) return <StateLabel state="t_attend" label="Question" muted />
  if (l.working)
    return (
      <StateLabel
        state="actif"
        muted
        label={l.subagents > 0 ? `${l.subagents} agent${l.subagents > 1 ? 's' : ''}` : 'Actif'}
      />
    )
  return null
}

function TicketMenu({ l }: { l: TicketLine }): React.JSX.Element {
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
        <DropdownMenuItem onSelect={l.open}>Ouvrir</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={l.remove}>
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
type Selection = { checked: boolean; reason: string; visible: boolean; toggle: () => void }

function ShipCheckbox({ s, icon: icon }: { s: Selection; icon: React.ReactNode }): React.JSX.Element {
  const show = s.checked || s.visible
  return (
    <span className="relative flex size-3.5 items-center justify-center" onClick={(e) => e.stopPropagation()} title={s.reason}>
      <span className={show ? 'hidden' : 'flex group-hover:hidden'}>{icon}</span>
      <Checkbox
        checked={s.checked}
        disabled={s.reason !== ''}
        onCheckedChange={s.toggle}
        className={`size-3.5 ${show ? '' : 'hidden group-hover:flex'}`}
        aria-label="Livrer ce ticket"
      />
    </span>
  )
}

function TicketListRow({ l, state: state, selection }: { l: TicketLine; state: StateName; selection?: Selection }): React.JSX.Element {
  const { t } = l
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={l.open}
      onKeyDown={(e) => e.key === 'Enter' && l.open()}
      className="group flex h-8 items-center gap-3 border-b border-border/60 px-4 text-ui outline-none hover:bg-accent focus-visible:bg-accent"
    >
      {selection ? (
        <ShipCheckbox s={selection} icon={<StateIcon state={state} muted />} />
      ) : t.pr != null ? (
        <span title={prStateOf(prState(t)).word} role="img" aria-label={prStateOf(prState(t)).word}>
          <StateIcon state={state} muted />
        </span>
      ) : (
        <StateIcon state={state} />
      )}
      <Ident className="w-14">{l.ident}</Ident>
      <span className="flex w-[72px] shrink-0">
        <TicketTypeLabel type={t.type} />
      </span>
      <span className="min-w-0 flex-1 truncate">
        {t.title.trim() || <span className="text-muted-foreground">Sans titre</span>}
      </span>
      <Activity l={l} />
      {t.pr != null && <PrCi t={t} />}
      {t.pr != null ? (
        <span className="w-[104px] shrink-0 font-mono text-note text-muted-foreground">#{t.pr}</span>
      ) : (
        <StageProgress p={l.progress} className="w-[104px]" />
      )}
      {t.branch && (
        <span className="hidden min-w-0 max-w-[200px] items-center gap-1 lg:inline-flex" title={t.branch}>
          <GitBranch className="size-3 shrink-0 text-trait" />
          <span className="truncate font-mono text-note text-muted-foreground">{t.branch}</span>
        </span>
      )}
      {l.multipleProjects && (
        <span className="flex w-24 shrink-0 items-center justify-end gap-1.5 text-note text-muted-foreground">
          <ProjectIcon project={t.project} name={l.project} size={14} />
          <span className="truncate">{l.project}</span>
        </span>
      )}
      <RelativeTime date={t.updated_at} className="w-16 text-right" />
      <TicketMenu l={l} />
    </div>
  )
}

/** La carte du tableau : trois lignes serrées, aucune phrase. */
function TicketCard({ l, selection }: { l: TicketLine; selection?: Selection }): React.JSX.Element {
  const { t } = l
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={l.open}
      onKeyDown={(e) => e.key === 'Enter' && l.open()}
      className="group flex flex-col gap-1.5 rounded-md border bg-card px-2.5 py-2 outline-none hover:border-input focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <div className="flex h-5 items-center gap-2">
        {selection && (
          <span onClick={(e) => e.stopPropagation()} title={selection.reason} className="flex">
            <Checkbox
              checked={selection.checked}
              disabled={selection.reason !== ''}
              onCheckedChange={selection.toggle}
              className="size-3.5"
              aria-label="Livrer ce ticket"
            />
          </span>
        )}
        <ProjectIcon project={t.project} name={l.project} size={14} />
        <Ident>{l.ident}</Ident>
        <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">
          {l.multipleProjects ? l.project : ''}
        </span>
        <RelativeTime date={t.updated_at} />
        <span className="-mr-1">
          <TicketMenu l={l} />
        </span>
      </div>
      <span className="line-clamp-2 text-ui leading-[18px]">
        {t.title.trim() || <span className="text-muted-foreground">Sans titre</span>}
      </span>
      <div className="flex min-w-0 items-center gap-2.5">
        <TicketTypeLabel type={t.type} />
        {t.pr != null ? (
          <span className="font-mono text-note text-muted-foreground">#{t.pr}</span>
        ) : (
          <StageProgress p={l.progress} />
        )}
        <span className="flex-1" />
        <Activity l={l} />
        {t.pr != null && <PrCi t={t} />}
      </div>
    </div>
  )
}

/** Un état vide sobre : un mot, une ligne, une action. */
function EmptyState({
  title: title,
  text: text,
  action,
}: {
  title: string
  text: string
  action?: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1 p-8 text-center">
      <p className="text-ui font-medium">{title}</p>
      <p className="text-note text-muted-foreground">{text}</p>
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
function AlsoDelete({
  checked: checked,
  onToggle: onToggle,
  name: name,
  detail,
  warning: warning,
  note,
}: {
  checked: boolean
  onToggle: (v: boolean) => void
  name: string
  detail: string
  warning?: string
  note?: string
}): React.JSX.Element {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 transition-colors hover:bg-accent/40">
      <Checkbox checked={checked} onCheckedChange={(v) => onToggle(v === true)} className="mt-0.5" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-ui">{name}</span>
        <span className="truncate font-mono text-note text-muted-foreground">{detail}</span>
        {warning ? (
          <span className="text-note text-etat-danger-texte">{warning}</span>
        ) : note ? (
          <span className="truncate text-note text-muted-foreground">{note}</span>
        ) : null}
      </span>
    </label>
  )
}
