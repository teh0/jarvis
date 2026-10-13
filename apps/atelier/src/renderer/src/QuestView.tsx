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
  Star,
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
  // The branch's commits, read from git: a subagent's commit doesn't always show in its transcript.
  const commits = top?.commits ?? 0
  const working = cards.filter((x) => x.card.endedAt === null).length
  const done = PHASES.filter((p) => chapters.some((c) => phaseOf(chapters, c) === p.label && !c.inProgress)).length

  return (
    <div className="flex flex-col">
      <Character top={top} working={working} commits={commits} done={done} />
      <QuestMap chapters={chapters} now={now} selected={phase} onSelect={(p) => setPhase((x) => (x === p ? null : p))} />
      <Party cards={cards.filter((x) => !phase || x.phase === phase).map((x) => x.card)} />
      <QuestLog
        events={events}
        chapters={chapters}
        phase={phase}
        everything={everything}
        onEverything={() => setEverything((x) => !x)}
      />
    </div>
  )
}

// ── The character ───────────────────────────────────────────────────────────

const LIFE: Record<string, StateName> = { working: 'active', to_test: 'done', waiting: 'waitingOnYou', ready: 'done' }

function Character({ top, working, commits, done }: { top: Top | null; working: number; commits: number; done: number }): React.JSX.Element {
  const c = useContextWindow(top?.session ?? '')
  const usage = useSessionUsage(top?.session ?? '')
  const used = c ? c.baseline + c.conversation : 0
  const left = c && c.windowSize > 0 ? Math.max(0, 1 - used / c.windowSize) : null
  return (
    <section className="flex flex-col gap-3 border-b bg-surface-cadre px-4 py-3">
      {top?.life?.note && (
        <div className="flex min-w-0 items-center gap-2 text-ui">
          {/* A reminder in grey: the ticket's header and banner already say it in colour. */}
          <StateLabel state={LIFE[top.life.state] ?? 'pending'} label={t(`sessionHud.life.${top.life.state || 'working'}` as 'sessionHud.life.working')} muted />
          <span className="min-w-0 flex-1 truncate text-muted-foreground" title={top.life.note}>
            {top.life.note}
          </span>
          {top.life.at && <RelativeTime date={top.life.at} />}
        </div>
      )}
      <div className="flex items-start gap-4">
        <div className="flex shrink-0 items-center gap-2">
          <Heart left={left} label={c ? formatTokens(Math.max(0, c.windowSize - used)) : '—'} title={c ? t('quest.heartTitle', { left: formatTokens(Math.max(0, c.windowSize - used)), size: formatTokens(c.windowSize) }) : ''} />
          <div className="flex flex-col gap-1.5">
            <Point Icon={Star} n={working} active={working > 0} title={t('quest.working', { count: working })} />
            <Point Icon={Diamond} n={commits} title={t('quest.commits', { count: commits })} />
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <SpellGrid used={top?.used ?? {}} skills={top?.skills ?? []} />
          <div className="flex items-center gap-2" title={t('quest.xpTitle', { done, total: PHASES.length })}>
            <span className="font-mono text-micro text-muted-foreground">XP</span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted-foreground/15">
              <div className="h-full rounded-full bg-muted-foreground/60 transition-[width] duration-700" style={{ width: `${(done / PHASES.length) * 100}%` }} />
            </div>
            <span className="font-mono text-micro tabular-nums text-muted-foreground">
              {done}/{PHASES.length}
              {usage ? ` · ${t('quest.spent', { total: formatTokens(usage.total) })}` : ''}
              {c && c.cost > 0 ? ` · ${dollars(c.cost)}` : ''}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Lucide's heart, filled like a flask from the bottom: what's left of the context window. */
const HEART = 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z'

function Heart({ left, label, title }: { left: number | null; label: string; title: string }): React.JSX.Element {
  const ratio = left ?? 0
  const low = left !== null && left < 0.25
  // The heart's drawn part spans y 3 → 21 in its 24-unit box.
  const top = 21 - ratio * 18
  return (
    <div className="relative size-[72px] shrink-0" title={title}>
      <svg viewBox="0 0 24 24" className="size-full" aria-hidden>
        <defs>
          <clipPath id="quest-heart">
            <path d={HEART} />
          </clipPath>
        </defs>
        <path d={HEART} className="fill-muted-foreground/10" />
        <rect
          x="0"
          y={top}
          width="24"
          height={24 - top}
          clipPath="url(#quest-heart)"
          className={cn('transition-[y,height] duration-700', low ? 'fill-etat-attention' : 'fill-foreground/55')}
        />
        <path d={HEART} fill="none" strokeWidth="1.25" className={cn(low ? 'stroke-etat-attention' : 'stroke-foreground/70')} />
      </svg>
      <span
        className={cn(
          'absolute inset-x-0 top-[38%] text-center font-mono text-note font-semibold tabular-nums',
          ratio > 0.45 ? 'text-background' : 'text-foreground',
        )}
      >
        {label}
      </span>
    </div>
  )
}

function Point({ Icon, n, active = false, title }: { Icon: LucideIcon; n: number; active?: boolean; title: string }): React.JSX.Element {
  return (
    <span className="relative flex size-7 items-center justify-center" title={title} aria-label={title}>
      <Icon className={cn('size-7', active ? 'fill-etat-actif/25 text-etat-actif' : 'fill-muted-foreground/15 text-muted-foreground')} strokeWidth={1.25} />
      <span className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-semibold tabular-nums">{n}</span>
    </span>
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
    <div className="flex flex-col gap-1" aria-label={t('sessionHud.spells')}>
      <div className="grid grid-cols-[repeat(auto-fill,40px)] gap-1">
        {SKILL_SPELLS.map((s) => (
          <Slot key={s.id} Icon={s.Icon} name={t(`sessionHud.spell.${s.id}` as 'sessionHud.spell.plan')} detail={description(s.id)} use={merged[`skill:${s.id}`]} />
        ))}
        {extra.map(([id, use]) => (
          <Slot key={id} Icon={Sparkles} name={id.slice(6)} detail="" use={use} />
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,40px)] gap-1">
        {TOOL_SPELLS.map((s) => (
          <Slot key={s.id} Icon={s.Icon} name={t(`sessionHud.spell.${s.id}` as 'sessionHud.spell.plan')} detail="" use={merged[s.id]} />
        ))}
      </div>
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
    <section className="border-b px-4 py-3">
      <h3 className="mb-2 text-note font-medium text-muted-foreground">{t('quest.party')}</h3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-2">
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
    .slice(-300)
    .reverse()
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
    <section className="px-4 py-3">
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
      <ol className="flex flex-col">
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
