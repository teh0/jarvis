import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  BookOpen,
  Boxes,
  Bug,
  CheckSquare,
  Clock,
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
import { passages, swimlanes, type Passage } from '../../shared/passages'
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

/**
 * The ticket's band, under its header and across the whole view: the phases, in time, and the
 * context they filled. It tells the ticket's story, not the session's: it stays when the session is
 * hidden, and has the width a timeline needs.
 */
export function QuestBand({ top, chapters, now, state = '' }: { top: Top | null; chapters: Chapter[]; now: number; state?: string }): React.JSX.Element {
  return (
    <div className="flex shrink-0 border-b">
      <div className="min-w-0 flex-1">
        <PhaseLine chapters={chapters} now={now} state={state} />
      </div>
      <div className="flex w-[300px] shrink-0 flex-col justify-center border-l">
        <Tokens top={top} chapters={chapters} />
      </div>
    </div>
  )
}

/** Under the session: the spells it used. */
export function QuestBottom({ top }: { top: Top | null }): React.JSX.Element {
  return (
    <div className="shrink-0">
      <section className="border-t bg-surface-cadre px-4 py-2">
        <SpellGrid used={top?.used ?? {}} skills={top?.skills ?? []} />
      </section>
    </div>
  )
}

// ── The character ───────────────────────────────────────────────────────────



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
  return (
    <section className="flex flex-col gap-1 px-4 py-2">
      <FillGauge
        filled={Math.min(1, used / c.windowSize)}
        used={formatTokens(used)}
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
 * The context gauge: empty at the start, it fills from the left as the session reads and writes,
 * each phase in its colour after the grey baseline (what was loaded before talking); a hover gives
 * the phase, its tokens and its share. The number turns amber past three quarters: compaction is
 * near, the session will forget the detail.
 */
function FillGauge({ filled, used, size, shares }: { filled: number; used: string; size: string; shares: FillShare[] }): React.JSX.Element {
  const near = filled > 0.75
  const title = t('quest.fillTitle', { used, size })
  const total = shares.reduce((n, s) => n + s.tokens, 0)
  return (
    <div className="flex items-center gap-2">
      <span title={title} className={cn('font-mono text-note font-semibold', near ? 'text-etat-attention-texte' : 'text-foreground')}>
        {t('quest.gauge')}
      </span>
      <div className="relative h-4 flex-1 overflow-hidden rounded-sm border bg-muted-foreground/10">
        <div className="absolute inset-y-0 left-0 flex transition-[width] duration-700" style={{ width: `${filled * 100}%` }}>
          {total > 0 ? (
            shares.map((s) => (
              <Tooltip key={s.step}>
                <TooltipTrigger asChild>
                  <span
                    className={cn('h-full border-r border-background/40 last:border-r-0', s.step === 'baseline' && 'bg-trait/45')}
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
            ))
          ) : (
            <span title={title} className="h-full w-full bg-foreground/55" />
          )}
        </div>
        {/* Quarter ticks. */}
        {[25, 50, 75].map((x) => (
          <span key={x} className="pointer-events-none absolute inset-y-0 w-px bg-background/40" style={{ left: `${x}%` }} aria-hidden />
        ))}
      </div>
      <span title={title} className={cn('shrink-0 font-mono text-note tabular-nums', near ? 'text-etat-attention-texte' : 'text-muted-foreground')}>
        {used} / {size}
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

/** The session's line, and the gap between two phase lines. */
const MAIN_Y = 14
const ROW_GAP = 24
const PAD = 18
/** The most a passage's curve runs to leave Jarvis's line and to come back to it. */
const CURVE = 32

/**
 * The phases as lines under the session's: Jarvis is the thin line on top, unnamed — the phases are
 * what the eye should find; each phase has its line below, and each passage through a phase leaves Jarvis's line, runs on its
 * phase's line, and comes back — so back-and-forths (Code, Relecture, Code again) read as passages
 * weaving between the lines, and passages sent together run side by side. Time goes left to right
 * (`swimlanes`); it scrolls inside, held on the latest.
 */
function PhaseLine({ chapters, now, state = '' }: { chapters: Chapter[]; now: number; state?: string }): React.JSX.Element {
  const ps = passages(chapters, now)
  // Where the ticket stands: the passages at work, or else the last one — the phase it waits in.
  const current = ((): Passage[] => {
    const working = ps.filter((p) => p.inProgress)
    if (working.length > 0) return working
    const last = ps.reduce<Passage | null>((a, p) => (!a || p.end > a.end ? p : a), null)
    return last ? ps.filter((p) => p.end === last.end) : []
  })()
  const isCurrent = (p: Passage): boolean => current.includes(p)
  // The ticket still stands in the phase it waits in (to test, waiting on you): that passage stays
  // open on its line instead of closing back onto Jarvis — its subagent is done, the phase is not.
  const parked = (p: Passage): boolean => !p.inProgress && isCurrent(p) && (state === 'to_test' || state === 'waiting')
  const open = (p: Passage): boolean => p.inProgress || parked(p)
  // In time (the line grows with the clock) or flattened (every passage the same width): the
  // person's choice, kept for the next tickets.
  const [flat, setFlat] = useState(() => {
    try {
      return localStorage.getItem('jarvis.phases.flat') === '1'
    } catch {
      return false
    }
  })
  const toggleFlat = (): void =>
    setFlat((x) => {
      try {
        localStorage.setItem('jarvis.phases.flat', x ? '0' : '1')
      } catch {
        /* not kept */
      }
      return !x
    })
  const running = ps.some((p) => p.inProgress)
  // Jarvis's line runs up to now only while the session works: waiting on you, it stops at its last
  // move — an hour waiting for a test is not an hour of work.
  const lanes = swimlanes(ps, { now: running ? now : undefined, flat })
  const scroller = useRef<HTMLDivElement>(null)
  // Held on the latest: the view follows the session as its line grows.
  useLayoutEffect(() => {
    const z = scroller.current
    if (z) z.scrollLeft = z.scrollWidth
  }, [lanes.width, flat])
  if (ps.length === 0)
    return (
      <nav className="px-4 py-2.5" aria-label={t('quest.map')}>
        <p className="flex h-6 items-center text-note text-muted-foreground">{t('quest.noPhase')}</p>
      </nav>
    )
  const yOf = (row: number): number => MAIN_Y + ROW_GAP * (row + 1)
  /**
   * Where a passage runs flat on its phase's line, on screen: after its curve down, up to its curve
   * back (or its end, still open). The curve widens with the drop, so a deep line is reached as
   * gently as a near one; a closed passage keeps it within its half, an open one has no way back to
   * share it with, so a short last passage still comes down gently instead of in a spike.
   */
  const flatOf = (seg: { row: number; x1: number; x2: number }, p: Passage): [number, number] => {
    const x1 = PAD + seg.x1
    const x2 = PAD + seg.x2
    const gentle = Math.min(Math.max((yOf(seg.row) - MAIN_Y) * 0.5, 12), CURVE)
    const c = open(p) ? gentle : Math.min(gentle, (x2 - x1) / 2)
    return [x1 + c, open(p) ? Math.max(x2, x1 + c) : x2 - c]
  }
  /**
   * The height of a passage's stroke at `x`: its phase's line on the flat stretch, and on its
   * curves (down from Jarvis's line, back up to it) the point of the curve at that x.
   */
  const yOnPassage = (seg: { row: number; x1: number; x2: number }, p: Passage, x: number): number => {
    const y = yOf(seg.row)
    const [flat, end] = flatOf(seg, p)
    const c = flat - (PAD + seg.x1)
    // A curve from (a, from) to (a + c, to), horizontal at both ends, as the passage draws it.
    const onCurve = (a: number, from: number, to: number): number => {
      let lo = 0
      let hi = 1
      for (let i = 0; i < 24; i++) {
        const t = (lo + hi) / 2
        const xt = a + (c / 2) * (3 * (1 - t) * (1 - t) * t + 3 * (1 - t) * t * t) + c * t * t * t
        if (xt < x) lo = t
        else hi = t
      }
      const t = (lo + hi) / 2
      const k = 3 * (1 - t) * t * t + t * t * t
      return from + (to - from) * k
    }
    if (x < flat) return onCurve(PAD + seg.x1, MAIN_Y, y)
    if (!open(p) && x > end) return onCurve(end, y, MAIN_Y)
    return y
  }
  const height = yOf(lanes.rows.length - 1) + 12
  const width = lanes.width + 2 * PAD + CURVE + 8
  return (
    <nav className="flex py-1.5" aria-label={t('quest.map')}>
      {/* The lines' names, fixed while the time scrolls. */}
      <div className="relative w-28 shrink-0 border-r" style={{ height }}>
        <button
          onClick={toggleFlat}
          aria-pressed={!flat}
          title={flat ? t('quest.timeOn') : t('quest.timeOff')}
          className={cn('absolute left-3.5 -translate-y-1/2 rounded p-0.5 hover:bg-accent', flat ? 'text-trait' : 'text-muted-foreground')}
          style={{ top: MAIN_Y }}
        >
          <Clock className="size-3" />
        </button>
        {lanes.rows.map((step, i) => (
          <span
            key={step}
            className={cn(
              'absolute left-4 flex -translate-y-1/2 items-center gap-1.5 text-note',
              current.some((p) => p.step === step) ? 'font-semibold text-foreground' : 'text-muted-foreground',
            )}
            style={{ top: yOf(i) }}
          >
            {/* The phase the ticket stands in: its dot pulses. */}
            <span
              className={cn('size-2 rounded-full', current.some((p) => p.step === step) && 'animate-pulse')}
              style={{ backgroundColor: phaseColor(step) }}
            />
            {PHASES.find((p) => p.step === step)?.label}
          </span>
        ))}
      </div>
      {/* Scrolls without a bar: held on the latest, the trackpad goes back in time. */}
      <div ref={scroller} className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <svg width={width} height={height} className="block min-w-full" aria-hidden>
          {/* Each phase's line drawn faintly across, like guitar strings: the passages play on them. */}
          {lanes.rows.map((step, i) => (
            <line
              key={step}
              x1={0}
              x2="100%"
              y1={yOf(i)}
              y2={yOf(i)}
              stroke={phaseColor(step)}
              strokeOpacity={0.22}
              strokeWidth={1}
            />
          ))}
          {/* Jarvis's line, across like the phases': the passages leave it and come back to it. */}
          <line x1={0} x2="100%" y1={MAIN_Y} y2={MAIN_Y} strokeWidth={1.5} className="stroke-foreground/35" />
          {/* A subagent a passage sent to work for another phase (the review's implementer): a thin
              line on that phase's line while it works, linked to the passage at its launch and, once
              done, at its end, by a stroke with a dot at each end. The passage stays the phase at work. */}
          {lanes.delegations.map((dl) => {
            const own = phaseColor(lanes.rows[dl.row])
            const seg = lanes.segments.find((g) => g.key === dl.passage)
            const sent = ps.find((x) => x.key === dl.passage)
            const x1 = PAD + dl.x1
            const x2 = PAD + dl.x2
            // Each end of the link sits on the passage's stroke where it is at that moment — on its
            // curve when the subagent left or came back while the passage was going down or up.
            const onPassage = (x: number): number => (seg && sent ? yOnPassage(seg, sent, x) : yOf(dl.from))
            const yFrom = onPassage(x1)
            const yBack = onPassage(x2)
            const yTo = yOf(dl.row)
            return (
              <Tooltip key={dl.key}>
                <TooltipTrigger asChild>
                  <g className={cn('cursor-default', dl.inProgress && 'animate-pulse')}>
                    <rect x={x1 - 4} y={Math.min(yFrom, yBack, yTo) - 4} width={Math.max(x2 - x1, 8) + 8} height={Math.max(yFrom, yBack, yTo) - Math.min(yFrom, yBack, yTo) + 8} fill="transparent" />
                    <line x1={x1} x2={x1} y1={yFrom} y2={yTo} stroke={own} strokeWidth={1.5} strokeOpacity={0.8} strokeDasharray="2 3" />
                    <line x1={x1} x2={x2} y1={yTo} y2={yTo} stroke={own} strokeWidth={2.5} strokeLinecap="round" />
                    <circle cx={x1} cy={yFrom} r={3} fill={phaseColor(dl.fromStep)} />
                    <circle cx={x1} cy={yTo} r={3} fill={own} />
                    {/* Done, it comes back to the passage that sent it: the same link at its end. */}
                    {!dl.inProgress && (
                      <>
                        <line x1={x2} x2={x2} y1={yTo} y2={yBack} stroke={own} strokeWidth={1.5} strokeOpacity={0.8} strokeDasharray="2 3" />
                        <circle cx={x2} cy={yTo} r={3} fill={own} />
                        <circle cx={x2} cy={yBack} r={3} fill={phaseColor(dl.fromStep)} />
                      </>
                    )}
                  </g>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-80">
                  <p className="font-medium">{dl.card.description || dl.card.name}</p>
                  <p className="mt-0.5 font-mono opacity-80">
                    {dl.card.endedAt ? formatDuration(Date.parse(dl.card.endedAt) - Date.parse(dl.card.startedAt)) : t('quest.atWork')}
                    {dl.card.tokens != null && ` · ${t('quest.passage.tokens', { n: formatTokens(dl.card.tokens) })}`}
                  </p>
                </TooltipContent>
              </Tooltip>
            )
          })}
          {lanes.segments.map((seg) => {
            const p = ps.find((x) => x.key === seg.key)!
            const y = yOf(seg.row)
            const x1 = PAD + seg.x1
            const x2 = PAD + seg.x2
            const color = phaseColor(p.step)
            const [flat, end] = flatOf(seg, p)
            const c = flat - x1
            // One stroke, one width: down from Jarvis's line, along the phase's, and back up.
            const d =
              `M ${x1} ${MAIN_Y} C ${x1 + c / 2} ${MAIN_Y}, ${x1 + c / 2} ${y}, ${x1 + c} ${y} L ${end} ${y}` +
              (open(p) ? '' : ` C ${x2 - c / 2} ${y}, ${x2 - c / 2} ${MAIN_Y}, ${x2} ${MAIN_Y}`)
            return (
              <Tooltip key={seg.key}>
                <TooltipTrigger asChild>
                  <g className={cn('cursor-default', p.inProgress && 'animate-pulse')}>
                    {/* A wide, invisible band: the hover target. */}
                    <rect x={x1} y={MAIN_Y} width={Math.max(x2 - x1, 2 * c)} height={y - MAIN_Y + 6} fill="transparent" />
                    <path
                      d={d}
                      fill="none"
                      stroke={color}
                      strokeWidth={isCurrent(p) ? 3.5 : 2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* The current passage ends on a dot: pulsing at work, still while it waits. */}
                    {isCurrent(p) && <circle cx={end} cy={y} r={4.5} fill={color} />}
                    {/* How long the passage took, on it: what the line is read for. */}
                    {(() => {
                      const label = `${p.round > 1 ? `⟳${p.round} · ` : ''}${shortDuration(p.duration)}`
                      // Only when it fits on the passage: a mono 11px character is about 7px.
                      return label.length * 7 <= x2 - x1 - 2 * c ? (
                        <text x={x1 + c + 2} y={y - 6} className="fill-muted-foreground font-mono text-[11px]">
                          {label}
                        </text>
                      ) : null
                    })()}
                  </g>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-80">
                  <PassageTip p={p} now={now} />
                </TooltipContent>
              </Tooltip>
            )
          })}
        </svg>
      </div>
    </nav>
  )
}

/** A passage's time, short enough to sit on it: « 45 s », « 6 min », « 1 h 05 ». */
const shortDuration = (ms: number): string => {
  const min = Math.round(ms / 60_000)
  if (ms < 60_000) return `${Math.max(1, Math.round(ms / 1000))} s`
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`
}

const clock = (ms: number): string => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

/** What a passage says on hover: its name, its time and what it spent. */
function PassageTip({ p, now }: { p: Passage; now: number }): React.JSX.Element {
  const name = p.round > 1 ? `${p.label} ⟳${p.round}` : p.label
  return (
    <>
        <p className="font-medium">
          {name}
          {p.inProgress && <span className="font-normal opacity-80"> · {t('quest.atWork')}</span>}
        </p>
        <p className="mt-0.5 font-mono opacity-80">
          {formatDuration(p.duration)} · {clock(p.start)} → {p.inProgress ? clock(now) : clock(p.end)}
        </p>
        {p.tokens != null && (
          <p className="mt-1.5 font-mono opacity-80">{t('quest.passage.tokens', { n: formatTokens(p.tokens) })}</p>
        )}
    </>
  )
}
