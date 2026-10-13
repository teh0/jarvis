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
  Globe,
  Hammer,
  KeyRound,
  Landmark,
  ListChecks,
  Map as MapIcon,
  MessageCircleQuestion,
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
import type { Chapter } from '../../shared/readable'
import { fillByPhase, phaseColor, PHASES, type FillShare } from '../../shared/phases'
import { phaseTrack, type Passage } from '../../shared/passages'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { RelativeTime } from '@/components/design/misc'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { dollars, useContextWindow, useSessionUsage } from './SessionUsage'

/*
 * A ticket session's tab, read like a game screen (Dofus): the character — its life (the context
 * window), its spells —, and the quest's line (the phases it went through, back-and-forths
 * included). Every part answers a question a dev asks; the terminal says the rest.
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
 * session, it is the whole middle): on top the phases and what the session says of itself; docked
 * at the bottom the spells and the tokens.
 */

/** The top: the phases on the session's line, then the session's own sentence. */
export function QuestTop({ top, chapters, now }: { top: Top | null; chapters: Chapter[]; now: number }): React.JSX.Element {
  return (
    <div className="shrink-0">
      <PhaseLine chapters={chapters} now={now} />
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

// ── The phases' line ───────────────────────────────────────────────────────

/** An arch's height: one above the line, and one below when subagents were sent together. */
const ARCH = 24

/**
 * The session's phases on its line: the line is the session (grey), each passage through a phase an
 * arch in its colour that leaves it and comes back, left to right in time order — « Code ⟳2 » when
 * the session comes back to a phase. The width follows the time spent (`passages.ts`); narrow, the
 * names truncate, the durations go, the number stays, and the oldest arches slip off the left.
 */
function PhaseLine({ chapters, now }: { chapters: Chapter[]; now: number }): React.JSX.Element {
  const { slots, stacked } = phaseTrack(chapters, now)
  return (
    <nav className="border-b px-4 py-2.5" aria-label={t('quest.map')}>
      {slots.length === 0 ? (
        <p className="flex h-6 items-center text-note text-muted-foreground">{t('quest.noPhase')}</p>
      ) : (
        <ol className="relative flex justify-end gap-1 overflow-hidden px-2" style={{ height: stacked ? 2 * ARCH : ARCH + 1 }}>
          <span aria-hidden className="pointer-events-none absolute inset-x-0 h-[1.5px] bg-trait" style={{ top: ARCH - 0.75 }} />
          {slots.map((s) => (
            <li key={s.above.key} className="relative min-w-11 basis-0" style={{ flexGrow: s.weight }}>
              <Arch p={s.above} now={now} />
              {s.below && <Arch p={s.below} now={now} below />}
            </li>
          ))}
        </ol>
      )}
    </nav>
  )
}

const clock = (ms: number): string => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

/** One passage: its arch, its name, its number, its duration; the rest on hover. */
function Arch({ p, now, below = false }: { p: Passage; now: number; below?: boolean }): React.JSX.Element {
  const color = phaseColor(p.step)
  const name = p.round > 1 ? `${p.label} ⟳${p.round}` : p.label
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          tabIndex={0}
          aria-label={t('quest.passage.label', { name, duration: formatDuration(p.duration) })}
          className={cn(
            '@container absolute inset-x-0 flex items-center gap-1 border-[1.5px] px-2 text-note outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
            below ? 'rounded-b-[10px] border-t-0' : 'rounded-t-[10px] border-b-0',
          )}
          style={{
            top: below ? ARCH : 0,
            height: ARCH,
            borderColor: color,
            backgroundColor: `color-mix(in oklch, ${color} 9%, transparent)`,
          }}
        >
          {p.inProgress && <StateIcon state="active" size={12} className="shrink-0" />}
          <span className="min-w-0 truncate font-medium">{p.label}</span>
          {p.round > 1 && <span className="shrink-0 font-mono text-micro text-muted-foreground">⟳{p.round}</span>}
          {!p.inProgress && (
            <span className="ml-auto shrink-0 font-mono text-micro tabular-nums text-muted-foreground @max-[7.5rem]:hidden">
              {formatDuration(p.duration)}
            </span>
          )}
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-80">
        <p className="font-medium">
          {name}
          {p.inProgress && <span className="font-normal opacity-80"> · {t('quest.atWork')}</span>}
        </p>
        <p className="mt-0.5 font-mono opacity-80">
          {formatDuration(p.duration)} · {clock(p.start)} → {p.inProgress ? clock(now) : clock(p.end)}
        </p>
        {p.cards.length > 0 && (
          <ul className="mt-1.5 flex flex-col gap-1">
            {p.cards.map((c) => {
              const outcome = c.status || c.result.split('\n')[0]
              return (
                <li key={c.name}>
                  <p>
                    <span className="font-mono">{c.description || c.name}</span>
                    {c.model && <span className="opacity-70"> · {c.model}</span>}
                    {c.tokens != null && <span className="opacity-70"> · {t('quest.tokens', { n: formatTokens(c.tokens) })}</span>}
                  </p>
                  <p className="opacity-80">{c.endedAt ? outcome || t('quest.finished') : t('quest.atWork')}</p>
                </li>
              )
            })}
          </ul>
        )}
        {p.tokens != null && p.cards.length > 1 && (
          <p className="mt-1.5 font-mono opacity-80">{t('quest.passage.tokens', { n: formatTokens(p.tokens) })}</p>
        )}
      </TooltipContent>
    </Tooltip>
  )
}
