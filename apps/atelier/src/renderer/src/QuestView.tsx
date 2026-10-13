import { useEffect, useState } from 'react'
import {
  BookOpen,
  Boxes,
  Bug,
  CheckSquare,
  Eye,
  FilePen,
  FileText,
  Flag,
  FlaskConical,
  GitBranch,
  GitCommitHorizontal,
  GitMerge,
  Globe,
  Hammer,
  KeyRound,
  Landmark,
  ListChecks,
  Map as MapIcon,
  MessageCircleQuestion,
  MessageSquareReply,
  Play,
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
import type { Chapter } from '../../shared/readable'
import { buildGraph, type GraphRow, type LaneColor } from '../../shared/graph'
import { fillByPhase, phaseColor, type FillShare } from '../../shared/phases'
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

export type Top = Awaited<ReturnType<Window['atelier']['ticketSpells']>>

/** A ticket session's declared state, spells and skills, re-read every two seconds. */
export function useTop(ticket: string, enabled = true): Top | null {
  const [top, setTop] = useState<Top | null>(null)
  useEffect(() => {
    if (!enabled || !ticket) return
    let alive = true
    const read = (): void => void window.atelier.ticketSpells(ticket).then((r) => alive && setTop(r))
    read()
    const timer = setInterval(read, 2000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [ticket, enabled])
  return top
}

/*
 * A ticket session's screen, around its terminal (Theo: the terminal is how one talks to the
 * session, it stays in the middle): on top the phases and what the session says of itself; in the
 * middle the terminal, or the log in « Lisible »; docked at the bottom the spells and the tokens.
 */

/** The top: the phases (a click filters the log) and the session's own sentence. */
export function QuestTop({
  top,
  chapters,
  now,
  phase,
  onPhase,
}: {
  top: Top | null
  chapters: Chapter[]
  now: number
  phase: string | null
  onPhase: (label: string) => void
}): React.JSX.Element {
  return (
    <div className="shrink-0">
      <QuestMap chapters={chapters} now={now} selected={phase} onSelect={onPhase} />
      <Status top={top} />
    </div>
  )
}

/** The bottom: the spells, then the tokens left. */
export function QuestBottom({ top, chapters }: { top: Top | null; chapters: Chapter[] }): React.JSX.Element {
  return (
    <div className="shrink-0">
      <section className="border-t bg-surface-cadre px-4 py-2">
        <SpellGrid used={top?.used ?? {}} skills={top?.skills ?? []} />
      </section>
      <Tokens top={top} chapters={chapters} />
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

/** "claude-opus-5-5" → "Opus 5.5": the model that runs the session, as people say it. */
const modelName = (id: string): string => {
  const m = /claude-([a-z]+)-(\d+)-(\d+)/.exec(id)
  return m ? `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}.${m[3]}` : id
}

/** The bottom of the HUD: the tokens left in the context window, then what the session spent. */
function Tokens({ top, chapters }: { top: Top | null; chapters: Chapter[] }): React.JSX.Element | null {
  const c = useContextWindow(top?.session ?? '')
  const usage = useSessionUsage(top?.session ?? '')
  if (!c || c.windowSize <= 0) return null
  const used = c.baseline + c.conversation
  const left = Math.max(0, 1 - used / c.windowSize)
  return (
    <section className="flex flex-col gap-1 border-t bg-surface-cadre px-4 pt-1.5 pb-2.5">
      <LifeGauge
        left={left}
        free={formatTokens(Math.max(0, c.windowSize - used))}
        size={formatTokens(c.windowSize)}
        shares={fillByPhase(top?.fill ?? [], chapters)}
      />
      <span className="self-end font-mono text-micro tabular-nums text-muted-foreground">
        {[modelName(c.model), usage ? t('quest.spent', { total: formatTokens(usage.total) }) : '', c.cost > 0 ? dollars(c.cost) : '']
          .filter(Boolean)
          .join(' · ')}
      </span>
    </section>
  )
}

/**
 * The life gauge (PV): what's left of the context window, draining as the session reads and writes.
 * Amber in its last quarter: compaction is near, the session will forget the detail. The part
 * already spent says who filled it: the baseline in grey, then each phase in its colour, the most
 * recent next to what's left; a hover gives the phase, its tokens and its share.
 */
function LifeGauge({ left, free, size, shares }: { left: number; free: string; size: string; shares: FillShare[] }): React.JSX.Element {
  const low = left < 0.25
  const title = t('quest.heartTitle', { left: free, size })
  const total = shares.reduce((n, s) => n + s.tokens, 0)
  return (
    <div className="flex items-center gap-2">
      <span title={title} className={cn('font-mono text-note font-semibold', low ? 'text-etat-attention-texte' : 'text-foreground')}>
        {t('quest.gauge')}
      </span>
      <div className="relative h-4 flex-1 overflow-hidden rounded-sm border bg-muted-foreground/10">
        <div
          title={title}
          className={cn('h-full transition-[width] duration-700', low ? 'bg-etat-attention' : 'bg-foreground/55')}
          style={{ width: `${left * 100}%` }}
        />
        {total > 0 && (
          <div className="absolute inset-y-0 right-0 flex flex-row-reverse" style={{ left: `${left * 100}%` }}>
            {shares.map((s) => (
              <Tooltip key={s.step}>
                <TooltipTrigger asChild>
                  <span
                    className={cn('h-full border-l border-background/40', s.step === 'baseline' && 'bg-trait/45')}
                    style={{ flexGrow: s.tokens, flexBasis: 0, ...(s.step === 'baseline' ? {} : { backgroundColor: phaseColor(s.step) }) }}
                  />
                </TooltipTrigger>
                <TooltipContent side="top">
                  <p className="font-mono">
                    {t('quest.share', {
                      phase: s.step === 'baseline' ? t('sessionUsage.baseline') : (PHASES.find((p) => p.step === s.step)?.label ?? s.step),
                      tokens: formatTokens(s.tokens),
                      percent: Math.round((s.tokens / total) * 100),
                    })}
                  </p>
                  {s.step === 'baseline' && <p className="mt-0.5 opacity-80">{t('sessionUsage.baselineHint')}</p>}
                </TooltipContent>
              </Tooltip>
            ))}
          </div>
        )}
        {/* Quarter ticks, like a game's life bar. */}
        {[25, 50, 75].map((x) => (
          <span key={x} className="pointer-events-none absolute inset-y-0 w-px bg-background/40" style={{ left: `${x}%` }} aria-hidden />
        ))}
      </div>
      <span title={title} className={cn('shrink-0 font-mono text-note tabular-nums', low ? 'text-etat-attention-texte' : 'text-muted-foreground')}>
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

// ── The quest log ───────────────────────────────────────────────────────────

/** What a dev reads; the rest (commands, reads, writes, texts) shows with « Tout ». */
const LOG_KINDS = new Set(['commit', 'test', 'question', 'answer', 'verification', 'finished', 'launched', 'skill'])

const LOG_ICONS: Partial<Record<ThreadEvent['kind'], LucideIcon>> = {
  commit: GitCommitHorizontal,
  test: FlaskConical,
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

export function QuestLog({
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
  const shown = events
    .filter((e) => (everything ? e.kind !== 'text' || e.agent === 'main' : LOG_KINDS.has(e.kind)))
    .filter((e) => e.kind !== 'skill' || e.text !== 'jarvis:ticket')
  // Newest on top, each chapter and subagent a branch of the session's graph.
  const { rows, lanes } = buildGraph(shown, chapters, { phase, limit: 300 })
  const line = (e: ThreadEvent): { text: string; state?: StateName } => {
    switch (e.kind) {
      case 'test':
        return { text: e.text, state: e.ok ? 'done' : 'error' }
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
        {rows.map((r, i) => {
          const item = r.item
          // The time, the graph, the icon, the line: the cells carry the padding, so the graph's
          // cell runs the row's full height and its lanes meet the next row's.
          const cells = 'grid items-start gap-x-2 text-ui'
          const columns = { gridTemplateColumns: `40px ${lanes * LANE}px 16px minmax(0,1fr)` }
          const time = (
            <span className="pt-[5px] pb-1 font-mono text-micro tabular-nums text-muted-foreground">
              {new Date(item.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )
          if (item.kind !== 'event') {
            const Icon = item.kind === 'open' ? GitBranch : GitMerge
            return (
              <li key={`${item.kind}-${item.chapter.key}`} className={cells} style={columns}>
                {time}
                <GraphCell row={r} />
                <span className="flex pt-1.5 pb-1">
                  <Icon className="size-3.5 text-trait" />
                </span>
                <span className="min-w-0 py-1 text-muted-foreground">
                  {t(item.kind === 'open' ? 'quest.log.opens' : 'quest.log.closes', { phase: item.title })}
                </span>
              </li>
            )
          }
          const e = item.event
          const Icon = LOG_ICONS[e.kind] ?? FileText
          const l = line(e)
          return (
            <li key={`${e.at}-${i}`} className={cells} style={columns}>
              {time}
              <GraphCell row={r} />
              <span className="flex pt-1.5 pb-1">{l.state ? <StateIcon state={l.state} muted={l.state === 'done'} /> : <Icon className="size-3.5 text-trait" />}</span>
              <span className={cn('min-w-0 break-words py-1', ['bash', 'wrote', 'activity'].includes(e.kind) && 'font-mono text-note text-muted-foreground')}>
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

// ── The session's graph ─────────────────────────────────────────────────────

/** A lane's width, and the dot's height in its row: the middle of the row's first line. */
const LANE = 10
const DOT_Y = 14
const laneX = (lane: number): number => LANE / 2 + lane * LANE
const stroke = (c: LaneColor): string => (c === 'main' ? 'var(--trait)' : phaseColor(c))
const phaseName = (c: LaneColor): string => (c === 'main' ? t('quest.log.title') : (PHASES.find((p) => p.step === c)?.label ?? ''))

/**
 * One row of the graph, stretched to the row's height: the lanes that cross it, the dot, and the
 * curve where a branch leaves its parent (just below the dot) or comes back to it (at the top).
 */
function GraphCell({ row }: { row: GraphRow }): React.JSX.Element {
  const x = laneX(row.lane)
  const synthetic = row.item.kind !== 'event'
  const curve = (x1: number, y1: number, x2: number, y2: number): string => `M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}`
  return (
    <span className="relative self-stretch" aria-hidden>
      <svg className="absolute inset-0 h-full w-full overflow-visible" fill="none" strokeWidth={1.5}>
        <title>{phaseName(row.color)}</title>
        {row.through.map((l) => (
          <line key={l.lane} x1={laneX(l.lane)} x2={laneX(l.lane)} y1="0" y2="100%" stroke={stroke(l.color)} />
        ))}
        {row.up && <line x1={x} x2={x} y1="0" y2={DOT_Y} stroke={stroke(row.color)} />}
        {row.down && <line x1={x} x2={x} y1={DOT_Y} y2="100%" stroke={stroke(row.color)} />}
        {row.fork && <path d={curve(laneX(row.fork.from), DOT_Y + 12, x, DOT_Y)} stroke={stroke(row.color)} />}
        {row.merge && <path d={curve(x, DOT_Y, laneX(row.merge.to), 0)} stroke={stroke(row.color)} />}
        <circle
          cx={x}
          cy={DOT_Y}
          r={synthetic ? 3.5 : 3}
          fill={synthetic ? 'var(--surface-panneau)' : stroke(row.color)}
          stroke={stroke(row.color)}
        />
      </svg>
    </span>
  )
}
