import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { TICKET_STEPS, type MissionView, type NoteEntry, type RunRow, type TicketRow } from '../../shared/entities'
import { Inline } from './AskView'
import { GitBranch, ListTodo, X } from '@/components/design/icons'
import { formatDuration, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { Prose } from '@/components/design/prose'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { StepStrip } from './MissionMap'
import { SubagentWork, useAgentNow } from './ChatThread'
import { cardClass } from '@/components/ui/card'
import { Ident } from '@/components/design/misc'
import { TicketTypeLabel } from '@/components/design/type'

/** Where the mission's conversation is: what a ticket's live work is read from. */
export type Ctx = { chatKey: string; project: string; projectName: string; cwd: string; openInside: (url: string) => void }

/**
 * A mission's page (Theo, 2026-10-22: « un vrai dashboard de mission »): where it stands, at a glance —
 * its tickets in columns as a board, each with its steps and the agent at work on it; its internal note
 * (the decisions and what the tickets taught), written out as its brain updates it. The conversation
 * is beside, in the tool area: smaller, and free.
 */
/**
 * The mission in the page's top bar (Theo, 2026-10-22: « tu n'exploites plus le header du haut »): its
 * number and status, its tickets shipped as a gauge, and where it works — the folder and its branch,
 * with what waits uncommitted.
 */
export function MissionBar({ mission: m, cwd }: { mission: MissionView; cwd: string }): React.JSX.Element {
  const [where, setWhere] = useState<{ branch: string; uncommitted: number; ahead: number } | null>(null)
  useEffect(() => {
    if (!cwd) return
    const read = (): void => void window.atelier.mission.where(cwd).then(setWhere).catch(() => undefined)
    read()
    const timer = setInterval(read, 4000)
    return () => clearInterval(timer)
  }, [cwd])
  const kept = m.tickets.filter((x) => x.status !== 'dropped')
  const shipped = kept.filter((x) => x.status === 'shipped').length
  return (
    <span className="flex min-w-0 items-center gap-4 pl-2 font-mono text-note text-muted-foreground">
      <span className="shrink-0">{t(`mission.status.${m.status}`)}</span>
      {kept.length > 0 && (
        <span className="flex shrink-0 items-center gap-2">
          <span className="flex gap-[2px]">
            {kept.map((x) => (
              <span key={x.id} className={cn('h-[6px] w-4', x.status === 'shipped' ? 'bg-foreground/70' : x.status === 'waiting' ? 'bg-etat-attention' : x.status === 'running' ? 'bg-etat-actif' : 'bg-white/[0.12]')} />
            ))}
          </span>
          <span className="tabular-nums">{t('mission.shipped', { n: shipped, total: kept.length })}</span>
        </span>
      )}
      {where && (
        <span className="flex min-w-0 items-center gap-1.5" title={cwd}>
          <GitBranch className="size-3 shrink-0" />
          <span className="truncate">{where.branch}</span>
          <span className="shrink-0 text-muted-foreground/70">· {cwd.split('/').filter(Boolean).at(-1)}</span>
          {where.uncommitted > 0 && <span className="shrink-0 text-muted-foreground/70">· {t('mission.uncommitted', { n: where.uncommitted })}</span>}
        </span>
      )}
    </span>
  )
}

/** A tab of the mission's centre: its two fixed views, or a ticket opened from them. */
type Tab = 'tickets' | 'live' | `ticket:${string}`

/**
 * The mission's centre as an editor's tabs (Theo, 2026-10-22: « des onglets au centre, comme WebStorm »):
 * « Tickets » and « En direct » always there, each ticket opened in a tab of its own, closed with its ×.
 * Each view opens on one line that says what it is for, for whoever discovers it.
 */
export function MissionDashboard({ mission: m, working, asking = false, ctx }: { mission: MissionView; working: boolean; asking?: boolean; ctx: Ctx }): React.JSX.Element {
  const now = useNow(m.runs.some((r) => !r.ended_at))
  const [tabs, setTabs] = useState<Tab[]>(['tickets', 'live'])
  const [active, setActive] = useState<Tab>(() => (m.runs.some((r) => !r.ended_at) ? 'live' : 'tickets'))
  const open = (id: string): void => {
    const tab: Tab = `ticket:${id}`
    setTabs((l) => (l.includes(tab) ? l : [...l, tab]))
    setActive(tab)
  }
  const close = (tab: Tab): void => {
    setTabs((l) => l.filter((x) => x !== tab))
    if (active === tab) setActive('tickets')
  }
  const ticketOf = (tab: Tab): TicketRow | undefined => (tab.startsWith('ticket:') ? m.tickets.find((x) => x.id === tab.slice(7)) : undefined)
  const shown = ticketOf(active)
  return (
    <div className="flex h-full min-h-0 flex-col">
      <nav className="relative flex h-9 shrink-0 items-stretch bg-surface-panneau pr-1 shadow-[inset_0_-1px_0_var(--border)]">
        <div className="flex min-w-0 items-stretch gap-0.5 overflow-x-auto [scrollbar-width:none]">
          {tabs.map((tab, k) => {
            const x = ticketOf(tab)
            if (tab.startsWith('ticket:') && !x) return null
            const isActive = active === tab
            const name = x ? `${shortId(ctx.projectName, x.number)} ${x.title}` : t(`mission.tab.${tab as 'tickets' | 'live'}`)
            const running = tab === 'live' && m.runs.some((r) => !r.ended_at)
            return (
              <div
                key={tab}
                className={cn(
                  'group/onglet relative flex shrink-0 items-center px-0.5 pb-px transition-colors hover:bg-accent',
                  isActive && (k === 0 ? 'bg-surface-travail shadow-[inset_-1px_0_0_var(--border)]' : 'bg-surface-travail shadow-[inset_1px_0_0_var(--border),inset_-1px_0_0_var(--border)]'),
                )}
              >
                {isActive && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-foreground" />}
                <button
                  type="button"
                  onClick={() => setActive(tab)}
                  aria-current={isActive}
                  title={name}
                  className={cn('flex h-7 max-w-[240px] items-center gap-1.5 px-2 text-ui leading-none', isActive ? 'font-medium text-foreground' : 'text-muted-foreground', x && 'pr-1')}
                >
                  {tab === 'tickets' && <ListTodo className="size-3.5 shrink-0 text-trait" />}
                  {tab === 'live' && <StateIcon state={running ? 'active' : 'pending'} size={12} muted={!running} />}
                  {x && <span className="shrink-0 whitespace-nowrap font-mono text-note text-muted-foreground">{shortId(ctx.projectName, x.number)}</span>}
                  <span className="truncate">{x ? x.title : name}</span>
                  {x && (
                    <span
                      role="button"
                      tabIndex={-1}
                      aria-label={t('dock.closeView', { name })}
                      onClick={(e) => {
                        e.stopPropagation()
                        close(tab)
                      }}
                      className="rounded-none p-0.5 text-muted-foreground opacity-0 group-hover/onglet:opacity-100 hover:bg-background hover:text-foreground"
                    >
                      <X className="size-3" />
                    </span>
                  )}
                </button>
              </div>
            )
          })}
        </div>
      </nav>

      <div className="min-h-0 flex-1 bg-surface-travail">
        {active === 'tickets' && (
          <div className="h-full overflow-y-auto px-6 py-5">
            <Intro text={t('mission.intro.tickets')} />
            {m.goal && <p className="mb-5 max-w-[80ch] text-ui text-foreground/80">{m.goal}</p>}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
              {COLUMNS.map((c) => {
                const cards = m.tickets.filter(c.has)
                return (
                  <section key={c.id} className="flex min-w-0 flex-col gap-2">
                    <span className="flex h-7 items-center gap-2 text-ui">
                      <StateIcon state={c.state} size={12} />
                      <span className="text-foreground/85">{t(`mission.column.${c.id}`)}</span>
                      <span className="font-mono text-note text-muted-foreground tabular-nums">{cards.length}</span>
                    </span>
                    {cards.map((x) => (
                      <Card key={x.id} ticket={x} runs={m.runs.filter((r) => r.ticket === x.id)} now={now} ctx={ctx} onOpen={() => open(x.id)} />
                    ))}
                  </section>
                )
              })}
            </div>
          </div>
        )}
        {active === 'live' && <Live mission={m} working={working} asking={asking} now={now} ctx={ctx} />}
        {shown && <TicketDetail key={shown.id} ticket={shown} runs={m.runs} now={now} ctx={ctx} />}
      </div>
    </div>
  )
}

/** The line a view opens on: what it is for, for whoever discovers it. */
function Intro({ text }: { text: string }): React.JSX.Element {
  return <p className="mb-4 text-note text-muted-foreground">{text}</p>
}

/**
 * « En direct » (Theo, 2026-10-22: « une vue des agents qui sont en train de tourner, sous forme de
 * graph »): only what runs now — the brain, the agents it started, theirs —, each node with its ticket,
 * its step, what it does this instant and since when; under it, the chosen agent's work as it goes.
 */
function Live({ mission: m, working, asking, now, ctx }: { mission: MissionView; working: boolean; asking: boolean; now: number; ctx: Ctx }): React.JSX.Element {
  const running = m.runs.filter((r) => !r.ended_at)
  const [chosen, setChosen] = useState<string | null>(null)
  const shown = running.find((r) => r.id === chosen) ?? running.at(-1) ?? null
  const top = running.filter((r) => !r.parent || !running.some((p) => p.id === r.parent))
  const ticketOf = (r: RunRow): TicketRow | undefined => m.tickets.find((x) => x.id === r.ticket)
  return (
    <section className="flex h-full min-w-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-4 border-b border-white/[0.07] px-6 py-5">
        <span className="text-note text-muted-foreground">{t('mission.intro.live')}</span>
        <div className="flex min-w-0 items-start gap-0 overflow-x-auto pb-1">
          <Node title={t('mission.brain')} sub={asking ? t('mission.brainAsks') : working ? t('mission.brainWorking') : t('mission.brainFree')} state={asking ? 'waitingOnYou' : working ? 'active' : 'pending'} />
          {top.length > 0 && (
            <div className="flex flex-col gap-2">
              {top.map((r) => (
                <div key={r.id} className="flex items-start">
                  <Edge />
                  <AgentNode run={r} ticket={ticketOf(r)} now={now} ctx={ctx} picked={shown?.id === r.id} onPick={() => setChosen(r.id)} />
                  {running.some((k) => k.parent === r.id) && (
                    <div className="flex flex-col gap-2">
                      {running
                        .filter((k) => k.parent === r.id)
                        .map((k) => (
                          <div key={k.id} className="flex items-start">
                            <Edge />
                            <AgentNode run={k} ticket={ticketOf(k)} now={now} ctx={ctx} picked={shown?.id === k.id} onPick={() => setChosen(k.id)} />
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        {shown ? (
          <SubagentWork key={shown.id} chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={shown.id} running onOpenInside={ctx.openInside} />
        ) : (
          <p className="text-ui text-muted-foreground">{asking ? t('mission.idleAsks') : working ? t('mission.idleThinking') : t('mission.idle')}</p>
        )}
      </div>
    </section>
  )
}

/** A line from a node to the next one: the graph's edge. */
function Edge(): React.JSX.Element {
  return <span aria-hidden className="mt-[27px] h-px w-8 shrink-0 bg-white/20" />
}

function Node({ title, sub, state }: { title: string; sub: string; state: StateName }): React.JSX.Element {
  return (
    <span className={cn(cardClass, 'flex w-[150px] shrink-0 flex-col gap-1 px-3 py-2.5', state === 'active' && 'pouls-interne')}>
      <span className="flex items-center gap-2 text-ui font-medium">
        <StateIcon state={state} size={12} />
        {title}
      </span>
      <span className="text-note text-muted-foreground">{sub}</span>
    </span>
  )
}

/** A running agent: its name, its ticket and step, what it does this instant, since when. */
function AgentNode({ run: r, ticket, now, ctx, picked, onPick }: { run: RunRow; ticket?: TicketRow; now: number; ctx: Ctx; picked: boolean; onPick: () => void }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, r.id, true)
  return (
    <button
      type="button"
      onClick={onPick}
      className={cn(cardClass, 'pouls-interne flex w-[240px] shrink-0 flex-col gap-1 px-3 py-2.5 text-left outline-none', picked ? 'border-foreground/40 dark:border-foreground/40' : 'hover:border-white/20')}
    >
      <span className="flex min-w-0 items-center gap-2">
        <StateIcon state="active" size={12} />
        <span className="truncate text-ui font-medium">{r.agent}</span>
        <span className="flex-1" />
        <span className="font-mono text-note text-muted-foreground tabular-nums">{formatDuration(Math.max(0, now - Date.parse(r.started_at)))}</span>
      </span>
      {ticket && (
        <span className="truncate font-mono text-note text-muted-foreground">
          {shortId(ctx.projectName, ticket.number)}
          {r.step ? ` · ${t(`mission.step.${r.step}` as Parameters<typeof t>[0])}` : ''}
        </span>
      )}
      <span className="truncate text-note text-foreground/80">{doing.text || r.description}</span>
    </button>
  )
}

const COLUMNS: { id: 'upcoming' | 'running' | 'waiting' | 'shipped'; state: StateName; has: (x: TicketRow) => boolean }[] = [
  { id: 'upcoming', state: 'todo', has: (x) => !x.status || x.status === 'upcoming' },
  { id: 'running', state: 'inProgress', has: (x) => x.status === 'running' },
  { id: 'waiting', state: 'waitingOnYou', has: (x) => x.status === 'waiting' },
  { id: 'shipped', state: 'done', has: (x) => x.status === 'shipped' || x.status === 'dropped' },
]

/** A ticket's card (the board's glass): its id, its title, its steps; while an agent works on it, what it does right now; what it waits on you for. */
function Card({ ticket: x, runs, now, ctx, onOpen }: { ticket: TicketRow; runs: RunRow[]; now: number; ctx: Ctx; onOpen: () => void }): React.JSX.Element {
  const active = runs.filter((r) => !r.ended_at).at(-1)
  const dropped = x.status === 'dropped'
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        cardClass,
        'flex min-w-0 flex-col gap-2.5 px-3 py-2.5 text-left outline-none hover:border-white/20 focus-visible:ring-2 focus-visible:ring-ring/50',
        active && 'pouls-interne',
        x.status === 'waiting' && 'border-etat-attention/45 dark:border-etat-attention/45',
      )}
    >
      <span className="flex h-5 items-center gap-2">
        <Ident>{shortId(ctx.projectName, x.number)}</Ident>
        <TicketTypeLabel type={x.type} />
        <span className="flex-1" />
        {x.detail === 'rough' && x.status === 'upcoming' && <span className="text-note text-muted-foreground">{t('mission.rough')}</span>}
      </span>
      <span className={cn('line-clamp-2 text-ui leading-[18px]', dropped && 'text-muted-foreground line-through')}>{x.title}</span>
      <span className="flex items-center gap-2">
        <StepStrip ticket={x} />
        {x.step && !dropped && x.status !== 'upcoming' && (
          <span className="text-note text-muted-foreground">{x.status === 'shipped' ? t('mission.ticketStatus.shipped') : t(`mission.step.${x.step}`)}</span>
        )}
      </span>
      {active && <LiveLine run={active} now={now} ctx={ctx} />}
      {x.status === 'waiting' && (
        <span className="flex flex-col gap-0.5">
          <StateLabel state="waitingOnYou" label={t(`mission.wait.${x.wait_kind || 'question'}`)} />
          {x.wait_text && <span className="line-clamp-2 text-note text-muted-foreground">{x.wait_text}</span>}
        </span>
      )}
    </button>
  )
}

/** What the agent at work does right now (« Modifie shoppingList.js »), read from its own log, and since when. */
function LiveLine({ run, now, ctx }: { run: RunRow; now: number; ctx: Ctx }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, run.id, true)
  return (
    <span className="flex min-w-0 items-center gap-2 border-t border-white/[0.07] pt-2 text-note">
      <StateIcon state="active" size={10} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate text-foreground/80">{doing.text || run.description || run.agent}</span>
      <span className="shrink-0 font-mono text-muted-foreground tabular-nums">{formatDuration(Math.max(0, now - Date.parse(run.started_at)))}</span>
    </span>
  )
}

/**
 * A ticket opened over the dashboard (Theo, 2026-10-22: « afficher un autre panel par-dessus », « j'ai
 * toujours besoin de voir en direct ce qui est fait dans le repo »): where it stands, the agent at work
 * with its work as it goes — files changed with their lines, commands with their output —, each step
 * that ran with its hand-back, and the ticket's own text.
 */
function TicketDetail({ ticket: x, runs, now, ctx }: { ticket: TicketRow; runs: RunRow[]; now: number; ctx: Ctx }): React.JSX.Element {
  const mine = runs.filter((r) => r.ticket === x.id)
  const active = mine.filter((r) => !r.ended_at)
  const done = mine.filter((r) => r.ended_at && !r.parent)
  return (
    <div className="flex h-full min-h-0 flex-col">
            <header className="flex shrink-0 flex-col gap-3 border-b border-white/[0.07] px-6 py-5">
              <span className="flex items-center gap-2">
                <Ident>{shortId(ctx.projectName, x.number)}</Ident>
                <TicketTypeLabel type={x.type} />
              </span>
              <h2 className="text-[20px] leading-tight font-medium">{x.title}</h2>
              <Steps ticket={x} />
              {x.status === 'waiting' && (
                <span className="flex items-start gap-2 text-ui">
                  <StateLabel state="waitingOnYou" label={t(`mission.wait.${x.wait_kind || 'question'}`)} />
                  {x.wait_text && <span className="text-muted-foreground">{x.wait_text}</span>}
                </span>
              )}
            </header>
            <div className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto px-6 py-6">
              {active.map((r) => (
                <section key={r.id} className="flex flex-col gap-3">
                  <span className="flex items-center gap-2 text-ui">
                    <StateIcon state="active" size={12} />
                    <span className="font-medium">{r.step ? t(`mission.step.${r.step}` as Parameters<typeof t>[0]) : r.agent}</span>
                    <span className="font-mono text-note text-muted-foreground">{r.agent}</span>
                    <span className="flex-1" />
                    <span className="font-mono text-note text-muted-foreground tabular-nums">{formatDuration(Math.max(0, now - Date.parse(r.started_at)))}</span>
                  </span>
                  <SubagentWork chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={r.id} running onOpenInside={ctx.openInside} />
                </section>
              ))}
              {done.length > 0 && (
                <section className="flex flex-col gap-1">
                  <span className="mb-1 text-note text-muted-foreground">{t('mission.stepsDone')}</span>
                  {done.map((r) => (
                    <DoneStep key={r.id} run={r} ctx={ctx} />
                  ))}
                </section>
              )}
              {x.body?.trim() && (
                <section className="flex flex-col gap-2">
                  <span className="text-note text-muted-foreground">{t('mission.theTicket')}</span>
                  <Prose text={x.body} />
                </section>
              )}
            </div>
    </div>
  )
}

/** The six steps, named under their cells: where the ticket is in its way. */
function Steps({ ticket: x }: { ticket: TicketRow }): React.JSX.Element {
  const at = x.step ? TICKET_STEPS.indexOf(x.step) : -1
  return (
    <span className="grid grid-cols-6 gap-1">
      {TICKET_STEPS.map((s, i) => {
        const passed = x.status === 'shipped' || (i < at && x.status !== 'upcoming')
        const current = i === at && (x.status === 'running' || x.status === 'waiting')
        return (
          <span key={s} className="flex flex-col gap-1.5">
            <span className={cn('h-[5px]', current ? (x.status === 'waiting' ? 'bg-etat-attention' : 'bg-etat-actif') : passed ? 'bg-foreground/70' : 'bg-white/[0.1]')} />
            <span className={cn('text-note', current ? 'text-foreground' : passed ? 'text-muted-foreground' : 'text-muted-foreground/50')}>{t(`mission.step.${s}`)}</span>
          </span>
        )
      })}
    </span>
  )
}

/** A step that ran: its agent, its outcome, its time; its hand-back and its work on a click. */
function DoneStep({ run: r, ctx }: { run: RunRow; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const ms = Date.parse(r.ended_at ?? r.started_at) - Date.parse(r.started_at)
  const state: StateName = r.outcome === 'failed' ? 'error' : r.outcome === 'asks' ? 'waitingOnYou' : r.outcome === 'stopped' ? 'stopped' : 'done'
  return (
    <div className="flex flex-col">
      <button type="button" onClick={() => setOpen((o) => !o)} className="-mx-2 flex h-8 min-w-0 items-center gap-2.5 rounded-md px-2 text-left text-ui hover:bg-white/[0.04]">
        <StateIcon state={state} size={12} muted={state === 'done'} className="shrink-0" />
        <span className="shrink-0">{r.step ? t(`mission.step.${r.step}` as Parameters<typeof t>[0]) : r.agent}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-note text-muted-foreground">{r.agent}{r.description ? ` · ${r.description}` : ''}</span>
        <span className="shrink-0 font-mono text-note text-muted-foreground tabular-nums">{formatDuration(Math.max(0, ms))}</span>
      </button>
      {open && (
        <div className="anim-arrive mb-3 ml-[22px] flex flex-col gap-3 border-l border-white/10 pl-3">
          {r.summary && <Prose text={r.summary} />}
          <SubagentWork chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={r.id} running={false} onOpenInside={ctx.openInside} />
        </div>
      )}
    </div>
  )
}

/**
 * The mission's note as a timeline (Theo, 2026-10-22: « mieux structuré, avec une date pour chaque
 * ajout »): each decision and each thing learned, newest first, with when its brain first wrote it —
 * the newest one types on as it arrives.
 */
export function NoteTimeline({ mission: m }: { mission: MissionView }): React.JSX.Element {
  let entries: NoteEntry[] = []
  try {
    entries = JSON.parse(m.notes || '[]') as NoteEntry[]
  } catch {
    entries = []
  }
  // A mission from before the dates: its lines, undated.
  if (entries.length === 0)
    for (const [kind, md] of [['decision', m.decisions], ['learned', m.learned]] as const)
      for (const l of md.split('\n').map((x) => x.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim()).filter(Boolean)) entries.push({ kind, text: l, at: '' })
  const sorted = [...entries].sort((a, b) => b.at.localeCompare(a.at))
  return (
    <section className="flex flex-col gap-3 px-5 py-5">
      {sorted.length === 0 && <span className="text-ui text-muted-foreground/60">{t('mission.nothing')}</span>}
      <ol className="flex flex-col">
        {sorted.map((e, i) => (
          <li key={`${e.kind}:${e.text}`} className="relative flex flex-col gap-1 border-l border-white/10 pb-4 pl-4 last:pb-0">
            <span aria-hidden className={cn('absolute top-[5px] -left-[4px] size-[7px]', e.kind === 'decision' ? 'bg-foreground/80' : 'bg-etat-succes')} />
            <span className="flex items-center gap-2 font-mono text-note text-muted-foreground">
              <span>{e.kind === 'decision' ? t('mission.noteDecision') : t('mission.noteLearned')}</span>
              {e.at && <time title={new Date(e.at).toLocaleString('fr-FR')}>{noteDate(e.at)}</time>}
            </span>
            <span className="text-ui leading-snug text-foreground/90">{i === 0 ? <Typed text={e.text} /> : <Inline text={e.text} />}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** « 16:20 » today, « hier 16:20 », else « 21 oct. 16:20 ». */
function noteDate(iso: string): string {
  const d = new Date(iso)
  const hour = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  const day = (x: Date): string => x.toDateString()
  const now = new Date()
  if (day(d) === day(now)) return hour
  const y = new Date(now)
  y.setDate(now.getDate() - 1)
  if (day(d) === day(y)) return `${t('mission.yesterday')} ${hour}`
  return `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} ${hour}`
}

/** The newest line, typed on when it arrives. */
function Typed({ text }: { text: string }): React.JSX.Element {
  return <Inline text={useTyped(text)} />
}

/**
 * The text as it is being written: on a change, what it shares with the last version shows at once,
 * the rest arrives a few letters at a time. The first time, and without motion, it shows whole.
 */
function useTyped(text: string): string {
  const [length, setLength] = useState(text.length)
  const last = useRef(text)
  useEffect(() => {
    const before = last.current
    last.current = text
    if (before === text) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return void setLength(text.length)
    let same = 0
    while (same < before.length && same < text.length && before[same] === text[same]) same++
    setLength(same)
    const timer = setInterval(() => {
      setLength((n) => {
        if (n >= text.length) {
          clearInterval(timer)
          return n
        }
        return Math.min(text.length, n + 3)
      })
    }, 16)
    return () => clearInterval(timer)
  }, [text])
  return text.slice(0, length)
}

/** A clock that moves while an agent runs: its time counts up. */
function useNow(running: boolean): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [running])
  return now
}
