import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, Ellipsis, Loader2, LoaderCircle, MessageCircleQuestion, Plus, RefreshCw, Trash2 } from 'lucide-react'
import type { Project } from '../../shared/types'
import { model, type TicketType } from '../../shared/templates'
import {
  termKey,
  type TicketRow,
  type TicketPhase,
} from '../../shared/entities'
import { COLONNES, type Gestion } from '../../shared/gestion'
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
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
  // Les clés vivantes sont « ticket:phase ». Un ticket ne tourne que si le
  // terminal de SA phase tourne : un terminal de normalisation resté vivant
  // après le passage au plan est un reliquat, et faire tourner un rond pour lui
  // ferait croire à un travail en cours alors que plus personne ne travaille.
  const [running, setRunning] = useState<{ id: string; alive: boolean; busy: boolean }[]>([])
  // Les tickets dont l'agent attend une réponse. La colonne dit la phase, la
  // carte dit ce qui se passe dedans — et ce qui t'attend passe avant le reste.
  const [waiting, setWaiting] = useState<Set<string>>(new Set())
  // La colonne de chaque ticket et la progression de son workflow, calculées
  // par le processus principal sur des faits (décision 010). Un ticket absent
  // de la table — pas encore relu — est à faire.
  const [gestion, setGestion] = useState<Record<string, Gestion>>({})
  // « Travaille » et « est lancée » sont deux choses : une session peut vivre et
  // attendre au prompt. Le rouet ne tourne que pour la première — sinon il tourne
  // pour un agent qui ne fait rien, et on croit un travail en cours.
  const busy = useMemo(() => new Set(running.filter((e) => e.busy).map((e) => e.id)), [running])
  const works = (t: TicketRow): boolean =>
    busy.has(termKey(t.id, t.phase)) || gestion[t.id]?.etat === 'en_cours'
  const [filter, setFilter] = useState('Tous')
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

  const load = (): void => {
    void window.atelier.localTickets().then(setTickets)
    void window.atelier.terminalStates().then(setRunning)
    void window.atelier.tableau().then(setGestion)
    void window.atelier
      .liveSessions()
      .then((d) => setWaiting(new Set(d.waiting.map((w) => w.ticket))))
  }

  useEffect(load, [])

  // Le tableau se relit tout seul : une session qui démarre ou s'arrête change
  // la colonne d'un ticket, et un agent qui finit sa rédaction change sa phase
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
      <div className="mx-auto flex h-full max-w-[560px] flex-col justify-center px-8">
        <h1 className="text-affiche font-medium leading-tight">Aucun projet déclaré</h1>
        <p className="mt-3.5 max-w-[54ch] text-lecture leading-relaxed text-muted-foreground">
          Un ticket appartient à un dépôt : c&apos;est lui qui donne à la session son contexte et
          ses connexions. Déclare-en un dans les réglages.
        </p>
        <Button size="lg" onClick={onSettings} className="mt-7 w-fit">
          Ouvrir les réglages
        </Button>
      </div>
    )

  if (!tickets) return <p className="m-8 text-sm text-muted-foreground">Lecture…</p>

  const doing = visible.filter((t) => works(t)).length
  const asked = visible.filter((t) => waiting.has(t.id)).length

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-7 pt-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-affiche font-medium leading-tight">Les tickets</h1>
            <p className="mt-2 max-w-[78ch] text-sm leading-snug text-muted-foreground">
              {visible.length} ticket{visible.length > 1 ? 's' : ''}
              {doing > 0 && ` · ${doing} en cours`}
              {asked > 0 && ` · ${asked} qui t'attend${asked > 1 ? 'ent' : ''}`}. Ils vivent ici
              jusqu&apos;à leur pull request.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={load}>
              <RefreshCw />
              Relire
            </Button>
            <Button size="sm" onClick={onCapture}>
              <Plus />
              Nouveau ticket
              <kbd className="ml-1 rounded border bg-background/20 px-1 font-mono text-micro leading-none">
                ⌘N
              </kbd>
            </Button>
          </div>
        </div>

        {projects.length > 1 && (
          <ToggleGroup
            type="single"
            variant="outline"
            value={filter}
            onValueChange={(v) => v && setFilter(v)}
            className="mt-5 w-fit"
          >
            {['Tous', ...projects.map((p) => p.slug)].map((n) => (
              <ToggleGroupItem key={n} value={n} className="px-4">
                {n === 'Tous' ? n : n.split('/').pop()}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-7 py-5">
        <div className="flex min-h-full items-stretch gap-3">
          {/* Quatre colonnes qui ne changent jamais, quel que soit le workflow :
              elles disent ce que TOI tu as à faire. Où en est le workflow, c'est
              la carte qui le dit. */}
          {COLONNES.map((c) => {
            const inside = visible.filter((t) => (gestion[t.id]?.etat ?? 'a_faire') === c.id)
            return (
              <section key={c.id} className="flex w-[296px] shrink-0 flex-col gap-2.5">
                <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-background px-0.5 pb-1">
                  <span className="flex min-w-0 items-center gap-2 text-note font-semibold uppercase tracking-[0.07em]">
                    <span className="size-[7px] shrink-0 rounded-full" style={{ background: c.tint }} />
                    <span className="truncate">{c.title}</span>
                  </span>
                  <span className="text-note tabular-nums text-muted-foreground">
                    {inside.length}
                  </span>
                </div>
                <div className="flex min-h-[80px] flex-1 flex-col gap-2 rounded-xl bg-muted p-2">
                  {inside.map((t) => (
                    <TicketCard
                      key={t.id}
                      t={t}
                      project={projects.find((p) => p.path === t.project)}
                      running={works(t)}
                      waiting={waiting.has(t.id)}
                      progression={gestion[t.id]?.progression?.libelle ?? ''}
                      open={() =>
                        onResume({
                          id: t.id,
                          type: t.type,
                          project: t.project,
                          session: t.session || undefined,
                          phase: t.phase,
                        })
                      }
                      remove={() => setDoomed(t)}
                    />
                  ))}
                  {inside.length === 0 && c.id === 'a_faire' && (
                    <p className="p-2 text-ui leading-relaxed text-muted-foreground">
                      Rien à faire. ⌘N pour capturer une demande.
                    </p>
                  )}
                </div>
              </section>
            )
          })}
        </div>
      </div>

      <AlertDialog
        open={doomed !== null}
        onOpenChange={(o) => {
          // Pas pendant le travail : une boîte qui se ferme au milieu laisse
          // croire que c'est fini.
          if (!o && !efface) setDoomed(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce ticket ?</AlertDialogTitle>
            <AlertDialogDescription>
              {doomed?.title?.trim() || 'Ce ticket sans titre'} sera supprimé de l&apos;atelier,
              avec son brouillon et ses sessions.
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
            <p className="rounded-md border border-danger/40 bg-danger/10 p-3 text-note text-danger">
              {echec}
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={efface}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={efface}
              className={
                (emporte.worktree && sale.combien > 0) || (emporte.branche && sale.seule)
                  ? 'bg-destructive text-white hover:bg-destructive/90'
                  : ''
              }
              onClick={async (e) => {
                // La boîte reste OUVERTE le temps du travail : `preventDefault`
                // empêche la fermeture que le composant ferait de lui-même.
                e.preventDefault()
                if (!doomed || efface) return
                setEfface(true)
                setEchec('')
                await window.atelier.closeTerminal(doomed.id)
                const r = await window.atelier.deleteTicket(
                  doomed.id,
                  sale.combien > 0,
                  emporte.worktree,
                  emporte.branche,
                )
                setEfface(false)
                if (!r.ok) {
                  setEchec(r.raison || "La suppression n'a pas abouti.")
                  return
                }
                setDoomed(null)
                load()
              }}
            >
              {efface ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin" />
                  Suppression du dossier…
                </span>
              ) : (emporte.worktree && sale.combien > 0) || (emporte.branche && sale.seule) ? (
                'Supprimer quand même'
              ) : (
                'Supprimer'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function TicketCard({
  t,
  project,
  running,
  waiting,
  progression,
  open,
  remove,
}: {
  t: TicketRow
  project: Project | undefined
  running: boolean
  /** l'agent a posé une question et n'avance plus tant qu'on ne répond pas */
  waiting: boolean
  /** où en est le workflow — « plan », « code 2/5 » —, vide sans workflow */
  progression: string
  open: () => void
  remove: () => void
}): React.JSX.Element {
  const m = model(t.type)
  const owner = t.slug.split('/')[0]

  return (
    <Card className="group gap-0 overflow-hidden p-0">
      {/* L'en-tête dit à qui appartient le ticket : on lit d'abord le projet. */}
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <Avatar className="size-5 rounded-[5px]">
          <AvatarImage src={`https://github.com/${owner}.png?size=64`} alt="" />
          <AvatarFallback className="rounded-[5px] text-micro">
            {owner.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1 truncate text-ui font-medium">
          {project?.name ?? t.slug.split('/').pop()}
        </span>
        {/* Ce qui t'attend passe avant ce qui tourne : l'un a besoin de toi,
            l'autre pas. L'ambre ne sert qu'à ça dans tout l'atelier. */}
        {waiting ? (
          <MessageCircleQuestion className="size-3.5 shrink-0 text-amber-500" />
        ) : (
          running && <LoaderCircle className="size-3.5 shrink-0 animate-spin text-primary" />
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="-mr-1 size-6 opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100"
              aria-label="Actions"
            >
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={open}>Ouvrir</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={remove}>
              <Trash2 />
              Supprimer
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <button type="button" onClick={open} className="flex flex-col items-start gap-2 p-3 text-left">
        {/* Le type, et rien d'autre. L'état du ticket, c'est la COLONNE qui le
            dit : le répéter sur chaque carte remplissait toute la largeur d'une
            information qu'on vient de lire en titre de colonne. */}
        <Badge style={{ color: m.tint, background: `${m.tint}1A` }} className="border-transparent">
          {m.name}
        </Badge>

        <span className="text-ui font-medium leading-snug">
          {t.title.trim() || (
            <span className="text-muted-foreground">sans titre pour l&apos;instant</span>
          )}
        </span>

        <div className="flex flex-wrap items-center gap-3 text-note text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-3" />
            {new Date(t.updated_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
          </span>
          {t.issue && <code className="font-mono">#{t.issue}</code>}
          {/* L'état du WORKFLOW, que la colonne ne dit pas : elle dit le tien. */}
          {progression && (
            <span className="text-primary">
              {t.workflow ? `${t.workflow} · ` : ''}
              {progression}
            </span>
          )}
        </div>
      </button>
    </Card>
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
          <span className="text-note text-alerte-texte">{alerte}</span>
        ) : note ? (
          <span className="truncate text-note text-muted-foreground/60">{note}</span>
        ) : null}
      </span>
    </label>
  )
}
