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
import { formatTokens } from '../../shared/format'
import { t } from '../../shared/i18n'
import { StateLabel, type StateName } from '@/components/design/state'
import { RelativeTime } from '@/components/design/misc'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { dollars, useContextWindow, useSessionUsage } from './SessionUsage'

type Top = Awaited<ReturnType<Window['atelier']['ticketSpells']>>

/** A ticket session's top: re-read every two seconds, it moves with each call. */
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

/** What the session declared, in the design language's closed vocabulary. */
const LIFE: Record<string, StateName> = { working: 'active', to_test: 'done', waiting: 'waitingOnYou', ready: 'done' }

/**
 * A session's spells: its skills on the first row, its tools on the second. Each one has an icon,
 * a French name and what it's for; the ones never cast are dimmed, the one just cast lights up.
 */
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

/** Edit and Write are one spell, Grep and Glob another: the person sees what it does, not the API. */
const ALIASES: Record<string, string> = { Write: 'Edit', MultiEdit: 'Edit', Glob: 'Grep', secret_set: 'secret_request', secret_list: 'secret_request', plan_write: 'ticket_write', ticket_read: 'ticket_write' }

/** Cast within the last few seconds: the slot lights up, once. */
const FRESH_MS = 6000

/**
 * The top of a ticket session's readable view: what it says of itself, its life bar (the context
 * window draining as it reads and writes), and its spell bar. Replaces the tab bar's context gauge
 * in this view, so the number lives in one place.
 */
export function SessionHud({ ticket }: { ticket: string }): React.JSX.Element | null {
  const top = useTop(ticket)
  const c = useContextWindow(top?.session ?? '')
  const usage = useSessionUsage(top?.session ?? '')
  if (!top) return null
  return (
    <div className="flex flex-col gap-2 border-b bg-surface-cadre px-4 pt-2.5 pb-2">
      {top.life && top.life.note && (
        <div className="flex min-w-0 items-center gap-2 text-ui">
          {/* A reminder, in grey: the ticket's header and banner already say it in colour. */}
          <StateLabel state={LIFE[top.life.state] ?? 'pending'} label={t(`sessionHud.life.${top.life.state || 'working'}` as 'sessionHud.life.working')} muted />
          <span className="min-w-0 flex-1 truncate text-muted-foreground" title={top.life.note}>
            {top.life.note}
          </span>
          {top.life.at && <RelativeTime date={top.life.at} />}
        </div>
      )}
      <LifeBar c={c} total={usage?.total ?? null} cost={c?.cost ?? null} />
      <SpellBar used={top.used} skills={top.skills} />
    </div>
  )
}

/** The context window as a life bar: grey, amber past three quarters (compaction is near). */
function LifeBar({
  c,
  total,
  cost,
}: {
  c: ReturnType<typeof useContextWindow>
  total: number | null
  cost: number | null
}): React.JSX.Element | null {
  if (!c || c.windowSize <= 0) return null
  const used = c.baseline + c.conversation
  const ratio = Math.min(1, used / c.windowSize)
  const nearFull = ratio > 0.75
  return (
    <div className="flex items-center gap-3" title={t('sessionHud.lifeTitle', { percent: Math.round(ratio * 100) })}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted-foreground/15">
        <div
          className={cn('h-full rounded-full transition-[width] duration-700', nearFull ? 'bg-etat-attention' : 'bg-muted-foreground/60')}
          style={{ width: `${(1 - ratio) * 100}%` }}
        />
      </div>
      <span className={cn('shrink-0 font-mono text-note tabular-nums', nearFull ? 'text-etat-attention-texte' : 'text-muted-foreground')}>
        {t('sessionHud.left', { free: formatTokens(Math.max(0, c.windowSize - used)), size: formatTokens(c.windowSize) })}
      </span>
      {total !== null && (
        <span className="shrink-0 font-mono text-note tabular-nums text-muted-foreground">
          {t('sessionHud.spent', { total: formatTokens(total) })}
          {cost !== null && cost > 0 ? ` · ${dollars(cost)}` : ''}
        </span>
      )}
    </div>
  )
}

function SpellBar({
  used,
  skills,
}: {
  used: Top['used']
  skills: Top['skills']
}): React.JSX.Element {
  // Merge the aliases: one slot per thing the person recognises.
  const merged: Record<string, { count: number; last: string }> = {}
  for (const [name, s] of Object.entries(used)) {
    const id = name.startsWith('skill:') ? name : (ALIASES[name] ?? name)
    const x = merged[id]
    merged[id] = { count: (x?.count ?? 0) + s.count, last: x && x.last > s.last ? x.last : s.last }
  }
  const description = (id: string): string => skills.find((x) => x.name === id)?.description ?? ''
  return (
    <div className="flex flex-col gap-1.5" aria-label={t('sessionHud.spells')}>
      <div className="grid grid-cols-[repeat(auto-fill,28px)] gap-1">
        {SKILL_SPELLS.map((s) => (
          <Slot key={s.id} Icon={s.Icon} name={t(`sessionHud.spell.${s.id}` as 'sessionHud.spell.plan')} detail={description(s.id)} use={merged[`skill:${s.id}`]} />
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,28px)] gap-1">
        {TOOL_SPELLS.map((s) => (
          <Slot key={s.id} Icon={s.Icon} name={t(`sessionHud.spell.${s.id}` as 'sessionHud.spell.plan')} detail="" use={merged[s.id]} />
        ))}
        {/* A skill outside our catalogue (the project's own, a plugin's): one slot, named. */}
        {Object.entries(merged)
          .filter(([id]) => id.startsWith('skill:') && !SKILL_SPELLS.some((s) => `skill:${s.id}` === id) && id !== 'skill:ticket')
          .map(([id, use]) => (
            <Slot key={id} Icon={Sparkles} name={id.slice(6)} detail="" use={use} />
          ))}
      </div>
    </div>
  )
}

/** A spell slot: its icon, how many times it was cast, lit up just after. Hover: what it's for. */
function Slot({
  Icon,
  name,
  detail,
  use,
}: {
  Icon: LucideIcon
  name: string
  detail: string
  use?: { count: number; last: string }
}): React.JSX.Element {
  const fresh = use ? Date.now() - Date.parse(use.last) < FRESH_MS : false
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            'relative flex size-7 items-center justify-center rounded-md border bg-card transition-colors',
            use ? 'text-foreground' : 'text-muted-foreground/40 border-dashed',
            fresh && 'border-etat-actif ring-2 ring-etat-actif/30',
          )}
          aria-label={name}
        >
          <Icon className="size-3.5" />
          {/* The count in the corner, inside the slot, like a stack on an icon. */}
          {use && (
            <span className="absolute right-0.5 bottom-0 font-mono text-[9px] leading-3 tabular-nums text-muted-foreground">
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
