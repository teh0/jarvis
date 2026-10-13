import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Boxes,
  Bug,
  CheckSquare,
  Diamond,
  Eye,
  FilePen,
  FileText,
  Flag,
  FlaskConical,
  GitCommitHorizontal,
  Globe,
  Hammer,
  KeyRound,
  Landmark,
  ListChecks,
  Map as MapIcon,
  MessageCircleQuestion,
  MessageSquareReply,
  Play,
  Scale,
  Search,
  Smartphone,
  Sparkles,
  SquareTerminal,
  Ticket,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { formatDuration, formatTokens } from '../../shared/format'
import { t } from '../../shared/i18n'
import type { ThreadEvent } from '../../shared/thread'
import type { Chapter, SubagentCard } from '../../shared/readable'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { RelativeTime } from '@/components/design/misc'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { PHASES, phaseOf } from './AgentsAtWork'
import { dollars, useContextWindow, useSessionUsage } from './SessionUsage'

/*
 * A ticket session's tab, read like a game screen (Dofus): the character — its life (the context
 * window), its points, its spells, its experience (the ticket's progress) —, the quest map (the
 * phases), the party (the fresh subagents) and the quest log (what happened that matters). Every
 * part answers a question a dev asks; the raw commands are one click away.
 */

type Top = Awaited<ReturnType<Window['atelier']['ticketSpells']>>

function useTop(ticket: string): Top | null {
  const [top, setTop] = useState<Top | null>(null)
  useEffect(() => {
    let alive = true
    const read = (): void => void window.atelier.ticketSpells(ticket).then((r) => alive && setTop(r))
    read()
    const timer = setInterval(read, 2000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [ticket])
  return top
}

export function QuestView({
  ticket,
  chapters,
  events,
  now,
}: {
  ticket: string
  chapters: Chapter[]
  events: ThreadEvent[]
  now: number
}): React.JSX.Element {
  const top = useTop(ticket)
  const [phase, setPhase] = useState<string | null>(null)
  const [everything, setEverything] = useState(false)
  const cards = useMemo(
    () => chapters.flatMap((c) => c.highlights.flatMap((h) => (h.kind === 'card' ? [{ card: h.card, phase: phaseOf(chapters, c) }] : []))),
    [chapters],
  )

  // Laid out like a game screen: the phases on top, the log fills the rest, the HUD is docked at
  // the bottom — the spells, then the tokens left.
  return (
    <div className="flex h-full flex-col">
      <QuestMap chapters={chapters} now={now} selected={phase} onSelect={(p) => setPhase((x) => (x === p ? null : p))} />
      <Status top={top} />
      <QuestLog
        events={events}
        chapters={chapters}
        phase={phase}
        everything={everything}
        onEverything={() => setEverything((x) => !x)}
      />
      <Party cards={cards.filter((x) => !phase || x.phase === phase).map((x) => x.card)} />
      <section className="border-t bg-surface-cadre px-4 py-2">
        <SpellGrid used={top?.used ?? {}} skills={top?.skills ?? []} />
      </section>
      <Tokens top={top} />
    </div>
  )
}

// ── The character ───────────────────────────────────────────────────────────

const LIFE: Record<string, StateName> = { working: 'active', to_test: 'done', waiting: 'waitingOnYou', ready: 'done' }

/** What the session says of itself, in grey: the ticket's header and banner say it in colour. */
function Status({ top }: { top: Top | null }): React.JSX.Element | null {
  if (!top?.life?.note) return null
  return (
    <div className="flex min-w-0 items-center gap-2 border-b px-4 py-2 text-ui">
      <StateLabel state={LIFE[top.life.state] ?? 'pending'} label={t(`sessionHud.life.${top.life.state || 'working'}` as 'sessionHud.life.working')} muted />
      <span className="min-w-0 flex-1 truncate text-muted-foreground" title={top.life.note}>
        {top.life.note}
      </span>
      {top.life.at && <RelativeTime date={top.life.at} />}
    </div>
  )
}

/** The bottom of the HUD: the tokens left in the context window, then what the session spent. */
function Tokens({ top }: { top: Top | null }): React.JSX.Element | null {
  const c = useContextWindow(top?.session ?? '')
  const usage = useSessionUsage(top?.session ?? '')
  if (!c || c.windowSize <= 0) return null
  const used = c.baseline + c.conversation
  const left = Math.max(0, 1 - used / c.windowSize)
  return (
    <section className="flex flex-col gap-1 border-t bg-surface-cadre px-4 pt-1.5 pb-2.5">
      <LifeGauge left={left} free={formatTokens(Math.max(0, c.windowSize - used))} size={formatTokens(c.windowSize)} />
      <span className="self-end font-mono text-micro tabular-nums text-muted-foreground">
        {usage ? t('quest.spent', { total: formatTokens(usage.total) }) : ''}
        {c.cost > 0 ? ` · ${dollars(c.cost)}` : ''}
      </span>
    </section>
  )
}

/**
 * The life gauge (PV): what's left of the context window, draining as the session reads and writes.
 * Amber in its last quarter: compaction is near, the session will forget the detail.
 */
function LifeGauge({ left, free, size }: { left: number; free: string; size: string }): React.JSX.Element {
  const low = left < 0.25
  return (
    <div className="flex items-center gap-2" title={t('quest.heartTitle', { left: free, size })}>
      <span className={cn('font-mono text-note font-semibold', low ? 'text-etat-attention-texte' : 'text-foreground')}>{t('quest.gauge')}</span>
      <div className="relative h-4 flex-1 overflow-hidden rounded-sm border bg-muted-foreground/10">
        <div
          className={cn('h-full transition-[width] duration-700', low ? 'bg-etat-attention' : 'bg-foreground/55')}
          style={{ width: `${left * 100}%` }}
        />
        {/* Quarter ticks, like a game's life bar. */}
        {[25, 50, 75].map((x) => (
          <span key={x} className="absolute inset-y-0 w-px bg-background/40" style={{ left: `${x}%` }} aria-hidden />
        ))}
      </div>
      <span className={cn('shrink-0 font-mono text-note tabular-nums', low ? 'text-etat-attention-texte' : 'text-muted-foreground')}>
        {free} / {size}
      </span>
    </div>
  )
}

// ── The spells ──────────────────────────────────────────────────────────────

const SKILL_SPELLS: { id: string; Icon: LucideIcon }[] = [
  { id: 'plan', Icon: MapIcon },
  { id: 'implement', Icon: Hammer },
  { id: 'tdd', Icon: FlaskConical },
  { id: 'debug', Icon: Bug },
  { id: 'review', Icon: Eye },
  { id: 'foundation-update', Icon: Landmark },
  { id: 'demo', Icon: Play },
  { id: 'simulator', Icon: Smartphone },
  { id: 'domain-modeling', Icon: BookOpen },
  { id: 'codebase-design', Icon: Boxes },
]
const TOOL_SPELLS: { id: string; Icon: LucideIcon }[] = [
  { id: 'Agent', Icon: Users },
  { id: 'Bash', Icon: SquareTerminal },
  { id: 'Read', Icon: FileText },
  { id: 'Edit', Icon: FilePen },
  { id: 'Grep', Icon: Search },
  { id: 'ticket_state', Icon: Flag },
  { id: 'ticket_write', Icon: Ticket },
  { id: 'demo_plan', Icon: ListChecks },
  { id: 'demo_step', Icon: CheckSquare },
  { id: 'ask', Icon: MessageCircleQuestion },
  { id: 'secret_request', Icon: KeyRound },
  { id: 'device', Icon: Smartphone },
  { id: 'preview', Icon: Globe },
]
const ALIASES: Record<string, string> = {
  Write: 'Edit',
  MultiEdit: 'Edit',
  Glob: 'Grep',
  secret_set: 'secret_request',
  secret_list: 'secret_request',
  plan_write: 'ticket_write',
  ticket_read: 'ticket_write',
}
const FRESH_MS = 6000

function SpellGrid({ used, skills }: { used: Top['used']; skills: Top['skills'] }): React.JSX.Element {
  const merged: Record<string, { count: number; last: string }> = {}
  for (const [name, s] of Object.entries(used)) {
    const id = name.startsWith('skill:') ? name : (ALIASES[name] ?? name)
    const x = merged[id]
    merged[id] = { count: (x?.count ?? 0) + s.count, last: x && x.last > s.last ? x.last : s.last }
  }
  const description = (id: string): string => skills.find((x) => x.name === id)?.description ?? ''
  const extra = Object.entries(merged).filter(
    ([id]) => id.startsWith('skill:') && id !== 'skill:ticket' && !SKILL_SPELLS.some((s) => `skill:${s.id}` === id),
  )
  return (
    // One wrapping row: a wide screen lines them all up, a narrow one wraps them; a hairline
    // between the skills and the tools.
    <div className="flex flex-wrap items-center gap-1" aria-label={t('sessionHud.spells')}>
      {SKILL_SPELLS.map((s) => (
        <Slot key={s.id} Icon={s.Icon} name={t(`sessionHud.spell.${s.id}` as 'sessionHud.spell.plan')} detail={description(s.id)} use={merged[`skill:${s.id}`]} />
      ))}
      {extra.map(([id, use]) => (
        <Slot key={id} Icon={Sparkles} name={id.slice(6)} detail="" use={use} />
      ))}
      <span className="mx-1 h-6 w-px bg-border" aria-hidden />
      {TOOL_SPELLS.map((s) => (
        <Slot key={s.id} Icon={s.Icon} name={t(`sessionHud.spell.${s.id}` as 'sessionHud.spell.plan')} detail="" use={merged[s.id]} />
      ))}
    </div>
  )
}

function Slot({ Icon, name, detail, use }: { Icon: LucideIcon; name: string; detail: string; use?: { count: number; last: string } }): React.JSX.Element {
  const fresh = use ? Date.now() - Date.parse(use.last) < FRESH_MS : false
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            'relative flex size-10 items-center justify-center rounded-md border bg-card transition-colors',
            use ? 'text-foreground hover:border-foreground/40' : 'border-dashed text-muted-foreground/35',
            fresh && 'border-etat-actif ring-2 ring-etat-actif/30',
          )}
          aria-label={name}
        >
          <Icon className="size-[18px]" strokeWidth={1.5} />
          {use && (
            <span className="absolute right-1 bottom-0.5 font-mono text-[10px] leading-3 font-semibold tabular-nums text-muted-foreground">
              {use.count}
            </span>
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-72">
        <p className="font-medium">{name}</p>
        {detail && <p className="mt-0.5 opacity-80">{detail}</p>}
        <p className="mt-1 font-mono opacity-70">
          {use ? t('sessionHud.cast', { count: use.count }) : t('sessionHud.neverCast')}
          {use && ' · '}
          {use && <RelativeTime date={use.last} />}
        </p>
      </TooltipContent>
    </Tooltip>
  )
}

// ── The quest map ───────────────────────────────────────────────────────────

const span = (c: Chapter, now: number): number => Math.max(0, (c.inProgress ? now : Date.parse(c.endedAt)) - Date.parse(c.startedAt))

function QuestMap({
  chapters,
  now,
  selected,
  onSelect,
}: {
  chapters: Chapter[]
  now: number
  selected: string | null
  onSelect: (label: string) => void
}): React.JSX.Element {
  return (
    <nav className="grid grid-cols-5 gap-1 border-b px-2 py-2" aria-label={t('quest.map')}>
      {PHASES.map((p) => {
        const own = chapters.filter((c) => phaseOf(chapters, c) === p.label)
        const state: StateName = own.some((c) => c.inProgress) ? 'active' : own.length > 0 ? 'done' : 'pending'
        const took = own.reduce((n, c) => n + span(c, now), 0)
        return (
          <div key={p.step} className="flex min-w-0">
            <button
              onClick={() => onSelect(p.label)}
              aria-pressed={selected === p.label}
              className={cn(
                'flex min-w-0 flex-1 flex-col items-start gap-0.5 rounded-md border px-1.5 py-1 text-left transition-colors',
                selected === p.label ? 'border-foreground/50 bg-accent' : 'border-transparent hover:bg-accent/50',
              )}
            >
              <span className="flex w-full min-w-0 items-center gap-1 text-note font-medium">
                <StateIcon state={state} />
                <span className="truncate">{p.label}</span>
                {own.length > 1 && <span className="font-mono text-micro text-muted-foreground">⟳{own.length}</span>}
              </span>
              <span className="truncate font-mono text-micro tabular-nums text-muted-foreground">{own.length > 0 ? formatDuration(took) : t('agentsAtWork.toCome')}</span>
            </button>
          </div>
        )
      })}
    </nav>
  )
}

// ── The party ───────────────────────────────────────────────────────────────

const ROLE_ICONS: Record<string, LucideIcon> = { Relecture: Eye, Fondation: Landmark, Scénario: ListChecks, Démo: Play }

function Party({ cards }: { cards: SubagentCard[] }): React.JSX.Element | null {
  if (cards.length === 0) return null
  return (
    <section className="border-t px-4 py-2">
      <h3 className="mb-1.5 text-note font-medium text-muted-foreground">{t('quest.party')}</h3>
      <div className="flex gap-2 overflow-x-auto pb-1 [&>*]:w-[200px] [&>*]:shrink-0">
        {cards.map((c) => (
          <Member key={c.name} c={c} />
        ))}
      </div>
    </section>
  )
}

function Member({ c }: { c: SubagentCard }): React.JSX.Element {
  const Icon = ROLE_ICONS[c.description.trim()] ?? (c.role === 'implementation' ? Hammer : c.role === 'review' ? Scale : Users)
  const state: StateName = c.endedAt === null ? 'active' : c.status ? 'error' : 'done'
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5 rounded-md border bg-card px-3 py-2', state === 'active' && 'border-etat-actif/50')}>
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md border bg-surface-cadre">
          <Icon className="size-4" strokeWidth={1.5} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-ui font-medium" title={c.description}>
            {c.description || c.name}
          </span>
          <span className="block truncate font-mono text-micro text-muted-foreground">
            {c.name}
            {c.model ? ` · ${c.model}` : ''}
          </span>
        </span>
        <StateIcon state={state} muted={state === 'done'} />
      </div>
      <p className="line-clamp-2 min-h-[2lh] text-note text-muted-foreground" title={c.result || c.status}>
        {c.endedAt === null ? t('quest.atWork') : c.status || c.result || t('quest.finished')}
      </p>
      <span className="font-mono text-micro tabular-nums text-muted-foreground">
        {[c.duration !== null ? formatDuration(c.duration) : null, c.tokens !== null ? t('quest.tokens', { n: formatTokens(c.tokens) }) : null]
          .filter(Boolean)
          .join(' · ')}
      </span>
    </div>
  )
}

// ── The quest log ───────────────────────────────────────────────────────────

/** What a dev reads; the rest (commands, reads, writes, texts) shows with « Tout ». */
const LOG_KINDS = new Set(['commit', 'test', 'marker', 'question', 'answer', 'verification', 'finished', 'launched', 'skill'])

const LOG_ICONS: Partial<Record<ThreadEvent['kind'], LucideIcon>> = {
  commit: GitCommitHorizontal,
  test: FlaskConical,
  marker: Diamond,
  question: MessageCircleQuestion,
  answer: MessageSquareReply,
  verification: ListChecks,
  launched: Users,
  finished: Users,
  skill: Sparkles,
  bash: SquareTerminal,
  wrote: FilePen,
  activity: FileText,
}

function QuestLog({
  events,
  chapters,
  phase,
  everything,
  onEverything,
}: {
  events: ThreadEvent[]
  chapters: Chapter[]
  phase: string | null
  everything: boolean
  onEverything: () => void
}): React.JSX.Element {
  const descriptions = new Map(events.filter((e) => e.kind === 'launched').map((e) => [e.agent, e.description ?? e.agent]))
  const phaseAt = (at: string): string => {
    const c = [...chapters].reverse().find((x) => x.startedAt <= at)
    return c ? phaseOf(chapters, c) : PHASES[0].label
  }
  const rows = events
    .filter((e) => (everything ? e.kind !== 'text' || e.agent === 'main' : LOG_KINDS.has(e.kind)))
    .filter((e) => e.kind !== 'skill' || e.text !== 'jarvis:ticket')
    .filter((e) => !phase || phaseAt(e.at) === phase)
    // Subagents are read after the session: back in time order, newest on top.
    .map((e, i) => ({ e, i }))
    .sort((a, b) => b.e.at.localeCompare(a.e.at) || b.i - a.i)
    .map((x) => x.e)
    .slice(0, 300)
  const line = (e: ThreadEvent): { text: string; state?: StateName } => {
    switch (e.kind) {
      case 'test':
        return { text: e.text, state: e.ok ? 'done' : 'error' }
      case 'marker':
        return { text: `${e.label ?? ''} ${e.text}`.trim() }
      case 'question':
        return { text: t('quest.log.question', { text: e.text }), state: 'waitingOnYou' }
      case 'answer':
        return { text: t('quest.log.answer', { text: e.text }) }
      case 'verification':
        return e.n
          ? { text: t('quest.log.step', { n: e.n, text: e.text }), state: e.status === 'ok' ? 'done' : e.status === 'failed' ? 'error' : 'waitingOnYou' }
          : { text: t('quest.log.plan', { count: e.stepCount ?? 0 }) }
      case 'launched':
        return { text: t('quest.log.launched', { who: descriptions.get(e.agent) || e.agent, model: e.model || '' }) }
      case 'finished':
        return {
          text: t('quest.log.finished', { who: descriptions.get(e.agent) || e.agent, result: e.status || e.result || '' }),
          state: e.status ? 'error' : 'done',
        }
      case 'skill':
        return { text: t('quest.log.skill', { skill: e.text.split(':').pop() ?? e.text }) }
      default:
        return { text: e.text }
    }
  }
  return (
    <section className="flex min-h-0 flex-1 flex-col px-4 py-2">
      <div className="mb-1.5 flex items-center gap-2">
        <h3 className="flex-1 text-note font-medium text-muted-foreground">
          {t('quest.log.title')}
          {phase ? ` · ${phase}` : ''}
        </h3>
        <button onClick={onEverything} aria-pressed={everything} className={cn('rounded px-1.5 text-note text-muted-foreground hover:text-foreground', everything && 'bg-accent text-foreground')}>
          {t('quest.log.everything')}
        </button>
      </div>
      {rows.length === 0 && <p className="py-2 text-ui text-muted-foreground">{t('quest.log.empty')}</p>}
      <ol className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {rows.map((e, i) => {
          const Icon = LOG_ICONS[e.kind] ?? FileText
          const l = line(e)
          return (
            <li key={`${e.at}-${i}`} className="grid grid-cols-[40px_16px_minmax(0,1fr)] items-start gap-x-2 py-1 text-ui">
              <span className="pt-px font-mono text-micro tabular-nums text-muted-foreground">
                {new Date(e.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="flex pt-0.5">{l.state ? <StateIcon state={l.state} muted={l.state === 'done'} /> : <Icon className="size-3.5 text-trait" />}</span>
              <span className={cn('min-w-0 break-words', ['bash', 'wrote', 'activity'].includes(e.kind) && 'font-mono text-note text-muted-foreground')}>
                {e.agent !== 'main' && !['launched', 'finished'].includes(e.kind) && (
                  <span className="mr-1.5 font-mono text-micro text-muted-foreground">{descriptions.get(e.agent) || e.agent}</span>
                )}
                {l.text}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
