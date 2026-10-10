import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronRight,
  ChevronsRight,
  CornerDownRight,
  FileText,
  FlaskConical,
  GitCommitHorizontal,
  ListChecks,
  MessageCircleQuestion,
  Pencil,
  Play,
  Signpost,
  Square,
  SquareTerminal,
  type LucideIcon,
} from 'lucide-react'
import { cn } from 'cn'
import type { Evenement, GenreEvenement } from '../../shared/fil'
import type { SessionPhase } from '../../shared/entities'
import { structurer, type Carte, type Chapitre, type Fait, type Role } from '../../shared/lisible'
import { duree, jetons } from '../../shared/format'
import { IconeEtat, type NomEtat } from '@/components/langage/etat'

/**
 * La vue lisible d'une session : la même session que son terminal, en clair,
 * rangée comme les étapes d'un job GitHub Actions. Une étape (une skill) par
 * ligne repliable — son état, son nom en clair, son nom technique, sa durée ;
 * celle qui travaille ou t'attend est ouverte d'office, les autres repliées.
 * Dedans, les sous-agents en lignes compactes, dépliables vers leurs actions.
 *
 * Elle vient des transcriptions de Claude Code, pas du workflow : elle marche
 * avec n'importe lequel. La fiche n'apporte que des libellés et des repères.
 */

/** L'icône de chaque sorte d'événement, dans le détail. Pas d'emoji : le jeu Lucide. */
const SIGNES: Partial<Record<GenreEvenement, LucideIcon>> = {
  skill: ChevronsRight,
  lance: Play,
  fini: Square,
  bash: SquareTerminal,
  ecrit: Pencil,
  commit: GitCommitHorizontal,
  question: MessageCircleQuestion,
  repere: Signpost,
  reponse: CornerDownRight,
  test: FlaskConical,
  document: FileText,
  verification: ListChecks,
}

const heure = (iso: string | null): string => {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

const ecart = (debut: string, fin: string | null): number | null => {
  const a = Date.parse(debut)
  const b = fin ? Date.parse(fin) : Date.now()
  return Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, b - a) : null
}

const pluriel = (n: number, mot: string): string => `${n} ${mot}${n > 1 ? 's' : ''}`

const ROLES: Record<Role, string> = { implementation: 'Implémentation', relecture: 'Relecture', autre: 'Sous-agent' }

/** Un chevron qui tourne d'un quart quand la ligne est ouverte. */
function Chevron({ ouvert, cache }: { ouvert: boolean; cache?: boolean }): React.JSX.Element {
  return (
    <ChevronRight
      aria-hidden
      className={cn(
        'size-3.5 shrink-0 text-trait transition-transform',
        ouvert && 'rotate-90',
        cache && 'invisible',
      )}
    />
  )
}

/** Le détail : une ligne par événement — l'heure, son icône, son texte. */
function Lignes({ evenements }: { evenements: Evenement[] }): React.JSX.Element {
  return (
    <div className="py-1 font-mono text-note">
      {evenements.map((l, i) => {
        const I = SIGNES[l.genre]
        return (
          <div
            key={i}
            className={cn(
              'flex gap-2.5 py-[3px] leading-4',
              l.genre === 'texte' && 'font-sans text-muted-foreground',
            )}
          >
            <span className="w-10 shrink-0 text-muted-foreground" title={l.quand}>
              {heure(l.quand)}
            </span>
            <span className="flex w-3.5 shrink-0 justify-center pt-px">
              {I && <I className="size-3 text-trait" aria-hidden />}
            </span>
            <span className="min-w-0 flex-1 break-words">{l.texte}</span>
          </div>
        )
      })}
    </div>
  )
}

/** Une ligne qui se déplie : un libellé, et son contenu dessous, en retrait. */
function Depliable({
  libelle,
  children,
  className,
}: {
  libelle: React.ReactNode
  children: React.ReactNode
  className?: string
}): React.JSX.Element {
  const [ouvert, setOuvert] = useState(false)
  return (
    <div className={className}>
      <button
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        className="flex h-7 w-full items-center gap-2 rounded px-2 text-left text-note text-muted-foreground hover:bg-accent/60 hover:text-foreground"
      >
        <Chevron ouvert={ouvert} />
        {libelle}
      </button>
      {ouvert && <div className="pl-[30px] pr-2">{children}</div>}
    </div>
  )
}

/** L'état d'un sous-agent : il travaille, il a fini, ou il a été coupé. */
const etatCarte = (c: Carte): NomEtat => (c.fin === null ? 'actif' : c.statut ? 'arrete' : 'fini')

/** Un sous-agent en une ligne et son résumé dessous ; ses actions au clic. */
function LigneAgent({ carte }: { carte: Carte }): React.JSX.Element {
  const [ouvert, setOuvert] = useState(false)
  const etat = etatCarte(carte)
  const d = carte.duree ?? (carte.fin === null ? ecart(carte.debut, null) : null)
  const resume: React.ReactNode[] = []
  if (carte.fichiers.length > 0) resume.push(pluriel(carte.fichiers.length, 'fichier'))
  if (carte.tests === 'ok') resume.push('tests passés')
  else if (carte.tests === 'neutre') resume.push('tests lancés')
  for (const h of carte.commits)
    resume.push(
      <span key={h} className="font-mono">
        {h}
      </span>,
    )
  if (carte.statut) resume.push(carte.statut)
  const depliable = carte.actions.length > 0
  return (
    <div>
      <button
        onClick={() => depliable && setOuvert((o) => !o)}
        aria-expanded={depliable ? ouvert : undefined}
        className={cn(
          'flex w-full items-start gap-2 rounded px-2 py-1.5 text-left',
          depliable && 'hover:bg-accent/60',
        )}
      >
        <span className="flex h-5 items-center">
          <Chevron ouvert={ouvert} cache={!depliable} />
        </span>
        <span className="flex h-5 items-center">
          <IconeEtat etat={etat} neutre />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex h-5 min-w-0 items-center gap-2 text-ui">
            <span className="shrink-0 font-medium">{ROLES[carte.role]}</span>
            <span className="shrink-0 font-mono text-note text-muted-foreground">{carte.nom}</span>
            {carte.modele && <span className="shrink-0 text-note text-muted-foreground">{carte.modele}</span>}
            <span className="min-w-0 flex-1 truncate text-muted-foreground" title={carte.description}>
              {carte.description}
            </span>
          </span>
          {resume.length > 0 && (
            <span className="flex flex-wrap items-center gap-x-1.5 text-note text-muted-foreground">
              {resume.map((r, i) => (
                <span key={i} className="flex items-center gap-1.5">
                  {i > 0 && <span aria-hidden>·</span>}
                  {r}
                </span>
              ))}
            </span>
          )}
        </span>
        <span className="flex h-5 shrink-0 items-center gap-3 font-mono text-note tabular-nums text-muted-foreground">
          {carte.jetons !== null && <span title="jetons consommés">{jetons(carte.jetons)} jetons</span>}
          {d !== null && <span className="w-16 text-right">{duree(d)}</span>}
        </span>
      </button>
      {ouvert && (
        <div className="pl-[52px] pr-2">
          <Lignes evenements={carte.actions} />
        </div>
      )}
    </div>
  )
}

/** Une ligne sobre : une icône du jeu, un texte, un complément gris. */
function LigneFait({
  icone,
  children,
  title,
}: {
  icone: React.ReactNode
  children: React.ReactNode
  title?: string
}): React.JSX.Element {
  return (
    <div className="flex min-h-7 items-start gap-2 px-2 py-1 text-ui" title={title}>
      <span className="size-3.5 shrink-0" />
      <span className="flex h-5 w-3.5 shrink-0 items-center justify-center">{icone}</span>
      <span className="min-w-0 flex-1 leading-5">{children}</span>
    </div>
  )
}

/** Ce qui remonte d'une étape sans déplier. */
function LeFait({ f }: { f: Fait }): React.JSX.Element {
  if (f.genre === 'carte') return <LigneAgent carte={f.carte} />
  if (f.genre === 'question')
    return (
      <LigneFait
        icone={
          f.reponse ? (
            <MessageCircleQuestion className="size-3.5 text-trait" aria-label="question" />
          ) : (
            <IconeEtat etat="t_attend" neutre />
          )
        }
      >
        <span>{f.texte}</span>
        {f.reponse ? (
          <span className="text-muted-foreground"> — {f.reponse}</span>
        ) : (
          <span className="text-muted-foreground"> — sans réponse</span>
        )}
      </LigneFait>
    )
  if (f.genre === 'verification') {
    if (f.n === 0)
      return (
        <LigneFait icone={<ListChecks className="size-3.5 text-trait" aria-label="plan de vérification" />}>
          <span>Plan de vérification</span>
          <span className="text-muted-foreground"> · {pluriel(f.etapes, 'étape')}</span>
        </LigneFait>
      )
    const e = ETAT_VERIFICATION[f.statut] ?? ETAT_VERIFICATION.ok
    return (
      <LigneFait icone={<IconeEtat etat={e.etat} neutre />} title={e.mot}>
        <span>
          Étape {f.n} · {e.mot}
        </span>
        {f.texte && <span className="text-muted-foreground"> — {f.texte}</span>}
      </LigneFait>
    )
  }
  if (f.genre === 'commit')
    return (
      <LigneFait icone={<GitCommitHorizontal className="size-3.5 text-trait" aria-label="commit" />}>
        <span className="font-mono text-note">{f.hash}</span>
        <span className="text-muted-foreground"> {f.texte.slice(f.hash.length).trim()}</span>
      </LigneFait>
    )
  const nom = f.chemin.split('/').pop() ?? f.chemin
  return (
    <LigneFait icone={<FileText className="size-3.5 text-trait" aria-label="document" />} title={f.chemin}>
      <span>{f.libelle || 'Document'}</span>
      <span className="text-muted-foreground">
        {' · '}
        {f.taches ? pluriel(f.taches, 'tâche') : <span className="font-mono text-note">{nom}</span>}
      </span>
    </LigneFait>
  )
}

/** L'issue d'une étape de démo, dans le vocabulaire des états. */
const ETAT_VERIFICATION: Record<string, { etat: NomEtat; mot: string }> = {
  ok: { etat: 'fini', mot: 'vérifiée' },
  echec: { etat: 'erreur', mot: 'échec' },
  bloque: { etat: 't_attend', mot: 'bloquée' },
}

/** Les décisions prises seul : visibles jusqu'à deux, regroupées au-delà. */
function Decisions({ decisions }: { decisions: Evenement[] }): React.JSX.Element | null {
  if (decisions.length === 0) return null
  const liste = decisions.map((d, i) => (
    <LigneFait key={i} icone={<Signpost className="size-3.5 text-trait" aria-label="décision" />} title={d.libelle || undefined}>
      {d.texte}
    </LigneFait>
  ))
  if (decisions.length <= 2) return <>{liste}</>
  return (
    <Depliable libelle={`${decisions.length} décisions prises seul`}>
      <div className="-ml-[30px]">{liste}</div>
    </Depliable>
  )
}

/** L'état d'une étape : elle travaille, elle t'attend (question sans réponse), ou elle est faite. */
function etatEtape(c: Chapitre): NomEtat {
  if (c.faits.some((f) => f.genre === 'question' && f.reponse === null) && !c.faits.some((f) => f.genre === 'carte' && f.carte.fin === null))
    return c.enCours ? 't_attend' : 'fini'
  return c.enCours ? 'actif' : 'fini'
}

/** Une étape : une ligne repliable de 32 px, et son contenu en retrait. */
function Etape({
  c,
  dernier,
  travaille,
  ouvert,
  basculer,
}: {
  c: Chapitre
  dernier: boolean
  travaille: boolean
  ouvert: boolean
  basculer: () => void
}): React.JSX.Element {
  const etat = etatEtape(c)
  const d = ecart(c.debut, c.enCours ? null : c.fin)
  const vide =
    c.faits.length === 0 && c.decisions.length === 0 && c.actions.length === 0 && !c.dernierTexte
  return (
    <section className="border-b border-border/60 last:border-b-0">
      <button
        onClick={basculer}
        aria-expanded={ouvert}
        disabled={vide}
        className="flex h-8 w-full items-center gap-2 px-3 text-left hover:bg-accent/60 disabled:hover:bg-transparent"
      >
        <Chevron ouvert={ouvert} cache={vide} />
        <IconeEtat etat={etat} neutre />
        <span className="shrink-0 text-ui font-medium">{c.libelle}</span>
        {c.skill && <span className="min-w-0 truncate font-mono text-note text-muted-foreground">{c.skill}</span>}
        <span className="flex-1" />
        <span className="shrink-0 font-mono text-note tabular-nums text-muted-foreground" title={`${heure(c.debut)} → ${c.enCours ? '…' : heure(c.fin)}`}>
          {d !== null ? duree(d) : ''}
        </span>
      </button>
      {ouvert && !vide && (
        <div className="pb-2 pl-[22px] pr-1">
          {c.faits.map((f, i) => (
            <LeFait key={i} f={f} />
          ))}
          <Decisions decisions={c.decisions} />
          {dernier && travaille && c.dernierTexte && (
            <LigneFait icone={<span className="size-1 rounded-full bg-muted-foreground" />}>
              <span className="text-muted-foreground">{c.dernierTexte}</span>
            </LigneFait>
          )}
          {c.actions.length > 0 && (
            <Depliable libelle={pluriel(c.actions.length, 'action')}>
              <Lignes evenements={c.actions} />
            </Depliable>
          )}
        </div>
      )}
    </section>
  )
}

export default function VueLisible({
  ticket,
  phase,
  travaille,
}: {
  ticket: string
  phase: SessionPhase
  /** la session principale est en plein tour */
  travaille: boolean
}): React.JSX.Element {
  const [lignes, setLignes] = useState<Evenement[]>([])
  const [etapes, setEtapes] = useState<Record<string, string>>({})
  // Ce qu'on a ouvert ou fermé à la main l'emporte sur la règle (l'active
  // ouverte, les autres repliées), le temps que l'écran reste ouvert.
  const [choix, setChoix] = useState<Record<string, boolean>>({})
  const zone = useRef<HTMLDivElement>(null)
  // Collé en bas tant qu'on n'est pas remonté lire : on suit la session, sans
  // arracher la lecture de quelqu'un qui regarde plus haut.
  const colle = useRef(true)

  useEffect(() => {
    let vivant = true
    let generation = ''
    let recus = 0
    setLignes([])
    const lire = (): void => {
      void window.atelier.lireFil(ticket, recus, phase).then((r) => {
        if (!vivant) return
        setEtapes((e) => (JSON.stringify(e) === JSON.stringify(r.etapes) ? e : r.etapes))
        if (r.generation !== generation) {
          // Le fil est reparti de zéro (réécrit, ou une autre session) : on
          // relit tout depuis le début au prochain passage.
          const neuf = generation === '' && recus === 0
          generation = r.generation
          if (!neuf) {
            recus = 0
            setLignes([])
            return
          }
        }
        recus = r.total
        if (r.evenements.length > 0) setLignes((l) => [...l, ...r.evenements])
      })
    }
    lire()
    const t = setInterval(lire, 1500)
    return () => {
      vivant = false
      clearInterval(t)
    }
  }, [ticket, phase])

  const chapitres = useMemo(() => structurer(lignes, { etapes, travaille }), [lignes, etapes, travaille])

  useLayoutEffect(() => {
    const z = zone.current
    if (z && colle.current) z.scrollTop = z.scrollHeight
  }, [lignes.length, travaille])

  return (
    <div
      ref={zone}
      onScroll={(e) => {
        const z = e.currentTarget
        colle.current = z.scrollHeight - z.scrollTop - z.clientHeight < 24
      }}
      className="h-full overflow-y-auto bg-surface-panneau"
    >
      {chapitres.length === 0 ? (
        <p className="px-4 py-3 text-ui text-muted-foreground">
          Rien pour l’instant : cette vue se remplit quand la session travaille.
        </p>
      ) : (
        <div>
          {chapitres.map((c, i) => {
            const etat = etatEtape(c)
            const parDefaut = etat === 'actif' || etat === 't_attend'
            const ouvert = choix[c.cle] ?? parDefaut
            return (
              <Etape
                key={c.cle}
                c={c}
                dernier={i === chapitres.length - 1}
                travaille={travaille}
                ouvert={ouvert}
                basculer={() => setChoix((m) => ({ ...m, [c.cle]: !ouvert }))}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
