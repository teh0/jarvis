import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from 'cn'
import {
  ArrowDown,
  ArrowUp,
  Brain,
  ChevronRight,
  CircleX,
  FileText,
  FolderSearch,
  Globe,
  ListChecks,
  MessageCircleQuestion,
  Pencil,
  Search,
  Sparkles,
  SquareTerminal,
  Users,
  Wrench,
  XCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import Issue from './TicketBody'
import type { Tour } from '../../shared/entities'

/**
 * Ce qui s'est DIT, par opposition à ce qui s'affiche.
 *
 * Le terminal montre la TUI entière — les outils, leurs sorties, les redessins.
 * C'est la transparence, et elle a sa place. Mais pour savoir où en est un agent,
 * on n'a pas besoin de lire mille lignes de sortie de commande : on a besoin de
 * ses phrases, d'une ligne par geste, et de pouvoir lui répondre sans changer de
 * vue. C'est cette dernière partie qui manquait : une conversation où l'on ne
 * peut pas parler n'est pas une conversation, c'est un journal.
 *
 * Tout ce qui est affiché vient de la transcription que Claude Code écrit sur le
 * disque. On la LIT, on ne l'écrit pas — et ce qu'on n'y reconnaît pas est ignoré
 * plutôt que de casser l'affichage : son format ne nous appartient pas. Ce qu'on
 * ENVOIE, en revanche, passe par le pseudo-terminal : c'est la même entrée que
 * si on avait tapé, donc la session la met en file quand elle travaille, comme
 * elle le ferait pour n'importe quelle frappe.
 *
 * La mise en page reprend deux partis pris éprouvés (superset-sh/superset,
 * pingdotgg/t3code) : une ligne d'outil repliable UNIQUE, la même pour tous les
 * outils, et l'humain en bulle à droite face à l'agent en pleine largeur. Un
 * geste d'outil tient alors sur une ligne qu'on survole, et le fil se lit comme
 * une conversation plutôt que comme deux colonnes de gris.
 */

/** À quoi ressemble chaque outil. Un geste se reconnaît avant de se lire. */
const ICONES: Record<string, typeof Wrench> = {
  Read: FileText,
  Write: Pencil,
  Edit: Pencil,
  Grep: Search,
  Glob: FolderSearch,
  Bash: SquareTerminal,
  Task: Users,
  Agent: Users,
  Skill: Sparkles,
  WebFetch: Globe,
  WebSearch: Globe,
  AskUserQuestion: MessageCircleQuestion,
  demander: MessageCircleQuestion,
  ticket_read: FileText,
  ticket_write: Pencil,
  ticket_amend: Pencil,
  plan_read: ListChecks,
  plan_write: ListChecks,
  plan_amend: ListChecks,
  phase_done: ListChecks,
}

/** L'heure d'un tour, courte. La date complète reste en infobulle. */
const heure = (quand: string): string => {
  const d = new Date(quand)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

/**
 * Une ligne de geste, repliable.
 *
 * Toujours la même, quel que soit l'outil : une icône, ce qu'il a fait, et son
 * résultat dessous quand on l'ouvre. Des cartes par type d'outil donnent un fil
 * qui saute aux yeux à chaque ligne ; une seule forme se parcourt.
 */
function Geste({
  icone: Icone,
  titre,
  detail,
  echec,
  quand,
  pensee,
}: {
  icone: typeof Wrench
  titre: string
  detail: string
  echec: boolean
  quand: string
  pensee?: boolean
}): React.JSX.Element {
  const [ouvert, setOuvert] = useState(false)
  const ouvrable = detail.trim() !== ''
  return (
    <div className="min-w-0">
      <button
        onClick={() => ouvrable && setOuvert((v) => !v)}
        disabled={!ouvrable}
        title={quand ? new Date(quand).toLocaleString('fr-FR') : undefined}
        className={cn(
          'group flex w-full min-w-0 items-center gap-2 rounded px-1.5 py-1 text-left transition-colors',
          ouvrable && 'hover:bg-accent/50',
        )}
      >
        <Icone
          className={cn(
            'size-3 shrink-0',
            echec ? 'text-destructive' : 'text-muted-foreground/70',
          )}
        />
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-[12px]',
            pensee ? 'italic text-muted-foreground/70' : 'text-muted-foreground',
            echec && 'text-destructive',
          )}
        >
          {titre}
        </span>
        {echec && <CircleX className="size-3 shrink-0 text-destructive" />}
        {ouvrable && (
          <ChevronRight
            className={cn(
              'size-3 shrink-0 text-muted-foreground/40 transition-transform',
              ouvert && 'rotate-90',
            )}
          />
        )}
      </button>
      {ouvert && (
        /* Le détail s'aligne sous son geste, tenu par un filet à gauche : sans
           lui, une sortie de commande de trente lignes se détache de l'appel
           dont elle est la réponse. */
        <div className="ml-[13px] border-l pl-3 pt-0.5">
          <pre
            className={cn(
              'max-h-72 overflow-auto whitespace-pre-wrap break-words text-[11.5px] leading-relaxed',
              pensee ? 'font-sans italic text-muted-foreground' : 'font-mono text-muted-foreground',
            )}
          >
            {detail}
          </pre>
        </div>
      )}
    </div>
  )
}

/**
 * Ce qui a été fait entre deux phrases, sous la dernière.
 *
 * Une ligne par geste donnait un fil où dix lectures de fichiers repoussaient la
 * phrase qu'on voulait lire hors de l'écran. Les gestes d'une même salve tiennent
 * donc sur UNE ligne, qui montre le dernier — donc qui avance toute seule pendant
 * que ça travaille — et qui s'ouvre sur la suite complète, chaque geste gardant
 * son propre détail.
 */
function Gestes({ tours }: { tours: Tour[] }): React.JSX.Element {
  const [ouvert, setOuvert] = useState(false)
  const dernier = tours.at(-1)
  const titre =
    dernier?.quoi === 'outil'
      ? dernier.resume
      : dernier?.quoi === 'pensee'
        ? "j'ai réfléchi"
        : ''
  const echec = tours.some((t) => t.quoi === 'outil' && t.echec)
  const Icone =
    dernier?.quoi === 'outil' ? (ICONES[dernier.nom] ?? Wrench) : Brain

  return (
    <div className="-my-1 min-w-0">
      <button
        onClick={() => setOuvert((v) => !v)}
        className="flex w-full min-w-0 items-center gap-2 rounded px-1.5 py-1 text-left transition-colors hover:bg-accent/50"
      >
        <Icone
          className={cn('size-3 shrink-0', echec ? 'text-destructive' : 'text-muted-foreground/70')}
        />
        <span
          className={cn(
            'min-w-0 truncate text-[12px] text-muted-foreground',
            echec && 'text-destructive',
          )}
        >
          {titre}
        </span>
        {tours.length > 1 && (
          <span className="shrink-0 rounded-full bg-muted px-1.5 text-[10.5px] text-muted-foreground/70">
            {tours.length}
          </span>
        )}
        <span className="flex-1" />
        <ChevronRight
          className={cn(
            'size-3 shrink-0 text-muted-foreground/40 transition-transform',
            ouvert && 'rotate-90',
          )}
        />
      </button>
      {ouvert && (
        <div className="ml-[13px] flex flex-col border-l pl-2">
          {tours.map((t, j) =>
            t.quoi === 'pensee' ? (
              <Geste
                key={j}
                icone={Brain}
                titre="j'ai réfléchi"
                detail={t.texte}
                echec={false}
                quand={t.quand}
                pensee
              />
            ) : t.quoi === 'outil' ? (
              <Geste
                key={j}
                icone={ICONES[t.nom] ?? Wrench}
                titre={t.resume}
                detail={t.detail}
                echec={t.echec}
                quand={t.quand}
              />
            ) : null,
          )}
        </div>
      )}
    </div>
  )
}

export default function Conversation({
  session,
  terminal,
  vivant,
  occupe,
  onReprendre,
  amorces,
  onCouper,
}: {
  /** L'identifiant de session Claude, qui désigne sa transcription. */
  session: string
  /** La clé du pseudo-terminal où écrire. Vide : on ne peut que lire. */
  terminal: string
  vivant: boolean
  occupe: boolean
  /** Relancer une session morte sur sa propre conversation. */
  onReprendre: () => void
  /** Ce qu'on a envie de lui dire en arrivant, en un clic. */
  amorces: { label: string; texte: string }[]
  /** Tuer le processus. Rien n'est perdu : la transcription reste, et
   *  « Reprendre la conversation » repart de là. */
  onCouper: () => void
}): React.JSX.Element {
  const [tours, setTours] = useState<Tour[] | null>(null)
  const [texte, setTexte] = useState('')
  const [envoye, setEnvoye] = useState(false)
  const defile = useRef<HTMLDivElement>(null)
  const saisie = useRef<HTMLTextAreaElement>(null)
  const dernier = useRef(0)
  // Colle-t-on au bas du fil ? Tant qu'on y est, il suit tout seul ; dès qu'on
  // remonte pour relire, il se tait. Suivre de force arrachait la lecture à
  // chaque nouveau tour, et c'est insupportable sur une session qui travaille.
  const [colle, setColle] = useState(true)
  const [defilable, setDefilable] = useState(false)

  useEffect(() => {
    if (!session) {
      setTours(null)
      return
    }
    dernier.current = 0
    let vif = true
    const lire = (): void => {
      void window.atelier.conversation(session, dernier.current).then((r) => {
        if (!vif || r.tours === null) return
        dernier.current = r.quand
        setTours(r.tours)
      })
    }
    lire()
    const t = setInterval(lire, 1500)
    return () => {
      vif = false
      clearInterval(t)
    }
  }, [session])

  useEffect(() => {
    const d = defile.current
    if (!d) return
    setDefilable(d.scrollHeight - d.clientHeight > 24)
    if (colle) d.scrollTop = d.scrollHeight
  }, [tours, colle, occupe])

  /* Les gestes consécutifs se rangent ensemble : vingt lectures de fichiers
     entre deux phrases forment un bloc qu'on survole, pas vingt interruptions
     de la conversation. */
  const paquets = useMemo(() => {
    type Paquet = { genre: 'gestes'; tours: Tour[] } | { genre: 'dit'; tour: Tour }
    const l: Paquet[] = []
    for (const t of tours ?? []) {
      const geste = t.quoi === 'outil' || t.quoi === 'pensee'
      const q = l.at(-1)
      if (geste && q?.genre === 'gestes') q.tours.push(t)
      else if (geste) l.push({ genre: 'gestes', tours: [t] })
      else l.push({ genre: 'dit', tour: t })
    }
    return l
  }, [tours])

  const envoyer = (quoi?: string): void => {
    const msg = (quoi ?? texte).trim()
    if (msg === '' || terminal === '') return
    window.atelier.sendTerminal(terminal, msg)
    setTexte('')
    setEnvoye(true)
    setColle(true)
    setTimeout(() => setEnvoye(false), 2200)
    saisie.current?.focus()
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      {/* LE FIL */}
      <div className="relative min-h-0 flex-1">
        <div
          ref={defile}
          onScroll={(e) => {
            const d = e.currentTarget
            setColle(d.scrollHeight - d.scrollTop - d.clientHeight < 60)
          }}
          className="h-full w-full overflow-y-auto overscroll-contain"
        >
          <div
            className={cn(
              'mx-auto flex max-w-[780px] flex-col gap-5 px-6 py-6',
              (tours === null || tours.length === 0) && 'h-full justify-center py-0',
            )}
          >
            {tours === null || tours.length === 0 ? (
              <div className="flex flex-col items-center gap-2 text-center">
                <Wrench className="size-5 text-muted-foreground/30" />
                <p className="text-[13px] text-muted-foreground/70">
                  {session === ''
                    ? 'Pas encore de session ici.'
                    : "Je n'ai encore rien dit."}
                </p>
                <p className="max-w-[40ch] text-[12px] text-muted-foreground/50">
                  Tu peux parler le premier.
                </p>
                {/* Les amorces ne vivent QUE sur un fil vide : c'est là qu'on
                    cherche la formule. Au-dessus de la saisie, elles restaient
                    en permanence sous les yeux pour un geste qu'on ne fait
                    qu'une fois, au début. */}
                {vivant && amorces.length > 0 && (
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {amorces.map((a, k) => (
                      <button
                        key={a.label}
                        onClick={() => envoyer(a.texte)}
                        title={a.texte}
                        className={cn(
                          'rounded-full border px-3 py-1.5 text-[12px] transition-colors',
                          k === 0
                            ? 'border-primary/40 bg-primary/10 text-primary hover:bg-primary/15'
                            : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                        )}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              paquets.map((p, i) =>
                p.genre === 'gestes' ? (
                  <Gestes key={i} tours={p.tours} />
                ) : p.tour.quoi === 'humain' ? (
                  /* Toi à droite, en bulle. L'agent en pleine largeur, sans
                     cadre : deux colonnes de bulles grises donnaient un fil où
                     l'on ne voyait plus qui parlait. */
                  <div key={i} className="flex justify-end">
                    <div
                      title={p.tour.quand ? new Date(p.tour.quand).toLocaleString('fr-FR') : undefined}
                      className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-secondary px-4 py-2.5 text-[13.5px] leading-relaxed"
                    >
                      {p.tour.texte}
                    </div>
                  </div>
                ) : p.tour.quoi === 'agent' ? (
                  <div key={i} className="min-w-0">
                    <Issue text={p.tour.texte} agentVersion={0} />
                    {p.tour.quand && (
                      <div className="mt-1 text-[10.5px] text-muted-foreground/40">
                        {heure(p.tour.quand)}
                      </div>
                    )}
                  </div>
                ) : null,
              )
            )}

            {occupe && (
              <div className="flex items-center gap-2 px-1.5 text-[12px] text-primary">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
                </span>
                je travaille…
              </div>
            )}
          </div>
        </div>

        {/* Revenir en bas. Flottant, et absent tant qu'on y est déjà. */}
        <button
          onClick={() => {
            setColle(true)
            const d = defile.current
            if (d) d.scrollTo({ top: d.scrollHeight, behavior: 'smooth' })
          }}
          aria-label="Revenir en bas"
          className={cn(
            'absolute bottom-3 left-1/2 flex size-8 -translate-x-1/2 items-center justify-center rounded-full bg-background/80 text-muted-foreground shadow-sm ring-1 ring-border backdrop-blur transition-all hover:text-foreground',
            (colle || !defilable) && 'pointer-events-none scale-95 opacity-0',
          )}
        >
          <ArrowDown className="size-4" />
        </button>
      </div>

      {/* LA PAROLE */}
      <div className="shrink-0 border-t bg-card/40 px-4 py-3">
        {!vivant ? (
          /* Une session morte ne se cache pas derrière une zone de saisie
             inerte : on dit qu'elle est arrêtée, et on propose de la reprendre
             — elle repart de SA conversation, pas d'un écran vide. */
          <div className="flex items-center gap-3">
            <XCircle className="size-4 shrink-0 text-muted-foreground/60" />
            <span className="flex-1 text-[12.5px] text-muted-foreground">
              La session s&apos;est arrêtée.
            </span>
            <Button size="sm" variant="outline" onClick={onReprendre}>
              Reprendre la conversation
            </Button>
          </div>
        ) : (
          <div className="mx-auto max-w-[780px]">
            <div className="flex items-end gap-2 rounded-xl border bg-background px-3 py-2 focus-within:border-ring/60">
              <textarea
                ref={saisie}
                value={texte}
                onChange={(e) => setTexte(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    envoyer()
                  }
                }}
                rows={1}
                placeholder={
                  occupe
                    ? 'Je travaille — ton message partira à la suite'
                    : 'Écris-moi…'
                }
                className="max-h-40 min-h-[26px] flex-1 resize-none bg-transparent text-[13.5px] leading-relaxed outline-none placeholder:text-muted-foreground/50"
                style={{ height: 'auto' }}
                onInput={(e) => {
                  const t = e.currentTarget
                  t.style.height = 'auto'
                  t.style.height = `${Math.min(t.scrollHeight, 160)}px`
                }}
              />
              <button
                onClick={() => envoyer()}
                disabled={texte.trim() === '' || terminal === ''}
                aria-label="Envoyer"
                className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-opacity disabled:opacity-25"
              >
                <ArrowUp className="size-4" />
              </button>
            </div>
            <div className="mt-1.5 flex items-center gap-3 px-1 text-[11px] text-muted-foreground/50">
              <span>
                <kbd className="font-sans">Entrée</kbd> envoie ·{' '}
                <kbd className="font-sans">Maj+Entrée</kbd> va à la ligne
              </span>
              <span className="flex-1" />
              {envoye && <span className="text-primary">envoyé</span>}
              {/* Deux gestes distincts, et la distinction compte : interrompre
                  coupe ce qui est en cours et la session reste là ; couper tue
                  le processus. Rien n'est perdu dans les deux cas — la
                  transcription est sur le disque, et on repart de là. */}
              {occupe && (
                <button
                  onClick={() => terminal && window.atelier.interruptTerminal(terminal)}
                  className="transition-colors hover:text-foreground"
                >
                  interrompre
                </button>
              )}
              <button
                onClick={onCouper}
                title="Tuer le processus. La conversation reste, on peut la reprendre."
                className="transition-colors hover:text-destructive"
              >
                couper la session
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
