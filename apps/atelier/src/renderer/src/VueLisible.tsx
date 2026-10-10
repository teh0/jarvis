import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Bot, Check, ChevronRight, Eye, Hammer, Loader2 } from 'lucide-react'
import type { Evenement, GenreEvenement } from '../../shared/fil'
import type { SessionPhase } from '../../shared/entities'
import { structurer, type Carte, type Chapitre, type Fait, type Role } from '../../shared/lisible'

/**
 * La vue lisible d'une session : la même session que son terminal, en clair.
 * Le terminal montre tout, brut ; ici, un chapitre par étape (une skill), une
 * carte par sous-agent, et le détail replié. Ce qui compte remonte sans
 * déplier : questions, décisions, commits, documents.
 *
 * Elle vient des transcriptions de Claude Code, pas du workflow : elle marche
 * avec n'importe lequel. La fiche n'apporte que des libellés et des repères.
 */

/** Le signe de chaque sorte d'événement, dans le détail. */
const SIGNES: Record<GenreEvenement, string> = {
  skill: '▸',
  lance: '▶',
  fini: '■',
  bash: '$',
  ecrit: '✎',
  commit: '●',
  question: '❓',
  texte: '',
  repere: '📝',
  reponse: '↳',
  test: '',
  document: '📄',
}

/**
 * Les couleurs des sous-agents. Pas d'ambre : dans l'atelier, il veut dire
 * « ça t'attend », et un agent qui travaille n'attend rien.
 */
const PALETTE = ['#0EA5E9', '#14B8A6', '#F97316', '#A855F7', '#EC4899', '#84CC16', '#EF4444', '#06B6D4']

/** La couleur d'un agent : la même pour un même nom, d'une ouverture à l'autre. */
function couleur(agent: string): string {
  if (agent === 'main') return '#6366F1'
  let h = 0
  for (const c of agent) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}

const heure = (iso: string | null): string => {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

const duree = (ms: number | null): string =>
  ms === null ? '' : ms >= 60_000 ? `${Math.round(ms / 60_000)} min` : `${Math.max(1, Math.round(ms / 1000))} s`

const jetons = (n: number | null): string =>
  n === null ? '' : n >= 1000 ? `${Math.round(n / 1000)} k jetons` : `${n} jetons`

const pluriel = (n: number, mot: string): string => `${n} ${mot}${n > 1 ? 's' : ''}`

const ICONES: Record<Role, typeof Bot> = { implementation: Hammer, relecture: Eye, autre: Bot }
const ROLES: Record<Role, string> = { implementation: 'Implémentation', relecture: 'Relecture', autre: 'Sous-agent' }

/** L'état d'une étape ou d'un sous-agent : fini, ou en cours. */
function Etat({ enCours }: { enCours: boolean }): React.JSX.Element {
  return enCours ? (
    <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" aria-label="en cours" />
  ) : (
    <Check className="size-3.5 shrink-0 text-muted-foreground" aria-label="fini" />
  )
}

/** « ▸ voir N actions » : un détail qui se déplie. */
function Depliable({
  libelle,
  children,
}: {
  libelle: string
  children: React.ReactNode
}): React.JSX.Element {
  const [ouvert, setOuvert] = useState(false)
  return (
    <div>
      <button
        onClick={() => setOuvert((o) => !o)}
        className="flex items-center gap-1 text-note text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronRight className={`size-3 transition-transform ${ouvert ? 'rotate-90' : ''}`} />
        {libelle}
      </button>
      {ouvert && <div className="mt-1">{children}</div>}
    </div>
  )
}

/** Le détail : une ligne par événement, l'heure, son signe, son texte. */
function Lignes({ evenements }: { evenements: Evenement[] }): React.JSX.Element {
  return (
    <div className="border-l pl-3 font-mono text-note">
      {evenements.map((l, i) => (
        <div
          key={i}
          className={`flex gap-3 py-0.5 leading-relaxed ${l.genre === 'texte' ? 'font-sans text-muted-foreground' : ''}`}
        >
          <span className="shrink-0 font-mono text-muted-foreground/60" title={l.quand}>
            {heure(l.quand)}
          </span>
          <span className="min-w-0 flex-1 break-words">
            {SIGNES[l.genre] && <span className="mr-1.5 text-muted-foreground">{SIGNES[l.genre]}</span>}
            {l.texte}
          </span>
        </div>
      ))}
    </div>
  )
}

/** Un sous-agent : qui, sur quoi, où il en est, et ce qu'il a produit. */
function CarteAgent({ carte }: { carte: Carte }): React.JSX.Element {
  const Icone = ICONES[carte.role]
  const enCours = carte.fin === null
  const resume = [
    carte.fichiers.length > 0 ? `${pluriel(carte.fichiers.length, 'fichier')} écrit${carte.fichiers.length > 1 ? 's' : ''}` : '',
    carte.tests === 'ok' ? 'tests ✓' : carte.tests === 'neutre' ? 'tests lancés' : '',
    carte.commits.length > 0 ? `commit ${carte.commits.join(', ')}` : '',
  ].filter(Boolean)
  return (
    <div className="rounded-md border bg-background/60 px-3 py-2">
      <div className="flex items-center gap-2 text-ui">
        <Icone className="size-3.5 shrink-0 text-muted-foreground" aria-label={ROLES[carte.role]} />
        <span className="font-mono font-medium" style={{ color: couleur(carte.nom) }} title={ROLES[carte.role]}>
          {carte.nom}
        </span>
        {carte.modele && <span className="text-note text-muted-foreground">{carte.modele}</span>}
        <span className="flex-1" />
        <span className="text-note text-muted-foreground">
          {[carte.statut, duree(carte.duree), jetons(carte.jetons)].filter(Boolean).join(' · ')}
        </span>
        <Etat enCours={enCours} />
      </div>
      {carte.description && <p className="mt-0.5 text-ui">{carte.description}</p>}
      {resume.length > 0 && <p className="mt-0.5 text-note text-muted-foreground">{resume.join(' · ')}</p>}
      {carte.actions.length > 0 && (
        <div className="mt-1">
          <Depliable libelle={`voir ses ${pluriel(carte.actions.length, 'action')}`}>
            <Lignes evenements={carte.actions} />
          </Depliable>
        </div>
      )}
    </div>
  )
}

/** Ce qui remonte d'un chapitre sans déplier. */
function LeFait({ f }: { f: Fait }): React.JSX.Element {
  if (f.genre === 'carte') return <CarteAgent carte={f.carte} />
  if (f.genre === 'question')
    return (
      <p className="text-ui">
        <span className="mr-1.5">❓</span>
        <span className="font-medium">{f.texte}</span>
        {f.reponse && <span className="text-muted-foreground"> — {f.reponse}</span>}
      </p>
    )
  if (f.genre === 'commit')
    return (
      <p className="text-ui">
        <span className="mr-1.5 text-muted-foreground">●</span>
        <span className="font-mono">{f.hash}</span>
        <span className="text-muted-foreground"> {f.texte.slice(f.hash.length).trim()}</span>
      </p>
    )
  const nom = f.chemin.split('/').pop() ?? f.chemin
  return (
    <p className="text-ui" title={f.chemin}>
      <span className="mr-1.5">📄</span>
      <span className="font-medium">{f.libelle}</span>
      <span className="text-muted-foreground">
        {' : '}
        {f.taches ? pluriel(f.taches, 'tâche') : nom}
      </span>
    </p>
  )
}

/** Les décisions d'une étape : visibles jusqu'à deux, regroupées au-delà. */
function Decisions({ decisions }: { decisions: Evenement[] }): React.JSX.Element | null {
  if (decisions.length === 0) return null
  const liste = (
    <div className="space-y-0.5">
      {decisions.map((d, i) => (
        <p key={i} className="text-ui" title={d.libelle || undefined}>
          <span className="mr-1.5">📝</span>
          {d.texte}
        </p>
      ))}
    </div>
  )
  if (decisions.length <= 2) return liste
  return <Depliable libelle={`${decisions.length} décisions prises seul`}>{liste}</Depliable>
}

function UnChapitre({ c, dernier, travaille }: { c: Chapitre; dernier: boolean; travaille: boolean }): React.JSX.Element {
  return (
    <section>
      <header className="flex items-baseline gap-2">
        <span className="self-center">
          <Etat enCours={c.enCours} />
        </span>
        <h3 className="text-ui font-semibold">{c.libelle}</h3>
        {c.skill && <span className="truncate font-mono text-micro text-muted-foreground">{c.skill}</span>}
        <span className="flex-1" />
        <span className="shrink-0 font-mono text-note text-muted-foreground">
          {heure(c.debut)}
          {c.enCours ? ' → …' : heure(c.fin) !== heure(c.debut) ? ` → ${heure(c.fin)}` : ''}
        </span>
      </header>
      <div className="ml-[7px] mt-2 space-y-2 border-l pl-4">
        {c.faits.map((f, i) => (
          <LeFait key={i} f={f} />
        ))}
        <Decisions decisions={c.decisions} />
        {dernier && travaille && c.dernierTexte && (
          <p className="text-ui italic text-muted-foreground">{c.dernierTexte}</p>
        )}
        {c.actions.length > 0 && (
          <Depliable libelle={`voir ${pluriel(c.actions.length, 'action')}`}>
            <Lignes evenements={c.actions} />
          </Depliable>
        )}
      </div>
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
      className="h-full overflow-y-auto bg-card px-6 py-4"
    >
      {chapitres.length === 0 ? (
        <p className="text-ui text-muted-foreground/60">
          Rien pour l’instant : cette vue se remplit quand la session travaille.
        </p>
      ) : (
        <div className="mx-auto max-w-[80ch] space-y-5">
          {chapitres.map((c, i) => (
            <UnChapitre key={c.cle} c={c} dernier={i === chapitres.length - 1} travaille={travaille} />
          ))}
        </div>
      )}
    </div>
  )
}
