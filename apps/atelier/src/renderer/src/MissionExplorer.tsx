import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { TICKET_STEPS, type MissionView, type TicketRow } from '../../shared/entities'
import type { TrailEvent } from '../../shared/trail'
import { formatDuration, plainText, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { LiveFileList, PaneTitle, TicketSheet, type Ctx, type PeekTab } from './MissionDashboard'
import { Dot, useAgentNow } from './ChatThread'
import { RelativeTime } from '@/components/design/misc'
import { STATES, StateIcon, type StateName } from '@/components/design/state'
import { Activity as ActivityIcon, ChevronRight, FileText, Notebook, Rocket, Task, type LucideIcon } from '@/components/design/icons'
import { TextTabs } from '@/components/bureau/textTabs'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Button } from '@/components/ui/button'
import { useNow } from './useSessionThread'
import type { Activity } from '@/components/bureau/missionHeader'

/** Where the explorer stands: the mission's home, one of its views, or a ticket's page. */
export type Place = { kind: 'home' } | { kind: 'view'; view: Exclude<Activity, 'tickets'> } | { kind: 'ticket'; id: string; tab: PeekTab }

const VIEWS: Exclude<Activity, 'tickets'>[] = ['feed', 'files', 'releases', 'note']
/** Each tab's icon, 14 px before its word (Theo, 2026-10-26: « ça manque d'icônes pour illustrer les onglets »). */
const TAB_ICON: Record<Activity, LucideIcon> = { tickets: Task, feed: ActivityIcon, files: FileText, releases: Rocket, note: Notebook }

/** The mission's sections as quiet text tabs (the explorer's head; the System page draws them still). */
export function MissionTabs({ current, onPick, notePane = false }: { current: Activity; onPick?: (a: Activity) => void; /** the note has its own pane: never a tab as well */ notePane?: boolean }): React.JSX.Element {
  return <TextTabs tabs={(['tickets' as const, ...VIEWS.filter((v) => !(notePane && v === 'note'))]).map((v) => ({ id: v, name: t(`bureau.tab.${v}` as Parameters<typeof t>[0]), icon: TAB_ICON[v] }))} current={current} onPick={onPick} label={t('mission.address')} />
}

/**
 * A mission's side (Theo, 2026-10-23: « je n'aime pas les multi-fenêtres qui s'emboîtent »): one view at a time — the
 * mission's tickets, a ticket's page, the journal, the files, the releases, the note — reached by a text tab and left
 * by « Précédent »; under every view, the live pane says what runs right now, so the live work never leaves sight.
 */
export function MissionExplorer({
  notePane = false,
  mission: m,
  ctx,
  events,
  place,
  go,
  back,
  forward,
  canBack,
  canForward,
  view,
}: {
  /** the note shows in its own pane beside: its tab leaves the bar */
  notePane?: boolean
  mission: MissionView
  ctx: Ctx
  events: TrailEvent[]
  place: Place
  go: (p: Place) => void
  back: () => void
  forward: () => void
  canBack: boolean
  canForward: boolean
  /** one of the mission's views, drawn by its host (the dashboard's) */
  view: (a: Exclude<Activity, 'tickets'>) => React.ReactNode
}): React.JSX.Element {
  const now = useNow(m.runs.some((r) => !r.ended_at))
  const ticket = place.kind === 'ticket' ? m.tickets.find((x) => x.id === place.id) : undefined
  const name = m.title || t('mission.untitled')
  // ⌘[ and ⌘] as the Explorer's back and forward, when the pointer is over it.
  const [hover, setHover] = useState(false)
  useEffect(() => {
    if (!hover) return
    const onKey = (e: KeyboardEvent): void => {
      if (!e.metaKey) return
      if (e.key === '[' && canBack) (e.preventDefault(), back())
      if (e.key === ']' && canForward) (e.preventDefault(), forward())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hover, canBack, canForward, back, forward])
  // The live pane opens by itself while an agent works and folds to its line when all is quiet; a click overrides it
  // until the work starts or stops again.
  // A ticket open keeps it folded (Theo, 2026-10-26: « il y a énormément d'information »): the ticket is what is read.
  const working = m.runs.some((r) => !r.ended_at && !r.parent)
  const [override, setOverride] = useState<boolean | null>(null)
  useEffect(() => setOverride(null), [working, place.kind])
  const liveOpen = override ?? (working && place.kind !== 'ticket')
  const setLive = (o: boolean): void => setOverride(o)
  const [liveSize] = useState(() => {
    try {
      return Number(localStorage.getItem('jarvis.bureau.liveSize')) || 40
    } catch {
      return 40
    }
  })
  const keepLiveSize = (n: number): void => {
    try {
      localStorage.setItem('jarvis.bureau.liveSize', String(Math.round(n)))
    } catch {
      /* not remembered */
    }
  }
  // The ticket before or after the open one, in the board's order (by column, then by number): ↑ ↓ on its bar.
  const order = COLUMNS.flatMap((c) => m.tickets.filter((x) => (c === 'upcoming' ? x.status === 'upcoming' || x.status === 'dropped' || !x.status : x.status === c)).sort((a, b) => (a.number ?? 0) - (b.number ?? 0)))
  const neighbour = (d: number): (() => void) | undefined => {
    if (place.kind !== 'ticket') return undefined
    const to = order[order.findIndex((x) => x.id === place.id) + d]
    return to ? () => go({ kind: 'ticket', id: to.id, tab: place.tab }) : undefined
  }
  const viewBody = (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--bureau-fenetre)]">
      <div className="min-h-0 flex-1 overflow-hidden">
        {place.kind === 'home' && <TicketBoard mission={m} ctx={ctx} now={now} onOpen={(id, tab) => go({ kind: 'ticket', id, tab: tab ?? 'ticket' })} />}
        {place.kind === 'view' && <div className="h-full min-h-0">{view(place.view)}</div>}
        {place.kind === 'ticket' &&
          (ticket ? (
            // One band only (Theo, 2026-10-26): its head carries « ← Tickets », the way back to the board.
            <TicketSheet
              mission={m}
              ticket={ticket}
              ctx={ctx}
              now={now}
              tab={place.tab}
              onTab={(tab) => go({ ...place, tab })}
              onBack={() => go({ kind: 'home' })}
              prev={neighbour(-1)}
              next={neighbour(1)}
              events={events}
            />
          ) : (
            <p className="px-4 py-3 text-small text-[var(--bureau-ink-muted)]">{t('mission.ticketGone')}</p>
          ))}
      </div>
    </div>
  )
  return (
    <section className="flex h-full min-h-0 flex-col" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} aria-label={name}>
      {/* The mission's sections as quiet text tabs, a 1 px underline on the one shown (langage.md, « Jarvis OS »); a
          ticket open puts its own bar in their place — one row of tabs at a time. */}
      {place.kind !== 'ticket' && <MissionTabs notePane={notePane} current={place.kind === 'view' ? place.view : 'tickets'} onPick={(v) => go(v === 'tickets' ? { kind: 'home' } : { kind: 'view', view: v })} />}

      {/* The view on top; under it, always, the live pane at the window's foot: every agent at work and every file
          changed in the session (Theo, 2026-10-23: « on ne voit plus la fenêtre qui affiche en direct tous les agents
          et les fichiers modifiés »). Its height set by hand, folded to one line when the room is wanted. */}
      {liveOpen && !(place.kind === 'view' && (place.view === 'feed' || place.view === 'files')) ? (
        <ResizablePanelGroup orientation="vertical" className="min-h-0 flex-1" onLayoutChanged={(l) => typeof l.live === 'number' && keepLiveSize(l.live)}>
          <ResizablePanel id="view" defaultSize={String(100 - liveSize)} minSize="25" className="min-h-0 overflow-hidden">
            {viewBody}
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel id="live" defaultSize={String(liveSize)} minSize="18" className="min-h-0 overflow-hidden">
            <section className="flex h-full min-h-0 flex-col" aria-label={t('mission.live.title')}>
              <LiveHeader mission={m} events={events} open onToggle={() => setLive(false)} />
              <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(200px,38%)]">
                <div className="flex min-h-0 flex-col overflow-hidden">
                  <PaneTitle>{t('mission.live.agents')}</PaneTitle>
                  <div className="min-h-0 flex-1">{view('feed')}</div>
                </div>
                <div className="flex min-h-0 flex-col overflow-hidden border-l border-[var(--bureau-filet)] bg-[var(--bureau-fenetre)]">
                  <PaneTitle>{t('mission.live.files')}</PaneTitle>
                  <div className="min-h-0 flex-1">
                    <LiveFileList mission={m} cwd={ctx.cwd} events={events} onOpen={() => go({ kind: 'view', view: 'files' })} />
                  </div>
                </div>
              </div>
            </section>
          </ResizablePanel>
        </ResizablePanelGroup>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-hidden">{viewBody}</div>
          {/* The view on top is already the live work: the pane keeps its line, never the same thing twice. */}
          <LiveHeader mission={m} events={events} open={false} onToggle={() => (place.kind === 'view' && (place.view === 'feed' || place.view === 'files') ? go({ kind: 'home' }) : setLive(true))} />
        </>
      )}
    </section>
  )
}

/** The columns of the board, in the order a ticket goes through them. */
const COLUMNS = ['upcoming', 'running', 'waiting', 'shipped'] as const
/** Each column's state in cells, before its name (as on 2026-10-22). */
const COLUMN_STATE: Record<(typeof COLUMNS)[number], StateName> = { upcoming: 'todo', running: 'inProgress', waiting: 'waitingOnYou', shipped: 'done' }

/**
 * The mission's tickets as a board (Theo, 2026-10-26: « pour la vue ticket, laisse-la en mode board kanban », back from
 * the four flat lists of 2026-10-25): four columns side by side in the order a ticket goes — to come, at work, waiting
 * on you, shipped —, each a small grey header with its count, the tickets as cards stacked in it. Each column is
 * 300 px, fixed (Theo, 2026-10-26: « trop étirées »), from the left as Linear does; they scroll on their own, and
 * the board scrolls sideways when the window is narrower than the four. A card: the
 * panel surface one step lighter than the window, a 1 px rule, 6 px of radius; the state dot and the id in mono grey,
 * the title, in grey what its agent does right now (the journal's own words, the step, the time), its age at the
 * bottom right. The card that waits on you is on the amber ground with the amber rule and keeps its one action; the
 * one open beside is lifted. Dropped tickets go under « À venir », struck through.
 */
export function TicketBoard({ mission: m, ctx, now, onOpen, selected = '' }: { mission: MissionView; ctx: Ctx; now: number; onOpen: (id: string, tab?: PeekTab) => void; /** the ticket open beside, on a lifted surface */ selected?: string }): React.JSX.Element {
  const of = (c: string): TicketRow[] =>
    m.tickets.filter((x) => (c === 'upcoming' ? x.status === 'upcoming' || x.status === 'dropped' || !x.status : x.status === c)).sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
  if (m.tickets.length === 0) return <p className="px-4 py-3 text-small text-[var(--bureau-ink-muted)]">{t('mission.noTickets')}</p>
  return (
    <div className="grid h-full min-h-0 auto-cols-[300px] grid-flow-col justify-start gap-3 overflow-x-auto px-4 py-4">
      {COLUMNS.map((g) => {
        const list = of(g)
        /* Each column is a lane you can see (Theo, 2026-10-26: « il n'y a pas la démarcation des colonnes ») : a well
           one step darker than the window, a 1 px rule, 8 px of radius, its title and count inside, the cards on the
           panel surface standing out of it. */
        return (
          <section key={g} className="flex min-h-0 min-w-0 flex-col rounded-[var(--bureau-r-menu)] border border-[var(--bureau-filet)] bg-[var(--bureau-creux)] p-2" data-col={g} aria-label={t(`mission.home.group.${g}`)}>
            <h3 className="flex h-9 shrink-0 items-center gap-2 px-2 text-body font-medium text-[var(--bureau-ink-strong)]">
              <StateIcon state={COLUMN_STATE[g]} size={12} />
              <span>{t(`mission.home.group.${g}`)}</span>
              <span className="font-mono text-caption text-[var(--bureau-ink-muted)] tabular-nums">{list.length}</span>
            </h3>
            <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-1">
              {list.map((x) => (
                <TicketCard key={x.id} ticket={x} mission={m} ctx={ctx} now={now} selected={x.id === selected} onOpen={(tab) => onOpen(x.id, tab)} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/** One ticket, one card (see TicketBoard). */
function TicketCard({ ticket: x, mission: m, ctx, now, selected, onOpen }: { ticket: TicketRow; mission: MissionView; ctx: Ctx; now: number; selected: boolean; onOpen: (tab?: PeekTab) => void }): React.JSX.Element {
  const id = shortId(ctx.projectName, x.number)
  const run = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent).at(-1)
  const waiting = x.status === 'waiting'
  const kind = x.wait_kind || 'question'
  const write = (e: React.MouseEvent): void => {
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).closest('.bureau-fenetre')?.querySelector<HTMLTextAreaElement>('#mission-conversation textarea')?.focus()
  }
  // Under the title, in grey: the agent's phrase, what it waits for, or its demo's count.
  const facts = waiting ? (
    <span className="min-w-0 truncate">
      {t(`mission.wait.${kind}`)}
      {x.wait_text && <span> · {plainText(x.wait_text)}</span>}
    </span>
  ) : run ? (
    <AgentNow run={run} ctx={ctx} now={now} step={x.step || run.step} />
  ) : x.demo ? (
    <span className="min-w-0 truncate">{t('mission.demoBadge', { ok: x.demo.ok, total: x.demo.total })}</span>
  ) : x.status === 'dropped' && x.drop_reason ? (
    <span className="min-w-0 truncate">{plainText(x.drop_reason)}</span>
  ) : null
  // Its state in cells and a word, at the foot (as on 2026-10-22): what it waits for when it waits on you.
  const state: StateName = waiting ? 'waitingOnYou' : x.status === 'running' ? 'inProgress' : x.status === 'shipped' ? 'done' : x.status === 'dropped' ? 'stopped' : 'todo'
  const word = waiting ? t(`mission.wait.${kind}` as Parameters<typeof t>[0]) : STATES[state].word
  const at = x.step ? TICKET_STEPS.indexOf(x.step) : -1
  return (
    <article
      className={cn('bureau-rang flex h-[148px] min-w-0 shrink-0 flex-col overflow-hidden rounded-control border bg-[var(--bureau-fenetre)]', waiting ? 'border-[var(--bureau-ambre-bord)]' : 'border-[var(--bureau-filet)]')}
      data-on={selected ? '' : undefined}
    >
      <button type="button" onClick={() => onOpen()} className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-hidden px-3 pt-2.5 pb-3 text-left outline-none">
        <span className="flex min-w-0 items-center gap-2 font-mono text-small text-[var(--bureau-ink-muted)]">
          <span className="truncate">{id}</span>
          <span className="flex-1" />
          <RelativeTime date={x.updated_at} className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)]" />
        </span>
        <span className={cn('line-clamp-2 text-body', x.status === 'dropped' ? 'text-[var(--bureau-ink-muted)] line-through' : 'text-[var(--strong-foreground)]')}>{x.title}</span>
        {facts && <span className="flex min-w-0 items-center gap-2 text-small text-[var(--bureau-ink-muted)]">{facts}</span>}
      </button>
      {/* Every card the same height (Theo, 2026-10-26: « certaines cards sont plus hautes que d'autres »): two lines of
          title, one of facts, the foot at the bottom. */}
      <span className="flex min-h-9 min-w-0 items-center gap-2 border-t border-[var(--bureau-filet)] px-3 py-1.5">
        {/* Its steps in cells: done green, the current one in its state's tone, the rest unlit. */}
        <span className="flex shrink-0 items-center gap-0.5" aria-hidden>
          {TICKET_STEPS.map((step, i) => {
            const done = x.status === 'shipped' || (i < at && x.status !== 'upcoming')
            const current = x.status !== 'shipped' && i === at && (x.status === 'running' || waiting)
            return <i key={step} className={cn('block size-1.5 rounded-full', done ? 'bg-[var(--bureau-ink-muted)]' : current ? (waiting ? 'bg-[var(--state-attention)]' : 'bg-[var(--state-active)]') : 'bg-[var(--bureau-jauge-vide)]')} />
          })}
        </span>
        <span className={cn('flex min-w-0 items-center gap-1.5 truncate text-small font-medium', waiting ? 'text-state-attention-text' : x.status === 'running' ? 'text-state-active-text' : x.status === 'shipped' ? 'text-state-success-text' : 'text-[var(--bureau-ink-muted)]')}>
          <StateIcon state={state} size={12} />
          {word}
        </span>
        {x.demo && !waiting && <span className="shrink-0 font-mono text-small text-state-success-text">{t('mission.demoBadge', { ok: x.demo.ok, total: x.demo.total })}</span>}
        <span className="flex-1" />
        {waiting && (
          // One action, the step's own (Theo, 2026-10-24: « affiche le CTA relatif à son état »): the decision itself
          // is made where you look — the Démo tab carries « Valider » and « Signaler un problème ».
          <Button variant="outline" size="xs" className="shrink-0" onClick={kind === 'test' ? () => onOpen('demo') : kind === 'release' ? () => onOpen('release') : write}>
            {t(kind === 'test' ? 'mission.action.demo' : kind === 'release' ? 'mission.action.release' : 'mission.action.answer')}
          </Button>
        )}
      </span>
    </article>
  )
}

/** The agent at work on a ticket, on its card: its step, what it does right now in words, for how long in mono. */
function AgentNow({ run, ctx, now, step }: { run: MissionView['runs'][number]; ctx: Ctx; now: number; step: string }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, run.id, true)
  return (
    <>
      {step && <span className="shrink-0">{t(`mission.step.${step}` as Parameters<typeof t>[0])}</span>}
      {step && <span>·</span>}
      <span className="min-w-0 truncate">{doing.text || run.description}</span>
      <span className="shrink-0 font-mono text-caption tabular-nums">{formatDuration(Math.max(0, now - Date.parse(run.started_at)))}</span>
    </>
  )
}

/**
 * The live pane's head, the window's one line at the bottom: « En direct », and in a few words what runs — the agent at
 * work and what it does, a dot that breathes —, or when the mission last moved; a click folds or opens the pane.
 */
function LiveHeader({ mission: m, events, open, onToggle }: { mission: MissionView; events: TrailEvent[]; open: boolean; onToggle: () => void }): React.JSX.Element {
  // Every agent at work, an agent's own agents included, the latest first: it is the one actually doing something.
  const running = m.runs.filter((r) => !r.ended_at).sort((a, b) => b.started_at.localeCompare(a.started_at))
  const mine = events.filter((e) => !e.session || e.session === m.session)
  const last = mine.at(-1)
  const doing = running[0] ? [...mine].reverse().find((e) => e.call === running[0].id && e.kind !== 'read') : undefined
  const hour = (n: number): string => new Date(n).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return (
    <button type="button" onClick={onToggle} className="flex h-10 w-full shrink-0 items-center gap-2 border-y border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-4 text-left text-body transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--bureau-entete),white_4%)]">
      <ChevronRight className={cn('size-3.5 shrink-0 text-[var(--bureau-ink-muted)] transition-transform duration-120', open && 'rotate-90')} />
      <span className="shrink-0 font-medium text-[var(--bureau-ink-strong)]">{t('mission.live.title')}</span>
      {running.length > 0 ? (
        <>
          <Dot state="active" className="animate-pulse motion-reduce:animate-none" />
          <span className="min-w-0 truncate text-[var(--bureau-ink)]">
            <span className="font-medium">{running[0].agent}</span> · {doing ? (doing.kind === 'edit' ? `${t('mission.feedEdit')} ${doing.file.split('/').pop()}` : doing.description || running[0].description) : running[0].description}
            {running.length > 1 && <span className="text-[var(--bureau-ink-muted)]"> · {t('mission.live.more', { count: running.length - 1 })}</span>}
          </span>
        </>
      ) : (
        <span className="min-w-0 truncate text-[var(--bureau-ink-muted)]">{last ? t('mission.details.quiet', { at: hour(last.at) }) : t('mission.live.idle')}</span>
      )}
    </button>
  )
}
