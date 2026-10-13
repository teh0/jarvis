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
import type { ThreadEvent, EventKind } from '../../shared/thread'
import type { SessionPhase } from '../../shared/entities'
import { structureChapters, type SubagentCard, type Chapter, type Highlight, type Role } from '../../shared/readable'
import { formatDuration, formatTokens } from '../../shared/format'
import { t } from '../../shared/i18n'
import { StateIcon, type StateName } from '@/components/design/state'
import { LiveFeed, PhaseStrip, PHASES, phaseOf, useNow, type RouteVerdict } from './AgentsAtWork'
import { SessionHud } from './SessionHud'

/**
 * A session's readable view: the same session as its terminal, in plain words,
 * laid out like the steps of a GitHub Actions job. One stage (one skill) per
 * collapsible row — its state, its plain name, its technical name, its duration;
 * the one working or waiting on you is open by default, the others collapsed.
 * Inside, the subagents as compact rows, expandable down to their actions.
 *
 * It comes from Claude Code transcripts, not from the workflow: it works with
 * any of them. The workflow sheet only brings labels and markers.
 */

/** Each event kind's icon, in the detail. No emoji: the Lucide set. */
const EVENT_ICONS: Partial<Record<EventKind, LucideIcon>> = {
  skill: ChevronsRight,
  launched: Play,
  finished: Square,
  bash: SquareTerminal,
  wrote: Pencil,
  commit: GitCommitHorizontal,
  question: MessageCircleQuestion,
  marker: Signpost,
  answer: CornerDownRight,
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

const ROLES: Record<Role, string> = {
  implementation: t('readableView.role.implementation'),
  review: t('readableView.role.review'),
  other: t('readableView.role.other'),
}

/** A chevron that turns a quarter when the row is open. */
function Chevron({ open, hidden }: { open: boolean; hidden?: boolean }): React.JSX.Element {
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

/** The detail: one line per event — the time, its icon, its text. */
function EventLines({ events }: { events: ThreadEvent[] }): React.JSX.Element {
  return (
    <div className="py-1 font-mono text-note">
      {events.map((l, i) => {
        const I = EVENT_ICONS[l.kind]
        return (
          <div
            key={i}
            className={cn(
              'flex gap-2.5 py-[3px] leading-4',
              l.kind === 'text' && 'font-sans text-muted-foreground',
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

/** A row that expands: a label, and its content below, indented. */
function Collapsible({
  label,
  children,
  className,
}: {
  label: React.ReactNode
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
        <Chevron open={open} />
        {label}
      </button>
      {open && <div className="pl-[30px] pr-2">{children}</div>}
    </div>
  )
}

/** A subagent's state: working, done, or cut off. */
const cardState = (c: SubagentCard): StateName => (c.endedAt === null ? 'active' : c.status ? 'stopped' : 'done')

/** A subagent on one row with its summary below; its actions on click. */
function AgentLine({ card }: { card: SubagentCard }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const state = cardState(card)
  const d = card.duration ?? (card.endedAt === null ? elapsed(card.startedAt, null) : null)
  const summary: React.ReactNode[] = []
  if (card.files.length > 0) summary.push(t('readableView.files', { count: card.files.length }))
  if (card.tests === 'ok') summary.push(t('readableView.testsPassed'))
  else if (card.tests === 'neutre') summary.push(t('readableView.testsRun'))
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
          <Chevron open={open} hidden={!expandable} />
        </span>
        <span className="flex h-5 items-center">
          <StateIcon state={state} muted />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex h-5 min-w-0 items-center gap-2 text-ui">
            <span className="shrink-0 font-medium">{ROLES[card.role]}</span>
            <span className="shrink-0 font-mono text-note text-muted-foreground">{card.name}</span>
            {card.model && <span className="shrink-0 text-note text-muted-foreground">{card.model}</span>}
            {/* Its task, unless it only repeats its role (« Relecture »). */}
            <span className="min-w-0 flex-1 truncate text-muted-foreground" title={card.description}>
              {card.description.trim().toLowerCase() === ROLES[card.role].toLowerCase() ? '' : card.description}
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
          {card.tokens !== null && <span title={t('readableView.tokensUsed')}>{t('readableView.tokens', { tokens: formatTokens(card.tokens) })}</span>}
          {d !== null && <span className="w-16 text-right">{formatDuration(d)}</span>}
        </span>
      </button>
      {/* At work: what it does this very second, on its own row. */}
      {state === 'active' && !open && <LiveFeed events={card.recent} className="pb-1.5 pl-[52px] pr-2" />}
      {open && (
        <div className="pl-[52px] pr-2">
          <EventLines events={card.actions} />
        </div>
      )}
    </div>
  )
}

/** A plain row: an icon from the set, a text, a grey complement. */
function FactLine({
  icon,
  children,
  title,
}: {
  icon: React.ReactNode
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

/** What surfaces from a stage without expanding it. */
function FactItem({ f }: { f: Highlight }): React.JSX.Element {
  if (f.kind === 'card') return <AgentLine card={f.card} />
  if (f.kind === 'question')
    return (
      <FactLine
        icon={
          f.answer ? (
            <MessageCircleQuestion className="size-3.5 text-trait" aria-label={t('readableView.question')} />
          ) : (
            <StateIcon state="waitingOnYou" muted />
          )
        }
      >
        <span>{f.text}</span>
        {f.answer ? (
          <span className="text-muted-foreground"> — {f.answer}</span>
        ) : (
          <span className="text-muted-foreground"> — {t('readableView.noAnswer')}</span>
        )}
      </FactLine>
    )
  if (f.kind === 'verification') {
    if (f.n === 0)
      return (
        <FactLine icon={<ListChecks className="size-3.5 text-trait" aria-label={t('readableView.verificationPlanLabel')} />}>
          <span>{t('readableView.verificationPlan')}</span>
          <span className="text-muted-foreground"> · {t('readableView.steps', { count: f.stepCount })}</span>
        </FactLine>
      )
    const e = DEMO_STEP_STATES[f.status] ?? DEMO_STEP_STATES.ok
    return (
      <FactLine icon={<StateIcon state={e.state} muted />} title={e.label}>
        <span>{t('readableView.step', { n: f.n, state: e.label })}</span>
        {f.text && <span className="text-muted-foreground"> — {f.text}</span>}
      </FactLine>
    )
  }
  if (f.kind === 'commit')
    return (
      <FactLine icon={<GitCommitHorizontal className="size-3.5 text-trait" aria-label={t('readableView.commit')} />}>
        <span className="font-mono text-note">{f.hash}</span>
        <span className="text-muted-foreground"> {f.text.slice(f.hash.length).trim()}</span>
      </FactLine>
    )
  const fileName = f.path.split('/').pop() ?? f.path
  return (
    <FactLine icon={<FileText className="size-3.5 text-trait" aria-label={t('readableView.documentLabel')} />} title={f.path}>
      <span>{f.label || t('readableView.document')}</span>
      <span className="text-muted-foreground">
        {' · '}
        {f.taskCount ? t('readableView.tasks', { count: f.taskCount }) : <span className="font-mono text-note">{fileName}</span>}
      </span>
    </FactLine>
  )
}

/** A demo step's outcome, in the states' vocabulary. */
const DEMO_STEP_STATES: Record<string, { state: StateName; label: string }> = {
  ok: { state: 'done', label: t('readableView.stepState.ok') },
  echec: { state: 'error', label: t('readableView.stepState.failed') },
  bloque: { state: 'waitingOnYou', label: t('readableView.stepState.blocked') },
}

/** Decisions made alone: shown up to two, grouped beyond that. */
function Decisions({ decisions }: { decisions: ThreadEvent[] }): React.JSX.Element | null {
  if (decisions.length === 0) return null
  const rows = decisions.map((d, i) => (
    <FactLine key={i} icon={<Signpost className="size-3.5 text-trait" aria-label={t('readableView.decision')} />} title={d.label || undefined}>
      {d.text}
    </FactLine>
  ))
  if (decisions.length <= 2) return <>{rows}</>
  return (
    <Collapsible label={t('readableView.decisions', { count: decisions.length })}>
      <div className="-ml-[30px]">{rows}</div>
    </Collapsible>
  )
}

/** A stage's state: working, waiting on you (unanswered question), or done. */
function stageState(c: Chapter): StateName {
  if (c.highlights.some((f) => f.kind === 'question' && f.answer === null) && !c.highlights.some((f) => f.kind === 'card' && f.card.endedAt === null))
    return c.inProgress ? 'waitingOnYou' : 'done'
  return c.inProgress ? 'active' : 'done'
}

/** A stage: a 32 px collapsible row, and its content indented. */
function StageRow({
  c,
  isLast,
  working,
  open,
  toggle,
}: {
  c: Chapter
  isLast: boolean
  working: boolean
  open: boolean
  toggle: () => void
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
        <Chevron open={open} hidden={empty} />
        <StateIcon state={state} muted />
        <span className="shrink-0 text-ui font-medium">{c.label}</span>
        {c.skill && <span className="min-w-0 truncate font-mono text-note text-muted-foreground">{c.skill}</span>}
        <span className="flex-1" />
        <span className="shrink-0 font-mono text-note tabular-nums text-muted-foreground" title={`${clockTime(c.startedAt)} → ${c.inProgress ? '…' : clockTime(c.endedAt)}`}>
          {d !== null ? formatDuration(d) : ''}
        </span>
      </button>
      {open && !empty && <StageBody c={c} isLast={isLast} working={working} className="pb-2 pl-[22px] pr-1" />}
    </section>
  )
}

/** What a stage holds: its subagents, questions, documents, decisions, and the session's own moves. */
function StageBody({ c, isLast, working, className }: { c: Chapter; isLast: boolean; working: boolean; className?: string }): React.JSX.Element {
  const agentAtWork = c.highlights.some((f) => f.kind === 'card' && f.card.endedAt === null)
  return (
    <div className={className}>
      {c.highlights.map((f, i) => (
        <FactItem key={i} f={f} />
      ))}
      <Decisions decisions={c.decisions} />
      {/* The session working itself: its last moves, live. */}
      {isLast && working && !agentAtWork && c.recent.length > 0 && <LiveFeed events={c.recent} className="px-2 py-1.5 pl-[30px]" />}
      {c.actions.length > 0 && (
        <Collapsible label={t('readableView.actions', { count: c.actions.length })}>
          <EventLines events={c.actions} />
        </Collapsible>
      )}
    </div>
  )
}

/** The step skills of a ticket session, and the phase each one opens. */
const TICKET_STAGE_LABELS: Record<string, string> = {
  plan: 'Plan',
  implement: 'Code',
  review: 'Relecture',
  'foundation-update': 'Fondation',
  demo: 'Démo',
}

export default function ReadableView({
  ticket,
  phase,
  working,
}: {
  ticket: string
  phase: SessionPhase
  /** the main session is mid-turn */
  working: boolean
}): React.JSX.Element {
  const [events, setEvents] = useState<ThreadEvent[]>([])
  const [stageLabels, setStageLabels] = useState<Record<string, string>>({})
  const [subagentStages, setSubagentStages] = useState<Record<string, string>>({})
  // What was opened or closed by hand wins over the rule (the active one
  // open, the others collapsed), for as long as the screen stays open.
  const [manualOpen, setManualOpen] = useState<Record<string, boolean>>({})
  const scroller = useRef<HTMLDivElement>(null)
  // Stuck to the bottom until you scroll up to read: we follow the session
  // without yanking away someone reading further up.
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
        const sub = r.subagentStages ?? {}
        setSubagentStages((e) => (JSON.stringify(e) === JSON.stringify(sub) ? e : sub))
        if (r.generation !== generation) {
          // The thread restarted from zero (rewritten, or another session):
          // reread everything from the start on the next poll.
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

  // A ticket session's step skills name its phases, even when Jarvis gives no labels (the
  // route's stages already carry their own; a ticket carried by jarvis:ticket has none).
  const labels = useMemo(
    () => (phase === 'ticket' ? { ...TICKET_STAGE_LABELS, ...stageLabels } : stageLabels),
    [phase, stageLabels],
  )
  const chapters = useMemo(
    () =>
      structureChapters(events, {
        stageLabels: labels,
        subagentStages,
        orchestrators: phase === 'ticket' ? ['jarvis:ticket'] : [],
        busy: working,
      }),
    [events, labels, subagentStages, phase, working],
  )

  // The ticket session (decision 021): its phases' strip, and its agents at work.
  const isTicket = phase === 'ticket'
  const [verdicts, setVerdicts] = useState<RouteVerdict[]>([])
  useEffect(() => {
    if (!isTicket || typeof window.atelier.routeVerdicts !== 'function') return
    const read = (): void =>
      void window.atelier.routeVerdicts(ticket).then((l) => setVerdicts(l.filter((v) => v.verdict !== 'started')))
    read()
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [ticket, isTicket])
  const now = useNow(chapters.some((c) => c.inProgress))
  // The phase shown below the strip: the one chosen, otherwise the one at work, otherwise the last.
  const [chosenPhase, setChosenPhase] = useState<string | null>(null)
  const livePhase = chapters.length > 0 ? phaseOf(chapters, chapters.at(-1)!) : PHASES[0].label
  const shownPhase = chosenPhase ?? livePhase
  const phaseChapters = chapters.filter((c) => phaseOf(chapters, c) === shownPhase)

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
      {isTicket && (
        <div className="sticky top-0 z-10">
          <SessionHud ticket={ticket} />
          <PhaseStrip
            chapters={chapters}
            verdicts={verdicts}
            now={now}
            selected={shownPhase}
            onSelect={(l) => setChosenPhase(l === livePhase ? null : l)}
          />
        </div>
      )}
      {isTicket && (
        <div className="py-1">
          {phaseChapters.length === 0 && <p className="px-4 py-3 text-ui text-muted-foreground">{t('readableView.empty')}</p>}
          {phaseChapters.map((c, i) => (
            <div key={c.key}>
              {/* A phase run again (a review's send-back, a red check): each passage, apart. */}
              {phaseChapters.length > 1 && (
                <div className="flex h-7 items-center gap-2 px-4 text-note text-muted-foreground">
                  <span>{t('agentsAtWork.passage', { n: i + 1 })}</span>
                  {c.skill && <span className="font-mono">{c.skill}</span>}
                </div>
              )}
              <StageBody c={c} isLast={c === chapters.at(-1)} working={working} className="px-1" />
            </div>
          ))}
        </div>
      )}
      {isTicket ? null : chapters.length === 0 ? (
        <p className="px-4 py-3 text-ui text-muted-foreground">
          {t('readableView.empty')}
        </p>
      ) : (
        <div>
          {chapters.map((c, i) => {
            const state = stageState(c)
            const openByDefault = state === 'active' || state === 'waitingOnYou'
            const open = manualOpen[c.key] ?? openByDefault
            return (
              <StageRow
                key={c.key}
                c={c}
                isLast={i === chapters.length - 1}
                working={working}
                open={open}
                toggle={() => setManualOpen((m) => ({ ...m, [c.key]: !open }))}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
