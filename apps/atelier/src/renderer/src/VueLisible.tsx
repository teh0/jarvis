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
import type { ThreadEvent, EventKind } from '../../shared/fil'
import type { SessionPhase } from '../../shared/entities'
import { structureChapters, type SubagentCard, type Chapter, type Highlight, type Role } from '../../shared/lisible'
import { formatDuration, formatTokens } from '../../shared/format'
import { StateIcon, type StateName } from '@/components/langage/etat'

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
const EVENT_ICONS: Partial<Record<EventKind, LucideIcon>> = {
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

const clockTime = (iso: string | null): string => {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

const elapsed = (start: string, end: string | null): number | null => {
  const a = Date.parse(start)
  const b = end ? Date.parse(end) : Date.now()
  return Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, b - a) : null
}

const plural = (n: number, word: string): string => `${n} ${word}${n > 1 ? 's' : ''}`

const ROLES: Record<Role, string> = { implementation: 'Implémentation', relecture: 'Relecture', autre: 'Sous-agent' }

/** Un chevron qui tourne d'un quart quand la ligne est ouverte. */
function Chevron({ ouvert: open, cache: hidden }: { ouvert: boolean; cache?: boolean }): React.JSX.Element {
  return (
    <ChevronRight
      aria-hidden
      className={cn(
        'size-3.5 shrink-0 text-trait transition-transform',
        open && 'rotate-90',
        hidden && 'invisible',
      )}
    />
  )
}

/** Le détail : une ligne par événement — l'heure, son icône, son texte. */
function EventLines({ evenements: events }: { evenements: ThreadEvent[] }): React.JSX.Element {
  return (
    <div className="py-1 font-mono text-note">
      {events.map((l, i) => {
        const I = EVENT_ICONS[l.kind]
        return (
          <div
            key={i}
            className={cn(
              'flex gap-2.5 py-[3px] leading-4',
              l.kind === 'texte' && 'font-sans text-muted-foreground',
            )}
          >
            <span className="w-10 shrink-0 text-muted-foreground" title={l.at}>
              {clockTime(l.at)}
            </span>
            <span className="flex w-3.5 shrink-0 justify-center pt-px">
              {I && <I className="size-3 text-trait" aria-hidden />}
            </span>
            <span className="min-w-0 flex-1 break-words">{l.text}</span>
          </div>
        )
      })}
    </div>
  )
}

/** Une ligne qui se déplie : un libellé, et son contenu dessous, en retrait. */
function Collapsible({
  libelle: label,
  children,
  className,
}: {
  libelle: React.ReactNode
  children: React.ReactNode
  className?: string
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <div className={className}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex h-7 w-full items-center gap-2 rounded px-2 text-left text-note text-muted-foreground hover:bg-accent/60 hover:text-foreground"
      >
        <Chevron ouvert={open} />
        {label}
      </button>
      {open && <div className="pl-[30px] pr-2">{children}</div>}
    </div>
  )
}

/** L'état d'un sous-agent : il travaille, il a fini, ou il a été coupé. */
const cardState = (c: SubagentCard): StateName => (c.endedAt === null ? 'actif' : c.status ? 'arrete' : 'fini')

/** Un sous-agent en une ligne et son résumé dessous ; ses actions au clic. */
function AgentLine({ carte: card }: { carte: SubagentCard }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const state = cardState(card)
  const d = card.duration ?? (card.endedAt === null ? elapsed(card.startedAt, null) : null)
  const summary: React.ReactNode[] = []
  if (card.files.length > 0) summary.push(plural(card.files.length, 'fichier'))
  if (card.tests === 'ok') summary.push('tests passés')
  else if (card.tests === 'neutre') summary.push('tests lancés')
  for (const h of card.commits)
    summary.push(
      <span key={h} className="font-mono">
        {h}
      </span>,
    )
  if (card.status) summary.push(card.status)
  const expandable = card.actions.length > 0
  return (
    <div>
      <button
        onClick={() => expandable && setOpen((o) => !o)}
        aria-expanded={expandable ? open : undefined}
        className={cn(
          'flex w-full items-start gap-2 rounded px-2 py-1.5 text-left',
          expandable && 'hover:bg-accent/60',
        )}
      >
        <span className="flex h-5 items-center">
          <Chevron ouvert={open} cache={!expandable} />
        </span>
        <span className="flex h-5 items-center">
          <StateIcon state={state} muted />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex h-5 min-w-0 items-center gap-2 text-ui">
            <span className="shrink-0 font-medium">{ROLES[card.role]}</span>
            <span className="shrink-0 font-mono text-note text-muted-foreground">{card.name}</span>
            {card.model && <span className="shrink-0 text-note text-muted-foreground">{card.model}</span>}
            <span className="min-w-0 flex-1 truncate text-muted-foreground" title={card.description}>
              {card.description}
            </span>
          </span>
          {summary.length > 0 && (
            <span className="flex flex-wrap items-center gap-x-1.5 text-note text-muted-foreground">
              {summary.map((r, i) => (
                <span key={i} className="flex items-center gap-1.5">
                  {i > 0 && <span aria-hidden>·</span>}
                  {r}
                </span>
              ))}
            </span>
          )}
        </span>
        <span className="flex h-5 shrink-0 items-center gap-3 font-mono text-note tabular-nums text-muted-foreground">
          {card.tokens !== null && <span title="jetons consommés">{formatTokens(card.tokens)} jetons</span>}
          {d !== null && <span className="w-16 text-right">{formatDuration(d)}</span>}
        </span>
      </button>
      {open && (
        <div className="pl-[52px] pr-2">
          <EventLines evenements={card.actions} />
        </div>
      )}
    </div>
  )
}

/** Une ligne sobre : une icône du jeu, un texte, un complément gris. */
function FactLine({
  icone: icon,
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
      <span className="flex h-5 w-3.5 shrink-0 items-center justify-center">{icon}</span>
      <span className="min-w-0 flex-1 leading-5">{children}</span>
    </div>
  )
}

/** Ce qui remonte d'une étape sans déplier. */
function FactItem({ f }: { f: Highlight }): React.JSX.Element {
  if (f.kind === 'carte') return <AgentLine carte={f.card} />
  if (f.kind === 'question')
    return (
      <FactLine
        icone={
          f.answer ? (
            <MessageCircleQuestion className="size-3.5 text-trait" aria-label="question" />
          ) : (
            <StateIcon state="t_attend" muted />
          )
        }
      >
        <span>{f.text}</span>
        {f.answer ? (
          <span className="text-muted-foreground"> — {f.answer}</span>
        ) : (
          <span className="text-muted-foreground"> — sans réponse</span>
        )}
      </FactLine>
    )
  if (f.kind === 'verification') {
    if (f.n === 0)
      return (
        <FactLine icone={<ListChecks className="size-3.5 text-trait" aria-label="plan de vérification" />}>
          <span>Plan de vérification</span>
          <span className="text-muted-foreground"> · {plural(f.stepCount, 'étape')}</span>
        </FactLine>
      )
    const e = DEMO_STEP_STATES[f.status] ?? DEMO_STEP_STATES.ok
    return (
      <FactLine icone={<StateIcon state={e.state} muted />} title={e.label}>
        <span>
          Étape {f.n} · {e.label}
        </span>
        {f.text && <span className="text-muted-foreground"> — {f.text}</span>}
      </FactLine>
    )
  }
  if (f.kind === 'commit')
    return (
      <FactLine icone={<GitCommitHorizontal className="size-3.5 text-trait" aria-label="commit" />}>
        <span className="font-mono text-note">{f.hash}</span>
        <span className="text-muted-foreground"> {f.text.slice(f.hash.length).trim()}</span>
      </FactLine>
    )
  const fileName = f.path.split('/').pop() ?? f.path
  return (
    <FactLine icone={<FileText className="size-3.5 text-trait" aria-label="document" />} title={f.path}>
      <span>{f.label || 'Document'}</span>
      <span className="text-muted-foreground">
        {' · '}
        {f.taskCount ? plural(f.taskCount, 'tâche') : <span className="font-mono text-note">{fileName}</span>}
      </span>
    </FactLine>
  )
}

/** L'issue d'une étape de démo, dans le vocabulaire des états. */
const DEMO_STEP_STATES: Record<string, { state: StateName; label: string }> = {
  ok: { state: 'fini', label: 'vérifiée' },
  echec: { state: 'erreur', label: 'échec' },
  bloque: { state: 't_attend', label: 'bloquée' },
}

/** Les décisions prises seul : visibles jusqu'à deux, regroupées au-delà. */
function Decisions({ decisions }: { decisions: ThreadEvent[] }): React.JSX.Element | null {
  if (decisions.length === 0) return null
  const rows = decisions.map((d, i) => (
    <FactLine key={i} icone={<Signpost className="size-3.5 text-trait" aria-label="décision" />} title={d.label || undefined}>
      {d.text}
    </FactLine>
  ))
  if (decisions.length <= 2) return <>{rows}</>
  return (
    <Collapsible libelle={`${decisions.length} décisions prises seul`}>
      <div className="-ml-[30px]">{rows}</div>
    </Collapsible>
  )
}

/** L'état d'une étape : elle travaille, elle t'attend (question sans réponse), ou elle est faite. */
function stageState(c: Chapter): StateName {
  if (c.highlights.some((f) => f.kind === 'question' && f.answer === null) && !c.highlights.some((f) => f.kind === 'carte' && f.card.endedAt === null))
    return c.inProgress ? 't_attend' : 'fini'
  return c.inProgress ? 'actif' : 'fini'
}

/** Une étape : une ligne repliable de 32 px, et son contenu en retrait. */
function StageRow({
  c,
  dernier: isLast,
  travaille: working,
  ouvert: open,
  basculer: toggle,
}: {
  c: Chapter
  dernier: boolean
  travaille: boolean
  ouvert: boolean
  basculer: () => void
}): React.JSX.Element {
  const state = stageState(c)
  const d = elapsed(c.startedAt, c.inProgress ? null : c.endedAt)
  const empty =
    c.highlights.length === 0 && c.decisions.length === 0 && c.actions.length === 0 && !c.lastText
  return (
    <section className="border-b border-border/60 last:border-b-0">
      <button
        onClick={toggle}
        aria-expanded={open}
        disabled={empty}
        className="flex h-8 w-full items-center gap-2 px-3 text-left hover:bg-accent/60 disabled:hover:bg-transparent"
      >
        <Chevron ouvert={open} cache={empty} />
        <StateIcon state={state} muted />
        <span className="shrink-0 text-ui font-medium">{c.label}</span>
        {c.skill && <span className="min-w-0 truncate font-mono text-note text-muted-foreground">{c.skill}</span>}
        <span className="flex-1" />
        <span className="shrink-0 font-mono text-note tabular-nums text-muted-foreground" title={`${clockTime(c.startedAt)} → ${c.inProgress ? '…' : clockTime(c.endedAt)}`}>
          {d !== null ? formatDuration(d) : ''}
        </span>
      </button>
      {open && !empty && (
        <div className="pb-2 pl-[22px] pr-1">
          {c.highlights.map((f, i) => (
            <FactItem key={i} f={f} />
          ))}
          <Decisions decisions={c.decisions} />
          {isLast && working && c.lastText && (
            <FactLine icone={<span className="size-1 rounded-full bg-muted-foreground" />}>
              <span className="text-muted-foreground">{c.lastText}</span>
            </FactLine>
          )}
          {c.actions.length > 0 && (
            <Collapsible libelle={plural(c.actions.length, 'action')}>
              <EventLines evenements={c.actions} />
            </Collapsible>
          )}
        </div>
      )}
    </section>
  )
}

export default function ReadableView({
  ticket,
  phase,
  travaille: working,
}: {
  ticket: string
  phase: SessionPhase
  /** la session principale est en plein tour */
  travaille: boolean
}): React.JSX.Element {
  const [events, setEvents] = useState<ThreadEvent[]>([])
  const [stageLabels, setStageLabels] = useState<Record<string, string>>({})
  // Ce qu'on a ouvert ou fermé à la main l'emporte sur la règle (l'active
  // ouverte, les autres repliées), le temps que l'écran reste ouvert.
  const [manualOpen, setManualOpen] = useState<Record<string, boolean>>({})
  const scroller = useRef<HTMLDivElement>(null)
  // Collé en bas tant qu'on n'est pas remonté lire : on suit la session, sans
  // arracher la lecture de quelqu'un qui regarde plus haut.
  const stuckToBottom = useRef(true)

  useEffect(() => {
    let alive = true
    let generation = ''
    let received = 0
    setEvents([])
    const poll = (): void => {
      void window.atelier.readThread(ticket, received, phase).then((r) => {
        if (!alive) return
        setStageLabels((e) => (JSON.stringify(e) === JSON.stringify(r.stages) ? e : r.stages))
        if (r.generation !== generation) {
          // Le fil est reparti de zéro (réécrit, ou une autre session) : on
          // relit tout depuis le début au prochain passage.
          const fresh = generation === '' && received === 0
          generation = r.generation
          if (!fresh) {
            received = 0
            setEvents([])
            return
          }
        }
        received = r.total
        if (r.events.length > 0) setEvents((l) => [...l, ...r.events])
      })
    }
    poll()
    const t = setInterval(poll, 1500)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [ticket, phase])

  const chapters = useMemo(() => structureChapters(events, { stageLabels: stageLabels, busy: working }), [events, stageLabels, working])

  useLayoutEffect(() => {
    const z = scroller.current
    if (z && stuckToBottom.current) z.scrollTop = z.scrollHeight
  }, [events.length, working])

  return (
    <div
      ref={scroller}
      onScroll={(e) => {
        const z = e.currentTarget
        stuckToBottom.current = z.scrollHeight - z.scrollTop - z.clientHeight < 24
      }}
      className="h-full overflow-y-auto bg-surface-panneau"
    >
      {chapters.length === 0 ? (
        <p className="px-4 py-3 text-ui text-muted-foreground">
          Rien pour l’instant : cette vue se remplit quand la session travaille.
        </p>
      ) : (
        <div>
          {chapters.map((c, i) => {
            const state = stageState(c)
            const openByDefault = state === 'actif' || state === 't_attend'
            const open = manualOpen[c.key] ?? openByDefault
            return (
              <StageRow
                key={c.key}
                c={c}
                dernier={i === chapters.length - 1}
                travaille={working}
                ouvert={open}
                basculer={() => setManualOpen((m) => ({ ...m, [c.key]: !open }))}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
