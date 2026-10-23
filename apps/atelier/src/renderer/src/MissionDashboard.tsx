import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { TrailEvent } from '../../shared/trail'
import { TICKET_STEPS, type MissionView, type NoteEntry, type RunRow, type TicketRow } from '../../shared/entities'
import { Inline } from './AskView'
import { Columns2, FileText, Pencil, Rocket, GitBranch, ListChecks, ListTodo, Maximize2, Rows3, SquareTerminal, X } from '@/components/design/icons'
import { TabPane, type MenuEntry, type ViewDef } from './Dock'
import { activate, close as treeClose, join, open as treeOpen, openTabs, paneOf, panes, place, readTree, resize, single, split, type Node, type Pane, type View } from '../../shared/paneTree'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { formatDuration, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { Prose } from '@/components/design/prose'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { StepStrip } from './MissionMap'
import { outcomeOf } from './LiveTrail'
import PlanView from './PlanView'
import Demo from './Demo'
import MissionReleases from './MissionReleases'
import { ChangeCard, MessengerStyle, readableCommand, SubagentWork, useAgentNow } from './ChatThread'
import { cardClass, glassClass } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Ident } from '@/components/design/misc'
import { Og, type OgName } from '@/components/bureau/og'
import { Button } from '@/components/ui/button'
import { TicketTypeLabel } from '@/components/design/type'

/** Where the mission's conversation is: what a ticket's live work is read from. */
export type Ctx = { chatKey: string; project: string; projectName: string; cwd: string; openInside: (url: string) => void; /** an agent's work, live in the Flux */ showAgent?: (run: string) => void; /** words sent to the brain, as if typed */ say?: (text: string) => void }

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

/** The mission's centre views: every one can be arranged, none closed for good. */
/** The centre's views, and the bottom panel's — the feed and the files written, as an IDE's terminal under everything. */
const CENTRE_VIEWS = ['tickets', 'note', 'releases']
const BOTTOM_VIEWS = ['feed', 'files']

/**
 * The mission's centre as an editor's tabs (Theo, 2026-10-22: « des onglets au centre, comme WebStorm »,
 * « composer l'affichage en splitant en haut, en bas, à droite, à gauche »): « Tickets » and « En direct »
 * always there, each ticket opened in a tab of its own; one pane, or two side by side or one above the
 * other — a tab dragged to an edge, or its menu. The ticket page's own tab panes (Dock.tsx, layout.ts).
 * Each view opens on one line that says what it is for, for whoever discovers it.
 */
export function MissionDashboard({
  mission: m,
  working: _working,
  asking = false,
  ctx,
  opened = null,
  onOpenTicket,
  agentFocus = null,
  events = [],
  area = 'centre',
  only,
}: {
  mission: MissionView
  working: boolean
  asking?: boolean
  ctx: Ctx
  /** the ticket shown in the side panel */
  opened?: string | null
  /** a ticket opens beside, in the side panel (Theo, 2026-10-22: « comme sur Notion ») */
  onOpenTicket: (id: string) => void
  /** an agent asked for from the conversation: « En direct » comes forward on it */
  agentFocus?: { id: string; n: number } | null
  /** the hooks' trail of the mission's conversation: its live feed */
  events?: TrailEvent[]
  /** the centre (the board, the note) or the bottom panel (the feed, the files written) */
  area?: 'centre' | 'bottom'
  /** one view alone, without tabs: the pane beside a desktop window's conversation */
  only?: View
}): React.JSX.Element {
  const now = useNow(m.runs.some((r) => !r.ended_at))
  const bottom = area === 'bottom'
  const VIEWS = bottom ? BOTTOM_VIEWS : CENTRE_VIEWS
  const key = bottom ? `atelier.missionBottom.${m.id}` : `atelier.missionTree.${m.id}`
  // By default the board on the left, the note on the right; under them the feed alone: the rest is the person's
  // to arrange — any pane splits again, right or below (paneTree.ts).
  const fallback = (): Node => (bottom ? single(['feed']) : { split: { axis: 'horizontal', size: 68, a: single(['tickets']), b: single(['note']) } })
  // The tickets as a board or a list, remembered per mission.
  // Alone beside a conversation, its own choice: the pane is narrow.
  const shapeKey = only ? `jarvis.bureau.missionShape.${m.id}` : `atelier.missionShape.${m.id}`
  const [shape, setShape] = useState<'board' | 'list'>(() => {
    try {
      const kept = localStorage.getItem(shapeKey)
      // Alone beside a conversation, the pane is narrow: a list, unless the board was chosen.
      return kept ? (kept === 'list' ? 'list' : 'board') : only ? 'list' : 'board'
    } catch {
      return only ? 'list' : 'board'
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(shapeKey, shape)
    } catch {
      /* not remembered */
    }
  }, [shape, shapeKey])
  const [d, setD] = useState<Node>(() => {
    try {
      return readTree(localStorage.getItem(key), VIEWS, fallback, bottom ? ['files'] : [])
    } catch {
      return fallback()
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(d))
    } catch {
      /* not remembered */
    }
  }, [d, key])
  const [focus, setFocus] = useState<string>(() => panes(d)[0].id)
  const [dragging, setDragging] = useState(false)
  useEffect(() => {
    if (agentFocus && bottom) setD((x) => treeOpen(x, 'feed'))
  }, [agentFocus?.n])
  const ticketOf = (v: View): TicketRow | undefined => (v.startsWith('ticket:') ? m.tickets.find((x) => x.id === v.slice(7)) : undefined)
  const def = (v: View): ViewDef => {
    const x = ticketOf(v)
    if (x) return { id: v, name: `${shortId(ctx.projectName, x.number)} ${x.title}`, Icon: FileText, category: 'document' }
    if (v === 'note') return { id: v, name: t('mission.note'), Icon: ListChecks, category: 'document' }
    if (v === 'feed') return { id: v, name: t('mission.feed'), Icon: SquareTerminal, category: 'tool', notice: m.runs.some((r) => !r.ended_at) ? 'active' : undefined }
    if (v === 'files') return { id: v, name: t('mission.files'), Icon: Pencil, category: 'tool' }
    if (v === 'releases') return { id: v, name: t('mission.releasesTab'), Icon: Rocket, category: 'tool' }
    return { id: v, name: t('mission.tab.tickets'), Icon: ListTodo, category: 'tool' }
  }
  const all: ViewDef[] = VIEWS.map(def)
  const content = (v: View): React.ReactNode => {
    if (v === 'tickets')
      return (
        <div className="flex h-full min-h-0 flex-col">
          {/* Beside a conversation, a list alone: a board doesn't fit a pane. */}
          <div className={cn('flex shrink-0 items-center justify-end px-3 pt-2 pb-2', only && 'hidden')}>
            {/* As a board or as a list (Theo, 2026-10-22: « un toggle pour afficher la vue board ou liste »), kept per mission. */}
            <ToggleGroup type="single" value={shape} onValueChange={(v) => v && setShape(v as 'board' | 'list')} variant="outline" size="sm" className="shrink-0 rounded-none">
              <ToggleGroupItem value="board" aria-label={t('mission.shapeBoard')} title={t('mission.shapeBoard')} className="rounded-none text-muted-foreground data-[state=on]:bg-[var(--bureau-selection)] data-[state=on]:text-foreground">
                <Columns2 className="size-3.5" />
              </ToggleGroupItem>
              <ToggleGroupItem value="list" aria-label={t('mission.shapeList')} title={t('mission.shapeList')} className="rounded-none text-muted-foreground data-[state=on]:bg-[var(--bureau-selection)] data-[state=on]:text-foreground">
                <Rows3 className="size-3.5" />
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
          {shape === 'list' ? (
            <div className={cn('min-h-0 flex-1 overflow-auto', !only && 'px-3 pb-3')}>
              <div className={cn('flex flex-col', !only && cn('border border-[#c3d8ee]', glassClass))}>
                {m.tickets.map((x) => (
                  <TicketLine key={x.id} ticket={x} runs={m.runs.filter((r) => r.ticket === x.id)} now={now} ctx={ctx} onOpen={() => onOpenTicket(x.id)} open={opened === x.id} compact={!!only} />
                ))}
              </div>
            </div>
          ) : (
          <>
          {/* The board's own columns (Tickets.tsx): full height, each on its glass, its state and its count on
              top — the columns read as columns (Theo, 2026-10-22: « reprends ce composant de board »). */}
          <div className="min-h-0 flex-1 overflow-auto px-3 pb-3">
            <div className="flex min-h-full w-max gap-2">
              {COLUMNS.map((c) => {
                const cards = m.tickets.filter(c.has)
                return (
                  <section key={c.id} className={cn('flex w-[280px] shrink-0 flex-col border border-[#c3d8ee]', glassClass)}>
                    <div className="flex h-8 shrink-0 items-center gap-2 px-2.5">
                      <StateLabel state={c.state} label={t(`mission.column.${c.id}`)} large ink />
                      <span className="font-mono text-note text-muted-foreground">{cards.length}</span>
                    </div>
                    <div className="flex flex-col gap-1.5 px-1.5 pb-1.5">
                      {cards.map((x) => (
                        <Card key={x.id} ticket={x} runs={m.runs.filter((r) => r.ticket === x.id)} now={now} ctx={ctx} onOpen={() => onOpenTicket(x.id)} open={opened === x.id} />
                      ))}
                    </div>
                  </section>
                )
              })}
            </div>
          </div>
          </>
          )}
        </div>
      )
    if (v === 'note') return <div className="h-full overflow-y-auto"><NoteTimeline mission={m} /></div>
    if (v === 'releases') return <div className="h-full overflow-y-auto"><MissionReleases mission={m} ctx={ctx} asking={asking} /></div>
    if (v === 'feed') return <AgentsLive mission={m} ctx={ctx} events={events} focus={agentFocus} />
    if (v === 'files') return <div className="flex h-full min-h-0 flex-col"><div className="min-h-0 flex-1"><LiveFiles mission={m} events={events} cwd={ctx.cwd} /></div></div>
    return null
  }
  const menu = (v: View): MenuEntry[][] => {
    const here = paneOf(d, v)
    return [
      [
        { key: 'right', name: t('mission.splitRight'), Icon: Columns2, run: () => here && setD((x) => split(x, v, here.id, 'right')) },
        { key: 'bottom', name: t('mission.splitBottom'), Icon: Rows3, run: () => here && setD((x) => split(x, v, here.id, 'bottom')) },
      ],
      ...(panes(d).length > 1 ? [[{ key: 'join', name: t('mission.join'), Icon: ListTodo, run: () => setD((x) => join(x, v)) }]] : []),
    ]
  }
  const many = panes(d).length > 1
  const pane = (p: Pane): React.JSX.Element => (
    <TabPane
      pane={p}
      focus={focus === p.id}
      isSplit={many}
      defs={def}
      allViews={all}
      openViews={new Set(openTabs(d))}
      closable={(v) => v.startsWith('ticket:')}
      dragging={dragging}
      setDragging={setDragging}
      activate={(v) => {
        setFocus(p.id)
        setD((x) => activate(x, p.id, v))
      }}
      open={(v) => setD((x) => treeOpen(x, v, p.id))}
      close={(v) => setD((x) => treeClose(x, v))}
      place={(v, k) => setD((x) => place(x, v, p.id, k))}
      split={(v, side) => setD((x) => split(x, v, p.id, side))}
      toggleSplit={() => setD((x) => (panes(x).length > 1 ? join(x) : split(x, p.active, p.id, 'right')))}
      reset={() => setD(fallback())}
      menu={menu}
      content={content}
      splitsVertically
    />
  )
  // A split, drawn as two resizable halves; each half a pane or a split again.
  const draw = (n: Node): React.JSX.Element => {
    if ('pane' in n) return pane(n.pane)
    const first = panes(n.split.a)[0].id
    return (
      <ResizablePanelGroup
        key={`${n.split.axis}:${first}`}
        orientation={n.split.axis}
        className="h-full"
        onLayoutChanged={(l) => {
          const size = Object.values(l)[0]
          if (typeof size === 'number' && Math.abs(size - n.split.size) > 0.5) setD((x) => resize(x, first, size))
        }}
      >
        <ResizablePanel defaultSize={String(n.split.size)} minSize="15" className="min-h-0 min-w-0 overflow-hidden">
          {draw(n.split.a)}
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize={String(100 - n.split.size)} minSize="15" className="min-h-0 min-w-0 overflow-hidden">
          {draw(n.split.b)}
        </ResizablePanel>
      </ResizablePanelGroup>
    )
  }
  if (only) return <div className="h-full min-h-0">{content(only)}</div>
  // The panes on their own surfaces: the living terrain they once let through is gone (langage.md, « Le bureau »).
  return (
    <div className="h-full min-h-0">
      {draw(d)}
    </div>
  )
}

export type PeekTab = 'ticket' | 'live' | 'plan' | 'demo' | 'release'

/**
 * A ticket opened from the board, in a window that slides in from the right over the page — Notion's
 * peek (Theo, 2026-10-22: « vraiment une fenêtre qui arrive de la droite comme Notion ») —, its own tabs
 * inside: the ticket (where it stands, the agent at work live, its steps, its text), its plan, its test
 * scenario, its release. Esc or the cross close it; the arrows widen it.
 */
export function TicketPeek({ mission: m, ticketId, ctx, onClose }: { mission: MissionView; ticketId: string | null; ctx: Ctx; onClose: () => void }): React.JSX.Element | null {
  const now = useNow(m.runs.some((r) => !r.ended_at))
  const [tab, setTab] = useState<PeekTab>('ticket')
  const [wide, setWide] = useState(false)
  // The last ticket shown stays while the window slides away: it leaves as smoothly as it came.
  const [shownId, setShownId] = useState<string | null>(ticketId)
  useEffect(() => {
    if (ticketId) setShownId(ticketId)
  }, [ticketId])
  const open = ticketId !== null
  const x = shownId ? m.tickets.find((y) => y.id === shownId) : undefined
  // Mounted off-screen first, then slid in on the next frame: the way in is animated too.
  const [entered, setEntered] = useState(false)
  useEffect(() => {
    if (!open || !x) return setEntered(false)
    let second = 0
    const first = requestAnimationFrame(() => (second = requestAnimationFrame(() => setEntered(true))))
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [open, !!x])
  useEffect(() => setTab('ticket'), [ticketId])
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    // A click outside closes it, as in Notion — but a click on another ticket's card opens that one instead.
    const onDown = (e: PointerEvent): void => {
      const target = e.target as Element | null
      if (!target || box.current?.contains(target) || target.closest('[data-ticket-card],[role=menu],[role=dialog]:not([data-peek])')) return
      onClose()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown, true)
    }
  }, [open, onClose])
  if (!x) return null
  return (
    <div
      ref={box}
      role="dialog"
      data-peek
      aria-label={x.title}
      aria-hidden={!open}
      onTransitionEnd={() => !open && setShownId(null)}
      className={cn(
        // One transform that slides, on the compositor: no layout redone while it moves, nothing that jerks.
        'fixed top-11 right-0 bottom-0 z-40 flex flex-col border-l border-[#9fbbd9] bg-surface-panneau shadow-[-8px_0_24px_rgb(30_70_130/0.25)] will-change-transform motion-safe:transition-transform motion-safe:duration-[220ms] motion-safe:ease-out',
        open && entered ? 'translate-x-0' : 'pointer-events-none translate-x-full',
        wide ? 'w-[min(1100px,calc(100vw-80px))]' : 'w-[min(720px,calc(100vw-80px))]',
      )}
    >
      <TicketSheet mission={m} ticket={x} ctx={ctx} now={now} tab={tab} onTab={setTab} tools={
        <>
          <button type="button" onClick={() => setWide((w) => !w)} title={wide ? t('toolArea.narrow') : t('toolArea.widen')} className="bureau-outil grid size-6 place-items-center">
            <Maximize2 className="size-3.5" />
          </button>
          <button type="button" onClick={onClose} title={t('toolArea.close')} className="bureau-outil grid size-6 place-items-center">
            <X className="size-3.5" />
          </button>
        </>
      } />
    </div>
  )
}

/**
 * A ticket as a property sheet of the time (langage.md, « Le bureau »): on top its number, its kind, its title and
 * its steps as a wizard's progress; under it raised tabs — the ticket, its plan, its test, its release —, each a page.
 * In its own desktop window (TicketWindow), or slid over a screen outside the desktop (TicketPeek).
 */
export function TicketSheet({
  mission: m,
  ticket: x,
  ctx,
  now,
  tab,
  onTab,
  tools,
  events,
  band = true,
}: {
  /** the trail: given, an « En direct » tab shows this ticket's work as it happens */
  events?: TrailEvent[]
  /** its own band on top; without, a host draws the title (the mission's explorer draws it in its address) */
  band?: boolean
  mission: MissionView
  ticket: TicketRow
  ctx: Ctx
  now: number
  tab: PeekTab
  onTab: (t: PeekTab) => void
  /** buttons of its own, top right */
  tools?: React.ReactNode
}): React.JSX.Element {
  const tabs: { id: PeekTab; name: string; icon: OgName }[] = [
    { id: 'ticket', name: t('mission.peek.ticket'), icon: 'ticket' },
    ...(events ? [{ id: 'live' as const, name: t('mission.peek.live'), icon: 'terminal' as const }] : []),
    { id: 'plan', name: t('mission.peek.plan'), icon: 'script-text' },
    { id: 'demo', name: t('mission.peek.demo'), icon: 'traffic-light' },
    { id: 'release', name: t('mission.peek.release'), icon: 'rocket' },
  ]
  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bureau-fenetre,#fff)]">
      <div className="bureau-bandeau flex shrink-0 flex-col gap-2.5 px-4 pt-3 pb-3">
        {band && (
          <span className="flex items-center gap-2">
            <Og name="ticket" size={16} />
            <span className="text-[12.5px] font-semibold text-[#1f4f8f]">{shortId(ctx.projectName, x.number)}</span>
            <TicketTypeLabel type={x.type} />
            <span className="flex-1" />
            {tools}
          </span>
        )}
        <h2 className="text-[17px] leading-tight font-semibold text-[var(--bureau-encre)]">{x.title}</h2>
        <Steps ticket={x} />
        {x.status === 'waiting' && tab !== 'demo' && (
          <span className="flex items-start gap-2 rounded-[3px] border border-[#e8d38a] bg-[linear-gradient(#fff9e3,#ffefc2)] px-2 py-1 text-[12px]">
            <StateLabel state="waitingOnYou" label={t(`mission.wait.${x.wait_kind || 'question'}`)} />
            {x.wait_text && <span className="text-[var(--bureau-encre-douce)]">{x.wait_text}</span>}
          </span>
        )}
      </div>
      {/* Raised tabs, the selected one joined to its page. */}
      <nav className="bureau-onglets flex h-8 shrink-0 items-end gap-0.5 px-3" role="tablist">
        {tabs.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={tab === p.id} onClick={() => onTab(p.id)} className="bureau-onglet flex h-7 items-center gap-1.5 px-3 text-[12px]">
            <Og name={p.icon} size={14} />
            {p.name}
          </button>
        ))}
      </nav>
      <div className="bureau-page min-h-0 flex-1 overflow-y-auto">
        {tab === 'ticket' && <TicketDetail key={x.id} ticket={x} runs={m.runs} now={now} ctx={ctx} bare />}
        {tab === 'live' && events && (
          <div className="flex h-full min-h-0 flex-col">
            <AgentsLive mission={m} ctx={ctx} events={events} ticket={x.id} />
          </div>
        )}
        {tab === 'plan' &&
          (x.plan?.trim() ? (
            <PlanView text={x.plan} document={<div className="px-6 py-5"><Prose text={x.plan} /></div>} />
          ) : (
            <PaneEmpty icon="script-text" text={t('mission.peek.noPlan')} />
          ))}
        {tab === 'demo' && <TicketDemo ticket={x} ctx={ctx} />}
        {tab === 'release' && <TicketRelease ticket={x} runs={m.runs} ctx={ctx} mission={m} />}
      </div>
    </div>
  )
}

/** A ticket's file in the mission's folder, read as it changes: its plan, its test scenario. */
/**
 * The ticket's demo as the ticket page shows it: its steps, what the AI saw, its screenshots, yours to tick. Above
 * it, « Lancer la démo IA »: the brain is asked to send its demo agent to play it (Theo, 2026-10-22: « je n'ai plus
 * le bouton pour lancer les tests avec l'IA ») — the mission's brain decides, the button only says it for you.
 */
function TicketDemo({ ticket: x, ctx }: { ticket: TicketRow; ctx: Ctx }): React.JSX.Element | null {
  const [state, setState] = useState<{ played: boolean; running: boolean } | null>(null)
  const [asked, setAsked] = useState(false)
  useEffect(() => {
    let alive = true
    const read = (): void =>
      void window.atelier.demo(x.id).then((r) => alive && setState({ played: r.attempts.length > 0, running: r.attempts.some((a) => a.state === 'running') }))
    read()
    const timer = setInterval(read, 3000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [x.id])
  if (!state) return null
  const id = shortId(ctx.projectName, x.number)
  const waitingTest = x.status === 'waiting' && x.wait_kind === 'test'
  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Read in the order of a test (Theo, 2026-10-24: « tu comprends ce qu'on doit faire ? »): one sentence on what
          to do, the steps the AI played, then the decision at the bottom, where a task ends. */}
      {state.played && (
        <p className={cn('shrink-0 border-b px-4 py-2.5 text-[13px] font-semibold', waitingTest ? 'border-[#ecd896] bg-[#fffaee] text-[#6b4a00]' : 'border-[#d6e5f5] bg-[#f4f8fd] text-[var(--bureau-encre)]')}>
          {x.demo ? t('mission.action.played', { ok: x.demo.ok, total: x.demo.total }) : ''}
          {waitingTest && ` ${t('mission.action.lead')}`}
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {state.played ? <Demo ticket={x.id} plain /> : <PaneEmpty icon="traffic-light" text={t('mission.peek.noDemo')} />}
      </div>
      {/* The foot: replay on the left, a link; the decision on the right, when the ticket waits on your test. */}
      {ctx.say && (state.played || waitingTest) && (
        <footer className={cn('flex shrink-0 flex-wrap items-center gap-2 border-t px-4 py-2.5', waitingTest ? 'border-[#ecd896] bg-[linear-gradient(#fffaea,#fff3cf)]' : 'border-[#c3d8ee] bg-[#f4f8fd]')}>
          {state.played && (
            <button type="button" disabled={state.running || asked} onClick={() => (ctx.say?.(t('mission.demoAsk', { id })), setAsked(true))} className="text-[12px] text-[var(--bureau-lien)] hover:underline disabled:text-[var(--bureau-encre-pale)] disabled:no-underline">
              {state.running ? t('mission.demoRunning') : asked ? t('mission.demoAsked') : t('mission.action.replay')}
            </button>
          )}
          <span className="flex-1" />
          {waitingTest && (
            <>
              <Button
                variant="gel"
                size="sm"
                className="h-8 gap-1.5 px-3 text-[12.5px]"
                title={t('mission.action.notOkHint')}
                onClick={(e) => (e.currentTarget as HTMLElement).closest('.bureau-fenetre')?.querySelector<HTMLTextAreaElement>('#mission-conversation textarea')?.focus()}
              >
                <Og name="exclamation" size={14} />
                {t('mission.action.notOk')}
              </Button>
              <Button variant="gel-vert" size="sm" className="h-8 gap-1.5 px-3 text-[12.5px]" title={t('mission.action.okHint')} onClick={() => ctx.say?.(t('mission.action.ok', { id }))}>
                <Og name="tick" size={14} />
                {t('mission.action.okButton')}
              </Button>
            </>
          )}
        </footer>
      )}
    </div>
  )
}

/**
 * Its release, seen from the ticket: each time it went through the release step, what it handed back.
 * A release belongs to the mission (it may carry several tickets, one in the middle to unblock the next);
 * the ticket shows the ones it went out in.
 */
function TicketRelease({ ticket: x, runs, ctx, mission }: { ticket: TicketRow; runs: RunRow[]; ctx: Ctx; mission: MissionView }): React.JSX.Element {
  const mine = runs.filter((r) => r.ticket === x.id && r.step === 'release' && !r.parent)
  return (
    <div className="flex flex-col">
      {/* Where it went, as declared; then what each release agent handed back. */}
      <MissionReleases mission={mission} ctx={ctx} ticket={x.id} />
      {mine.length > 0 && (
        <div className="flex flex-col gap-1 px-5 pb-5">
          {mine.map((r) => (
            <DoneStep key={r.id} run={r} ctx={ctx} />
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * « Flux » (Theo, 2026-10-22: « voir en live l'historique de toutes les commandes faites par Jarvis et ses
 * sous-agents, un peu comme un live Twitch »): every command and every file changed, by the brain or an agent,
 * one line each as it lands, the newest at the bottom; the view follows unless you scrolled up to read.
 * From the hooks (main/trail.ts): facts, never what anyone says.
 */
export function MissionFeed({
  mission: m,
  events,
  cwd,
  focus = null,
  working = false,
  asking = false,
  ticket,
}: {
  /** one ticket's work only: its agents and theirs */
  ticket?: string
  mission: MissionView
  events: TrailEvent[]
  cwd: string
  focus?: { id: string; n: number } | null
  /** the brain's turn runs */
  working?: boolean
  /** a question of the mission waits on you */
  asking?: boolean
}): React.JSX.Element {
  // Which agent the feed follows ('' for all): picked on its chips, or asked for from the conversation.
  const [only, setOnly] = useState<string>(focus?.id ?? '')
  useEffect(() => {
    if (focus) setOnly(focus.id)
  }, [focus?.n])
  // An agent and the agents it started (an implementer and its builders).
  const family = (id: string): Set<string> => {
    const out = new Set([id])
    for (let grew = true; grew; ) {
      grew = false
      for (const r of m.runs) if (r.parent && out.has(r.parent) && !out.has(r.id)) (out.add(r.id), (grew = true))
    }
    return out
  }
  const kept = only && only !== 'brain' ? family(only) : null
  const ofTicket = ticket ? new Set(m.runs.filter((r) => !r.parent && r.ticket === ticket).flatMap((r) => [...family(r.id)])) : null
  // A command arrives twice, at its start and at its end: its line is its last word.
  const lines: TrailEvent[] = []
  const byId = new Map<string, number>()
  for (const e of events) {
    if (e.session && e.session !== m.session) continue
    if (e.kind === 'read') continue
    if (only === 'brain' ? !!e.call : kept && !kept.has(e.call)) continue
    if (ofTicket && !ofTicket.has(e.call)) continue
    if (e.kind === 'command' && e.id) {
      const k = byId.get(e.id)
      if (k !== undefined) {
        lines[k] = { ...lines[k], ...e, at: lines[k].at }
        continue
      }
      byId.set(e.id, lines.length)
    }
    lines.push(e)
  }
  const who = (e: TrailEvent): string => (e.call ? m.runs.find((r) => r.id === e.call)?.agent || 'agent' : t('mission.brain'))
  const box = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  // The newest on top (Theo, 2026-10-22: « du plus récent au plus ancien »): it stays in view while you are at
  // the top; scrolled down to read, what arrives doesn't move you.
  useEffect(() => {
    const el = box.current
    if (el && pinned.current) el.scrollTop = 0
  }, [lines.length, lines.at(-1)?.state])
  const newestFirst = [...lines].reverse()
  const [open, setOpen] = useState<string | null>(null)
  const rel = (f: string): string => (cwd && f.startsWith(`${cwd}/`) ? f.slice(cwd.length + 1) : f.split('/').slice(-2).join('/'))
  const top = m.runs.filter((r) => !r.parent && (!ticket || r.ticket === ticket))
  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* The agents, one chip each — those at work pulse —: a click follows one (« En direct » folded in here). */}
      {(
        // One line that scrolls sideways, never wraps (Theo, 2026-10-22: « du scroll plutôt qu'un retour à la ligne »);
        // the files' toggle stays put on the right.
        <div className="bureau-outils flex shrink-0 items-center gap-2 py-1 pr-2">
          <div
            className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto pl-1.5 [scrollbar-width:none]"
            onWheel={(e) => {
              // A mouse's wheel scrolls it too, not only a trackpad.
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY
            }}
          >
          <Chip on={!only} onClick={() => setOnly('')} label={t('mission.feedAll')} />
          {!ticket && <Chip on={only === 'brain'} onClick={() => setOnly('brain')} label={`${t('mission.brain')} · ${asking ? t('mission.brainAsks') : working ? t('mission.brainWorking') : t('mission.brainFree')}`} state={asking ? 'waitingOnYou' : working ? 'active' : 'pending'} />}
          {top.map((r) => (
            <Chip
              key={r.id}
              on={only === r.id}
              onClick={() => setOnly(r.id)}
              label={`${r.agent}${r.description ? ` · ${r.description}` : ''}`}
              state={!r.ended_at ? 'active' : r.outcome === 'failed' ? 'error' : r.outcome === 'asks' ? 'waitingOnYou' : r.outcome === 'stopped' ? 'stopped' : 'done'}
            />
          ))}
          </div>
        </div>
      )}
    <div
      ref={box}
      onScroll={(e) => {
        const el = e.currentTarget
        pinned.current = el.scrollTop < 40
      }}
      // A console of the time (langage.md, « Le bureau »): Cascadia Mono on a grey-black, never pure black.
      className="bureau-console h-full overflow-y-auto px-3 py-2.5 font-mono text-[12px]"
    >
      {lines.length === 0 && (
        <p className="flex flex-col gap-1.5">
          <span>
            <span className="text-[#8fd3ff]">{t('mission.feedPrompt')}</span>
            <span className="bureau-curseur ml-1 inline-block h-[13px] w-[7px] translate-y-[2px] bg-[#cfd8e3]" />
          </span>
          <span className="font-sans text-[12px] text-[#8b97a5]">{t('mission.feedEmpty')}</span>
        </p>
      )}
      {newestFirst.map((e, k) => {
        const key = `${e.id ?? e.file}:${lines.length - 1 - k}`
        const state: StateName = e.kind === 'edit' ? 'done' : e.state === 'running' ? 'active' : e.state === 'failed' ? 'error' : 'done'
        return (
          <div key={key} className="anim-arrive flex flex-col">
            <button
              type="button"
              onClick={() => setOpen((o) => (o === key ? null : key))}
              className="-mx-1 flex min-w-0 items-start gap-2 rounded-sm px-1 py-[3px] text-left hover:bg-white/[0.07]"
            >
              <span className="shrink-0 text-[#6f7c8a] tabular-nums">{new Date(e.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
              <span className={cn('w-[84px] shrink-0 truncate', e.call ? 'text-[#8fd3ff]' : 'text-[#f2d77e]')}>{who(e)}</span>
              <StateIcon state={state} size={10} muted={state === 'done'} className="mt-[3px] shrink-0" />
              {/* One line each (Theo, 2026-10-22: « n'affiche pas une commande en entier ») — the whole of it on a click. */}
              <span className={cn('min-w-0 flex-1 truncate', e.state === 'failed' ? 'text-[#ff9a8a]' : 'text-[#d6dde6]')}>
                {e.kind === 'edit' ? `${t('mission.feedEdit')} ${rel(e.file)}` : e.description || readableCommand(e.command ?? '', cwd)}
              </span>
            </button>
            {open === key && <FeedDetail event={e} cwd={cwd} />}
          </div>
        )
      })}
    </div>
    </div>
  )
}

/**
 * The mission's journal of agents (Theo, 2026-10-24: « qu'on comprenne qu'on a affaire à un journal qui recense le
 * travail des agents », « pas de cadre pour chaque agent », as the current Jarvis shows them): one line each, the
 * newest on top — when it started, its state, its role, its ticket, its task, how long, how it ended —; a click opens
 * its work just under it, in the conversation's rows. The brain's own last gestures, lines too.
 */
export function AgentsLive({ mission: m, ctx, events, ticket, focus = null }: { mission: MissionView; ctx: Ctx; events: TrailEvent[]; ticket?: string; focus?: { id: string; n: number } | null }): React.JSX.Element {
  const now = useNow(m.runs.some((r) => !r.ended_at))
  const runs = m.runs.filter((r) => !r.parent && (!ticket || r.ticket === ticket)).sort((a, b) => b.started_at.localeCompare(a.started_at))
  // A command arrives at its start and at its end: its line is its last word.
  const brainAll: TrailEvent[] = []
  const seen = new Map<string, number>()
  for (const e of events) {
    if (ticket || e.call || (e.session && e.session !== m.session) || e.kind === 'read') continue
    const k = e.kind === 'command' && e.id ? seen.get(e.id) : undefined
    if (k !== undefined) brainAll[k] = { ...brainAll[k], ...e, at: brainAll[k].at }
    else {
      if (e.kind === 'command' && e.id) seen.set(e.id, brainAll.length)
      brainAll.push(e)
    }
  }
  const brain = brainAll.slice(-4).reverse()
  if (runs.length === 0 && brain.length === 0) return <PaneEmpty icon="user" text={t(ticket ? 'mission.agents.noneTicket' : 'mission.agents.none')} />
  const hour = (iso: string | number): string => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-white py-1.5">
      <p className="px-3 pb-1.5 text-[11.5px] text-[var(--bureau-encre-pale)]">{t('mission.agents.journal', { count: runs.length })}</p>
      {runs.map((r) => (
        <AgentRun key={r.id} run={r} mission={m} ctx={ctx} now={now} focus={focus} hour={hour(r.started_at)} />
      ))}
      {brain.length > 0 && (
        <>
          <p className="mt-2 border-t border-[#e3edf7] px-3 pt-2 pb-1 text-[11.5px] text-[var(--bureau-encre-pale)]">{t('mission.agents.brainLast')}</p>
          {brain.map((e, k) => (
            <span key={`${e.id ?? e.file}:${k}`} className="grid grid-cols-[42px_16px_minmax(0,1fr)_auto] items-center gap-2 px-3 py-1 text-[12.5px]">
              <span className="text-[11.5px] text-[var(--bureau-encre-pale)] tabular-nums">{hour(e.at)}</span>
              <Og name="brain" size={14} />
              <span className="min-w-0 truncate text-[var(--bureau-encre)]">{e.kind === 'edit' ? `${t('mission.feedEdit')} ${e.file.split('/').pop()}` : e.description || readableCommand(e.command ?? '', ctx.cwd)}</span>
              {e.kind === 'command' && <span className={cn('text-[11.5px]', e.state === 'failed' ? 'text-[var(--bureau-danger)]' : 'text-[var(--bureau-encre-pale)]')}>{outcomeOf(e).text}</span>}
            </span>
          ))}
        </>
      )}
    </div>
  )
}

/** One agent's line in the journal; its work under it once opened, set in along a dotted branch. */
function AgentRun({ run: r, mission: m, ctx, now, focus, hour }: { run: RunRow; mission: MissionView; ctx: Ctx; now: number; focus: { id: string; n: number } | null; hour: string }): React.JSX.Element {
  const running = !r.ended_at
  // Folded by default, at work or not (Theo, 2026-10-24); a click, or « Voir en direct » from the conversation, opens it.
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (focus?.id !== r.id) return
    setOpen(true)
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [focus?.n])
  const x = m.tickets.find((y) => y.id === r.ticket)
  const state: StateName = running ? 'active' : r.outcome === 'failed' ? 'error' : r.outcome === 'asks' ? 'waitingOnYou' : r.outcome === 'stopped' ? 'stopped' : 'done'
  const ms = (r.ended_at ? Date.parse(r.ended_at) : now) - Date.parse(r.started_at)
  const ended = running ? t('mission.agents.working') : t(`mission.agents.outcome.${r.outcome || 'done'}` as Parameters<typeof t>[0])
  return (
    <div ref={box} className="flex min-w-0 flex-col">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn('grid grid-cols-[42px_16px_minmax(0,1fr)_auto] items-center gap-2 px-3 py-1.5 text-left text-[12.5px] hover:bg-[var(--bureau-survol)]', open && 'bg-[var(--bureau-selection)]')}
      >
        <span className="text-[11.5px] text-[var(--bureau-encre-pale)] tabular-nums">{hour}</span>
        <StateIcon state={state} size={14} />
        <span className="flex min-w-0 items-baseline gap-2">
          <b className="shrink-0 font-semibold text-[var(--bureau-encre)]">{r.agent}</b>
          {x && <span className="shrink-0 font-semibold text-[#1f4f8f]">{shortId(ctx.projectName, x.number)}</span>}
          <span className="min-w-0 truncate text-[var(--bureau-encre-douce)]">{r.description}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2 text-[11.5px] text-[var(--bureau-encre-pale)] tabular-nums">
          <span className={cn(state === 'error' && 'text-[var(--bureau-danger)]', state === 'waitingOnYou' && 'text-[var(--bureau-attention)]', running && 'text-[var(--bureau-actif)]')}>{ended}</span>
          {formatDuration(Math.max(0, ms))}
        </span>
      </button>
      {open && (
        <div className="bureau-branche mb-1.5 ml-[71px] pr-3 pl-3">
          {/* Its own words, not Jarvis's: outside Messenger's style; its hand-back is its last message, once. */}
          <MessengerStyle.Provider value={false}>
            <SubagentWork chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={r.id} running={running} onOpenInside={ctx.openInside} compact />
          </MessengerStyle.Provider>
        </div>
      )}
    </div>
  )
}

/** An agent's chip at the top of the feed: its state, its name and task; the one followed lit. */
function Chip({ on, onClick, label, state }: { on: boolean; onClick: () => void; label: string; state?: StateName }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} title={label} aria-pressed={on} className="bureau-outil flex h-6 max-w-[260px] shrink-0 items-center gap-1.5 px-2 text-[12px]">
      {state && <StateIcon state={state} size={11} muted={state === 'done' || state === 'stopped'} />}
      <span className="truncate">{label}</span>
    </button>
  )
}

/**
 * A feed line opened: a small terminal — its command with the paths made short and its result in words, its
 * output in a dark frame of its own —, or a file's change with its lines, green and red as in Modifs.
 */
/**
 * The files the mission's agents are writing, live (Theo, 2026-10-22: « un affichage comme actuellement dans Jarvis,
 * inutile d'afficher tout »): each change as the conversation shows one — the file, its count, its first lines
 * coloured —, the newest on top, with who wrote it and when.
 */
function LiveFiles({ mission: m, cwd }: { mission: MissionView; events: TrailEvent[]; cwd: string }): React.JSX.Element {
  const files = useLiveFiles(m.folder || cwd)
  if (files.length === 0) return <PaneEmpty icon="documents-stack" text={t('mission.filesEmpty')} />
  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto px-3 py-3">
      {files.map((x) => (
        <div key={x.path} className="anim-arrive flex min-w-0 flex-col gap-1">
          <span className="px-1 text-[11px] text-[var(--bureau-encre-pale)] tabular-nums">
            {x.at ? new Date(x.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : t('mission.filesBefore')}
            {' · '}
            {x.committed ? t('mission.filesCommitted') : t('mission.filesUncommitted')}
          </span>
          <ChangeCard file={x.path} path={`${m.folder || cwd}/${x.path}`} lines={x.lines} />
        </div>
      ))}
    </div>
  )
}

/** An activity with nothing yet, as an empty folder in the Explorer: its icon, a line of what will come. */
export function PaneEmpty({ icon, text }: { icon: OgName; text: string }): React.JSX.Element {
  return (
    <div className="flex h-full min-h-24 flex-col items-center justify-center gap-2 px-6 text-center">
      <Og name={icon} size={24} className="opacity-60" />
      <p className="max-w-[46ch] text-[12.5px] text-[var(--bureau-encre-douce)]">{text}</p>
    </div>
  )
}

/**
 * The files the mission changed, one line each — its name, its folder, its count, when —, the newest on top: the live
 * pane's right side, every change in sight; a click opens it whole in « Fichiers ».
 */
export function LiveFileList({ mission: m, cwd, onOpen }: { mission: MissionView; cwd: string; onOpen: () => void }): React.JSX.Element {
  const files = useLiveFiles(m.folder || cwd)
  if (files.length === 0) return <PaneEmpty icon="documents-stack" text={t('mission.filesEmptyShort')} />
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto py-1">
      {files.map((x) => {
        const plus = x.lines.filter((l) => l.sign === '+').length
        const minus = x.lines.filter((l) => l.sign === '-').length
        const dir = x.path.includes('/') ? x.path.slice(0, x.path.lastIndexOf('/')) : ''
        return (
          <button key={x.path} type="button" onClick={onOpen} title={x.path} className="anim-arrive flex min-w-0 items-center gap-2 px-2.5 py-1 text-left text-[12px] hover:bg-[var(--bureau-survol)]">
            <Og name="document--pencil" size={14} />
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate font-semibold text-[var(--bureau-lien)]">{x.path.split('/').pop()}</span>
              {dir && <span className="truncate text-[11px] text-[var(--bureau-encre-pale)]">{dir}</span>}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">
              <span className="text-[#2e8a1f]">+{plus}</span> {minus > 0 && <span className="text-[#c4381f]">−{minus}</span>}
            </span>
            {x.at > 0 && <span className="shrink-0 text-[11px] text-[var(--bureau-encre-pale)] tabular-nums">{new Date(x.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>}
          </button>
        )
      })}
    </div>
  )
}

type LiveFile = { path: string; at: number; committed: boolean; lines: { sign: '+' | '-' | ' '; text: string }[] }

/**
 * The files the mission changed, read from its folder and git, not from the agents' tools (Theo, 2026-10-23: « je ne
 * vois aucun fichier modifié en live », « fais quelque chose de robuste »): an agent that writes through a script, a
 * formatter or a generator changes files all the same. Every 2 s, the branch against main and what lies uncommitted;
 * a file whose count of lines changed is seen anew goes on top with the time it was seen. Its lines: what is
 * uncommitted when there is some — the work as it happens —, else what the branch brings.
 */
function useLiveFiles(cwd: string): LiveFile[] {
  const [files, setFiles] = useState<LiveFile[]>([])
  useEffect(() => {
    if (!cwd) return
    let alive = true
    const seen = new Map<string, { sig: string; at: number; lines: LiveFile['lines']; committed: boolean }>()
    let first = true
    const read = async (): Promise<void> => {
      const d = await window.atelier.repoBranchDiff(cwd).catch(() => null)
      if (!alive || !d) return
      const now = Date.now()
      const loose = new Map(d.uncommitted.map((f) => [f.path, f]))
      const all = new Set([...d.files.map((f) => f.path), ...loose.keys()])
      const branch = new Map(d.files.map((f) => [f.path, f]))
      for (const path of all.keys()) {
        const u = loose.get(path)
        const c = branch.get(path)
        const sig = `${c ? `${c.additions}/${c.deletions}` : ''}|${u ? `${u.additions}/${u.deletions}` : ''}`
        const was = seen.get(path)
        if (was && was.sig === sig) continue
        const diff = await window.atelier.repoFileDiff(cwd, path, u ? 'travail' : 'branche').catch(() => ({ text: '' }))
        if (!alive) return
        const lines = diff.text
          .split('\n')
          .filter((l) => !l.startsWith('@@') && !l.startsWith('\\'))
          .map((l) => ({ sign: (l[0] === '+' || l[0] === '-' ? l[0] : ' ') as '+' | '-' | ' ', text: l.slice(1) }))
        seen.set(path, { sig, at: first ? 0 : now, lines, committed: !u })
      }
      for (const path of [...seen.keys()]) if (!all.has(path)) seen.delete(path)
      first = false
      setFiles(
        [...seen.entries()]
          .map(([path, x]) => ({ path, at: x.at, committed: x.committed, lines: x.lines }))
          .sort((a, b) => b.at - a.at || a.path.localeCompare(b.path)),
      )
    }
    void read()
    const timer = setInterval(() => void read(), 2000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [cwd])
  return files
}

function FeedDetail({ event: e, cwd }: { event: TrailEvent; cwd: string }): React.JSX.Element {
  const short = (text: string): string => (cwd ? text.split(cwd).join('.') : text).replace(/\/(?:private\/)?tmp\/[^\s'"]+\/scratchpad\//g, '…/')
  if (e.kind === 'edit') {
    const lines = (e.hunks ?? []).flatMap((h) => h.lines)
    const added = lines.filter((l) => l.startsWith('+')).length
    const removed = lines.filter((l) => l.startsWith('-')).length
    return (
      <div className="mt-0.5 mb-2 overflow-hidden border border-white/[0.1] bg-black/45 font-mono">
        <div className="flex items-center gap-2 border-b border-white/[0.07] px-3 py-1.5 text-note">
          <span className="min-w-0 flex-1 truncate text-foreground/85">{short(e.file)}</span>
          <span className="text-[var(--diff-ajout-texte)]">+{added}</span>
          <span className="text-[var(--diff-retrait-texte)]">−{removed}</span>
        </div>
        <div className="max-h-64 overflow-auto py-1 text-[11px] leading-[18px]">
          {lines.slice(0, 200).map((l, i) => (
            <div
              key={i}
              className={cn(
                'px-3 whitespace-pre',
                l.startsWith('+') ? 'bg-[var(--diff-ajout-fond)] text-[var(--diff-ajout-texte)]' : l.startsWith('-') ? 'bg-[var(--diff-retrait-fond)] text-[var(--diff-retrait-texte)]' : 'text-muted-foreground',
              )}
            >
              {l || ' '}
            </div>
          ))}
        </div>
      </div>
    )
  }
  const result = outcomeOf(e)
  return (
    <div className="mt-0.5 mb-2 overflow-hidden border border-white/[0.1] bg-black/45 font-mono">
      <div className="flex items-start gap-3 border-b border-white/[0.07] px-3 py-1.5 text-note">
        <span className="min-w-0 flex-1 break-all text-foreground/85">
          <span className="text-muted-foreground/70">$ </span>
          {short(e.command ?? '')}
        </span>
        <span className={cn('shrink-0 font-sans', result.tone === 'ko' ? 'text-etat-danger-texte' : result.tone === 'running' ? 'text-etat-actif-texte' : 'text-etat-succes-texte')}>{result.text}</span>
      </div>
      {e.output?.trim() ? (
        <pre className="max-h-64 overflow-auto px-3 py-2 text-[11px] leading-[18px] whitespace-pre-wrap text-muted-foreground">{short(e.output.trim())}</pre>
      ) : (
        <p className="px-3 py-2 font-sans text-note text-muted-foreground/70">{e.state === 'running' ? t('mission.feedRunning') : t('mission.feedNoOutput')}</p>
      )}
    </div>
  )
}

const COLUMNS: { id: 'upcoming' | 'running' | 'waiting' | 'shipped'; state: StateName; has: (x: TicketRow) => boolean }[] = [
  { id: 'upcoming', state: 'todo', has: (x) => !x.status || x.status === 'upcoming' },
  { id: 'running', state: 'inProgress', has: (x) => x.status === 'running' },
  { id: 'waiting', state: 'waitingOnYou', has: (x) => x.status === 'waiting' },
  { id: 'shipped', state: 'done', has: (x) => x.status === 'shipped' || x.status === 'dropped' },
]

/** A ticket as a line of the list: its id, its title, its steps, where it stands, and what happens now. */
function TicketLine({ ticket: x, runs, now, ctx, onOpen, open = false, compact = false }: { ticket: TicketRow; runs: RunRow[]; now: number; ctx: Ctx; onOpen: () => void; open?: boolean; /** narrow, beside a conversation: two lines */ compact?: boolean }): React.JSX.Element {
  const active = runs.filter((r) => !r.ended_at).at(-1)
  const column = COLUMNS.find((c) => c.has(x)) ?? COLUMNS[0]
  const dropped = x.status === 'dropped'
  const state = <StateLabel state={x.status === 'shipped' ? 'done' : column.state} label={dropped ? t('mission.ticketStatus.dropped') : t(`mission.column.${column.id}`)} />
  const now_ = active ? (
    <LiveLine run={active} now={now} ctx={ctx} />
  ) : x.demo ? (
    <DemoBadge demo={x.demo} />
  ) : x.status === 'waiting' && x.wait_text ? (
    <span className="min-w-0 truncate text-muted-foreground">{x.wait_text}</span>
  ) : null
  if (compact) {
    // Its state in words, as a label of its tone: where it is and who it waits on (Theo, 2026-10-24: « on ne voit
    // pas bien l'état des tickets »).
    const label = dropped
      ? t('mission.ticketStatus.dropped')
      : x.status === 'waiting'
        ? t(`mission.wait.${x.wait_kind || 'question'}`)
        : x.status === 'running' && x.step
          ? `${t(`mission.column.${column.id}`)} · ${t(`mission.step.${x.step}` as Parameters<typeof t>[0])}`
          : t(`mission.column.${column.id}`)
    const tone = dropped || x.status === 'upcoming' ? 'avenir' : x.status === 'waiting' ? 'attention' : x.status === 'shipped' ? 'livre' : 'actif'
    return (
      <button
        type="button"
        onClick={onOpen}
        className={cn('flex min-w-0 flex-col gap-1.5 border-b border-[#e3edf7] px-3 py-2.5 text-left last:border-b-0 hover:bg-[var(--bureau-survol)]', open && 'bg-[var(--bureau-selection)]')}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <StateIcon state={x.status === 'shipped' ? 'done' : column.state} size={16} />
          <span className="shrink-0 text-[12.5px] font-semibold text-[#1f4f8f]">{shortId(ctx.projectName, x.number)}</span>
          <span className={cn('min-w-0 flex-1 truncate text-[13px] text-[var(--bureau-encre)]', dropped && 'text-[var(--bureau-encre-pale)] line-through')}>{x.title}</span>
          <span className="bureau-etiquette shrink-0 px-2 py-0.5 text-[11.5px] font-semibold" data-ton={tone}>{label}</span>
        </span>
        <span className="flex min-w-0 items-center gap-3 pl-[26px]">
          <StepBar ticket={x} />
          {now_ && <span className="flex min-w-0 flex-1 items-center gap-2 text-[12px] text-[var(--bureau-encre-douce)]">{now_}</span>}
        </span>
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'flex h-11 min-w-0 items-center gap-3 border-b border-[#e3edf7] px-3 text-left last:border-b-0 hover:bg-[var(--bureau-survol)]',
        open && 'bg-[var(--bureau-selection)]',
        active && 'pouls-interne',
      )}
    >
      <span className="w-[64px] shrink-0"><Ident>{shortId(ctx.projectName, x.number)}</Ident></span>
      <span className={cn('min-w-0 flex-1 truncate text-ui', dropped && 'text-muted-foreground line-through')}>{x.title}</span>
      <StepStrip ticket={x} />
      <span className="w-[110px] shrink-0">{state}</span>
      <span className="flex w-[260px] shrink-0 items-center gap-2 text-note">{now_}</span>
    </button>
  )
}

/** A ticket's card (the board's glass): its id, its title, its steps; while an agent works on it, what it does right now; what it waits on you for. */
function Card({ ticket: x, runs, now, ctx, onOpen, open = false }: { ticket: TicketRow; runs: RunRow[]; now: number; ctx: Ctx; onOpen: () => void; open?: boolean }): React.JSX.Element {
  const active = runs.filter((r) => !r.ended_at).at(-1)
  const dropped = x.status === 'dropped'
  // Every card the same height, the same three lines (Theo, 2026-10-22: « elles doivent avoir la même hauteur
  // toujours ») — what it is, its title on two lines kept, and where it stands, a line always there.
  const where = x.status === 'shipped' ? t('mission.ticketStatus.shipped') : dropped ? t('mission.ticketStatus.dropped') : x.detail === 'rough' && x.status === 'upcoming' ? t('mission.rough') : x.step ? t(`mission.step.${x.step}`) : t('mission.ticketStatus.upcoming')
  return (
    <button
      type="button"
      data-ticket-card
      onClick={onOpen}
      className={cn(
        cardClass,
        'flex h-[118px] min-w-0 flex-col px-3 pt-2.5 text-left outline-none hover:border-[#a9c6e6] focus-visible:ring-2 focus-visible:ring-ring/50',
        active && 'pouls-interne',
        x.status === 'waiting' && 'border-etat-attention/45 dark:border-etat-attention/45',
        open && 'border-foreground/40 dark:border-foreground/40',
      )}
    >
      <span className="flex h-5 shrink-0 items-center gap-2">
        <Ident>{shortId(ctx.projectName, x.number)}</Ident>
        <TicketTypeLabel type={x.type} />
        <span className="flex-1" />
        {/* The step at work, read at a glance (Theo, 2026-10-23: « savoir d'un coup d'œil quelle étape du ticket est
            en train d'être faite »): its word and its place among the steps, in the active tone. */}
        {x.status === 'running' && x.step ? (
          <StateLabel state="active" label={`${where.charAt(0).toUpperCase()}${where.slice(1)} · ${TICKET_STEPS.indexOf(x.step) + 1}/${TICKET_STEPS.length}`} />
        ) : (
          <span className="font-mono text-note text-muted-foreground">{where}</span>
        )}
      </span>
      <span className={cn('mt-1.5 line-clamp-2 h-9 shrink-0 text-ui leading-[18px]', dropped && 'text-muted-foreground line-through')}>{x.title}</span>
      <span className="mt-auto flex h-9 shrink-0 items-center gap-2.5 border-t border-[#d6e5f5]">
        <StepStrip ticket={x} />
        {active ? (
          <LiveLine run={active} now={now} ctx={ctx} />
        ) : x.status === 'waiting' ? (
          <span className="flex min-w-0 flex-1 items-center gap-2 text-note">
            <StateLabel state="waitingOnYou" label={t(`mission.wait.${x.wait_kind || 'question'}`)} />
            {x.demo ? <DemoBadge demo={x.demo} /> : x.wait_text && <span className="min-w-0 truncate text-muted-foreground">{x.wait_text}</span>}
          </span>
        ) : x.demo ? (
          <DemoBadge demo={x.demo} />
        ) : null}
      </span>
    </button>
  )
}

/**
 * Its AI demo, at a glance on its card (Theo, 2026-10-22: « je n'avais pas vu qu'il avait fait la démo, la card
 * affichait encore À tester »): passed, failed or running, and how many steps went through.
 */
export function DemoBadge({ demo }: { demo: NonNullable<TicketRow['demo']> }): React.JSX.Element {
  const state: StateName = demo.state === 'running' ? 'active' : demo.state === 'passed' ? 'done' : demo.state === 'toTest' ? 'pending' : 'error'
  return (
    <span className={cn('flex min-w-0 shrink-0 items-center gap-1.5 text-[12px]', state === 'done' ? 'text-[#2e7a1f]' : state === 'error' ? 'text-[var(--bureau-danger)]' : 'text-[var(--bureau-encre-douce)]')}>
      <Og name="traffic-light" size={14} />
      <span className="tabular-nums">{t('mission.demoBadge', { ok: demo.ok, total: demo.total })}</span>
    </span>
  )
}

/** What the agent at work does right now (« Modifie shoppingList.js »), read from its own log, and since when. */
function LiveLine({ run, now, ctx }: { run: RunRow; now: number; ctx: Ctx }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, run.id, true)
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2 text-note">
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
function TicketDetail({ ticket: x, runs, now, ctx, bare = false }: { ticket: TicketRow; runs: RunRow[]; now: number; ctx: Ctx; /** without its header: the peek shows it */ bare?: boolean }): React.JSX.Element {
  const mine = runs.filter((r) => r.ticket === x.id)
  const active = mine.filter((r) => !r.ended_at)
  const done = mine.filter((r) => r.ended_at && !r.parent)
  return (
    <div className="flex h-full min-h-0 flex-col">
            <header className={cn('flex shrink-0 flex-col gap-3 border-b border-[#d6e5f5] px-6 py-5', bare && 'hidden')}>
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
            <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 py-4">
              {/* The ticket first (Theo, 2026-10-22: « dans l'onglet Ticket, je vois le détail des agents, bizarre »):
                  its text, then its steps one line each — an agent's work is watched in the Flux, not here. */}
              {x.body?.trim() && <TicketBody body={x.body} done={x.status === 'shipped'} />}
              {(active.length > 0 || done.length > 0) && (
                <section className="flex flex-col gap-1">
                  <span className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-[#1f4f8f]"><Og name="clock-history" size={14} />{t('mission.stepsDone')}</span>
                  {active.map((r) => (
                    <div key={r.id} className="-mx-2 flex h-8 min-w-0 items-center gap-2.5 px-2 text-[13px]">
                      <StateIcon state="active" size={14} className="shrink-0" />
                      <span className="shrink-0 font-semibold text-[var(--bureau-encre)]">{r.step ? t(`mission.step.${r.step}` as Parameters<typeof t>[0]) : r.agent}</span>
                      <span className="min-w-0 flex-1 truncate text-[12.5px] text-[var(--bureau-encre-douce)]">{r.agent}{r.description ? ` · ${r.description}` : ''}</span>
                      <span className="shrink-0 text-[11.5px] text-[var(--bureau-encre-pale)] tabular-nums">{formatDuration(Math.max(0, now - Date.parse(r.started_at)))}</span>
                      {ctx.showAgent && (
                        <button type="button" onClick={() => ctx.showAgent?.(r.id)} className="shrink-0 text-[12px] text-[var(--bureau-lien)] hover:underline">
                          {t('mission.watchLive')}
                        </button>
                      )}
                    </div>
                  ))}
                  {done.map((r) => (
                    <DoneStep key={r.id} run={r} ctx={ctx} />
                  ))}
                </section>
              )}
            </div>
    </div>
  )
}

/** A ticket's sections, by their heading: their icon, and whether they open by themselves. */
const SECTIONS: { match: RegExp; icon: OgName; open: boolean; checks?: boolean }[] = [
  { match: /besoin|symptôme|problème/i, icon: 'information', open: true },
  { match: /fini quand|critère|terminé quand/i, icon: 'tick', open: true, checks: true },
  { match: /ouvert|question/i, icon: 'exclamation', open: true },
  { match: /décidé|décision/i, icon: 'flag-green', open: false },
  { match: /trouvé|contexte|technique/i, icon: 'magnifier', open: false },
]

/**
 * A ticket's text as a plain document (Theo, 2026-10-24: « les sections en fenêtre dépliante alourdissent ») : each
 * `##` section a heading with its icon and its text under it, no frame; « Fini quand » as boxes to tick, ticked whole
 * once shipped; what was decided and found, the technical part, folded at the end behind one link.
 */
function TicketBody({ body, done }: { body: string; done: boolean }): React.JSX.Element {
  const [more, setMore] = useState(false)
  const parts = body.split(/^##\s+/m)
  const intro = parts[0].trim()
  const sections = parts.slice(1).map((p) => {
    const nl = p.indexOf('\n')
    const title = (nl < 0 ? p : p.slice(0, nl)).trim()
    const md = nl < 0 ? '' : p.slice(nl + 1).trim()
    return { title, md, kind: SECTIONS.find((k) => k.match.test(title)) }
  })
  if (sections.length === 0) return <Prose text={body} />
  const shown = sections.filter((x) => x.kind?.open ?? true)
  const folded = sections.filter((x) => !(x.kind?.open ?? true))
  const section = (x: (typeof sections)[number]): React.JSX.Element => {
    const items = x.kind?.checks ? x.md.split('\n').filter((l) => /^\s*[-*+]\s+/.test(l)).map((l) => l.replace(/^\s*[-*+]\s+(\[[ xX]\]\s*)?/, '')) : []
    return (
      <section key={x.title} className="flex flex-col gap-2">
        <h3 className="flex items-center gap-2 text-[13.5px] font-semibold text-[#1f4f8f]">
          <Og name={x.kind?.icon ?? 'document-text'} size={16} />
          {x.title}
          {items.length > 0 && <span className="font-normal text-[var(--bureau-encre-pale)]">{done ? items.length : 0}/{items.length}</span>}
        </h3>
        {items.length > 0 ? (
          <ul className="flex flex-col gap-1.5 pl-6">
            {items.map((it, k) => (
              <li key={k} className="flex items-start gap-2 text-[13.5px] leading-snug">
                <span className="bureau-choix mt-[2px] grid size-[14px] shrink-0 place-items-center rounded-[2px]">
                  {done && <span className="text-[10px] leading-none font-bold text-[#21a121]">✓</span>}
                </span>
                <span className={cn(done && 'text-[var(--bureau-encre-douce)]')}>
                  <Inline text={it} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Prose text={x.md} className="pl-6 text-[13.5px]" />
        )}
      </section>
    )
  }
  return (
    <div className="flex flex-col gap-5">
      {intro && <Prose text={intro} />}
      {shown.map(section)}
      {folded.length > 0 && (
        <div className="flex flex-col gap-5 border-t border-[#e3edf7] pt-3">
          <button type="button" onClick={() => setMore((m) => !m)} className="self-start text-[12.5px] text-[var(--bureau-lien)] hover:underline">
            {more ? t('mission.body.less') : t('mission.body.more', { parts: folded.map((x) => x.title).join(', ') })}
          </button>
          {more && folded.map(section)}
        </div>
      )}
    </div>
  )
}

/** The six steps in small, for a ticket's line: done green, at work blue, waiting amber, to come grey. */
export function StepBar({ ticket: x }: { ticket: TicketRow }): React.JSX.Element {
  const at = x.step ? TICKET_STEPS.indexOf(x.step) : -1
  return (
    <span className="flex shrink-0 gap-[3px]" title={x.step ? t(`mission.step.${x.step}` as Parameters<typeof t>[0]) : undefined}>
      {TICKET_STEPS.map((s, i) => {
        const passed = x.status === 'shipped' || (i < at && x.status !== 'upcoming')
        const current = i === at && (x.status === 'running' || x.status === 'waiting')
        return <span key={s} className="bureau-etape h-[7px] w-5" data-etat={current ? (x.status === 'waiting' ? 'attention' : 'actif') : passed ? 'fait' : undefined} />
      })}
    </span>
  )
}

/**
 * The six steps as a wizard's progress of the time (langage.md, « Le bureau »): one glossy block each — green behind,
 * blue for the one at work, amber when it waits on you, grey to come —, named under it.
 */
function Steps({ ticket: x }: { ticket: TicketRow }): React.JSX.Element {
  const at = x.step ? TICKET_STEPS.indexOf(x.step) : -1
  return (
    <span className="grid grid-cols-6 gap-1">
      {TICKET_STEPS.map((s, i) => {
        const passed = x.status === 'shipped' || (i < at && x.status !== 'upcoming')
        const current = i === at && (x.status === 'running' || x.status === 'waiting')
        return (
          <span key={s} className="flex flex-col gap-1">
            <span className="bureau-etape h-[9px]" data-etat={current ? (x.status === 'waiting' ? 'attention' : 'actif') : passed ? 'fait' : undefined} />
            <span className={cn('text-[11.5px]', current ? 'font-semibold text-[var(--bureau-encre)]' : passed ? 'text-[var(--bureau-encre-douce)]' : 'text-[var(--bureau-encre-pale)]')}>{t(`mission.step.${s}`)}</span>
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
      <button type="button" onClick={() => setOpen((o) => !o)} className="-mx-2 flex h-8 min-w-0 items-center gap-2.5 rounded-md px-2 text-left text-ui hover:bg-[var(--bureau-survol)]">
        <StateIcon state={state} size={12} muted={state === 'done'} className="shrink-0" />
        <span className="shrink-0">{r.step ? t(`mission.step.${r.step}` as Parameters<typeof t>[0]) : r.agent}</span>
        <span className="min-w-0 flex-1 truncate text-[12.5px] text-[var(--bureau-encre-douce)]">{r.agent}{r.description ? ` · ${r.description}` : ''}</span>
        <span className="shrink-0 text-[11.5px] text-[var(--bureau-encre-pale)] tabular-nums">{formatDuration(Math.max(0, ms))}</span>
      </button>
      {open && (
        <div className="anim-arrive mb-3 ml-[22px] flex flex-col gap-3 border-l border-dotted border-[#9fbbd9] pl-3">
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
/** The mission in a sentence: its brief's first paragraph, or the goal of a mission from before the brief. */
export function missionLead(m: Pick<MissionView, 'goal' | 'brief'>): string {
  const first = (m.brief ?? '').split(/\n\s*\n/).find((p) => p.trim() && !/^\s*(?:[-*+]|\d+[.)]|#)/.test(p))
  return first ? first.replace(/\s*\n\s*/g, ' ').trim() : m.goal
}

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
  const label = 'flex items-center gap-1.5 text-[12px] font-semibold text-[#1f4f8f]'
  return (
    <section className="flex flex-col gap-3 px-4 py-4">
      {/* The brief on top, as a ticket's text (Theo, 2026-10-22: « une idée de ce qu'on dit faire finalement »):
          rewritten whole as the scope moves, where the dated lines below say how it got there. */}
      {m.brief?.trim() && (
        // Pinned as a sticky note of the time (Windows 7's): what the mission says it does, rewritten as it moves.
        <div className="bureau-postit flex flex-col gap-1.5 px-4 pt-3 pb-4">
          <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#6b5a00]">
            <Og name="notebook" size={14} />
            {t('mission.brief')}
          </span>
          <Prose text={m.brief} className="text-[13px]" />
        </div>
      )}
      {m.brief?.trim() && sorted.length > 0 && (
        <span className={cn(label, 'pt-2')}>
          <Og name="clock-history" size={14} />
          {t('mission.history')}
        </span>
      )}
      {sorted.length === 0 && !m.brief?.trim() && <PaneEmpty icon="notebook" text={t('mission.nothing')} />}
      <ol className="flex flex-col">
        {sorted.map((e, i) => (
          <li key={`${e.kind}:${e.text}`} className="flex gap-2.5 border-b border-[#e3edf7] py-2 last:border-b-0">
            <Og name={e.kind === 'decision' ? 'flag-green' : 'light-bulb'} size={16} className="mt-[1px]" />
            <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center gap-2 text-[11.5px] text-[var(--bureau-encre-pale)]">
              <b className="font-semibold text-[var(--bureau-encre-douce)]">{e.kind === 'decision' ? t('mission.noteDecision') : t('mission.noteLearned')}</b>
              {e.at && <time title={new Date(e.at).toLocaleString('fr-FR')}>{noteDate(e.at)}</time>}
            </span>
            <span className="text-[13px] leading-snug text-[var(--bureau-encre)]">{i === 0 ? <Typed text={e.text} /> : <Inline text={e.text} />}</span>
            </span>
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
