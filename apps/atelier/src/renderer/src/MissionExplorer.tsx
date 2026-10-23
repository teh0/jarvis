import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { MissionView } from '../../shared/entities'
import type { TrailEvent } from '../../shared/trail'
import { plainText, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { DemoBadge, LiveFileList, StepBar, TicketSheet, type Ctx, type PeekTab } from './MissionDashboard'
import { StateIcon } from '@/components/design/state'
import { useAgentNow } from './ChatThread'
import { formatDuration } from '../../shared/format'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Og, type OgName } from '@/components/bureau/og'
import { Button } from '@/components/ui/button'
import { useNow } from './useSessionThread'
import type { Activity } from '@/components/bureau/missionBand'

/** Where the explorer stands: the mission's home, one of its views, or a ticket's page. */
export type Place = { kind: 'home' } | { kind: 'view'; view: Exclude<Activity, 'tickets'> } | { kind: 'ticket'; id: string; tab: PeekTab }

const VIEWS: { view: Exclude<Activity, 'tickets'>; icon: OgName }[] = [
  { view: 'feed', icon: 'user' },
  { view: 'files', icon: 'document--pencil' },
  { view: 'releases', icon: 'rocket' },
  { view: 'note', icon: 'notebook' },
]

/**
 * A mission's side, as the Explorer of the time (langage.md, « Le bureau »; Theo, 2026-10-23: « je n'aime pas les
 * multi-fenêtres qui s'emboîtent »): one view at a time — the mission's tickets, a ticket's page, the feed, the files,
 * the releases, the note — reached by a click and left by « Précédent », its address on top; under every view, the
 * details pane says what runs right now, so the live work never leaves sight.
 */
export function MissionExplorer({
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
  view: (a: Activity) => React.ReactNode
}): React.JSX.Element {
  const now = useNow(m.runs.some((r) => !r.ended_at))
  const ticket = place.kind === 'ticket' ? m.tickets.find((x) => x.id === place.id) : undefined
  const name = m.title || t('mission.untitled')
  // The address, as the Explorer's: each part a link back up.
  const crumbs: { label: string; icon: OgName; to?: Place }[] = [{ label: name, icon: 'balloons', to: place.kind === 'home' ? undefined : { kind: 'home' } }]
  // Every place has its name in the address, the home too (Windows: « the page title is in the address bar »).
  if (place.kind !== 'view') crumbs.push({ label: t('bureau.activity.tickets'), icon: 'ticket', to: ticket ? { kind: 'home' } : undefined })
  if (place.kind === 'view') crumbs.push({ label: t(`bureau.activity.${place.view}`), icon: VIEWS.find((v) => v.view === place.view)?.icon ?? 'folder' })
  if (ticket) crumbs.push({ label: `${shortId(ctx.projectName, ticket.number)} ${ticket.title}`, icon: 'ticket' })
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
  const working = m.runs.some((r) => !r.ended_at && !r.parent)
  const [override, setOverride] = useState<boolean | null>(null)
  useEffect(() => setOverride(null), [working])
  const liveOpen = override ?? working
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
  const viewBody = (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white">
      <div className="min-h-0 flex-1 overflow-hidden">
      {place.kind === 'home' && <MissionHome mission={m} ctx={ctx} now={now} onOpen={(id, tab) => go({ kind: 'ticket', id, tab: tab ?? 'ticket' })} />}
      {place.kind === 'view' && <div className="h-full min-h-0">{view(place.view)}</div>}
      {place.kind === 'ticket' &&
        (ticket ? (
          <TicketSheet mission={m} ticket={ticket} ctx={ctx} now={now} tab={place.tab} onTab={(tab) => go({ ...place, tab })} events={events} band={false} />
        ) : (
          <p className="p-4 text-[12.5px] text-[var(--bureau-encre-douce)]">{t('mission.ticketGone')}</p>
        ))}
      </div>
    </div>
  )
  return (
    <section className="flex h-full min-h-0 flex-col" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} aria-label={name}>
      <div className="bureau-outils flex shrink-0 items-center gap-1.5 px-2 py-1.5">
        <button type="button" className="bureau-nav-rond grid size-7 place-items-center text-[13px]" disabled={!canBack} onClick={back} title={`${t('browser.back')} (⌘[)`} aria-label={t('browser.back')}>
          ←
        </button>
        <button type="button" className="bureau-nav-rond grid size-6 place-items-center text-[12px]" disabled={!canForward} onClick={forward} title={`${t('browser.forward')} (⌘])`} aria-label={t('browser.forward')}>
          →
        </button>
        <nav className="bureau-saisie ml-1 flex h-7 min-w-0 flex-1 items-center gap-1 overflow-hidden px-2 text-[12.5px]" aria-label={t('mission.address')}>
          {crumbs.map((c, i) => (
            <span key={i} className="flex min-w-0 items-center gap-1">
              {i > 0 && <span className="shrink-0 text-[var(--bureau-encre-pale)]">›</span>}
              {i === 0 && <Og name={c.icon} size={14} />}
              {c.to ? (
                <button type="button" onClick={() => go(c.to!)} className="truncate text-[var(--bureau-lien)] hover:underline">
                  {c.label}
                </button>
              ) : (
                <span className={cn('truncate', i === crumbs.length - 1 && 'text-[var(--bureau-encre)]')}>{c.label}</span>
              )}
            </span>
          ))}
        </nav>
      </div>
      {/* The mission's sections as written tabs, the ribbon's and the Task Manager's (docs/design/recherche-hierarchie-
          mission.md: « aucune zone sans nom »): an icon alone said nothing. */}
      <nav className="bureau-onglets flex h-8 shrink-0 items-end gap-0.5 px-2" role="tablist" aria-label={t('mission.address')}>
        {([{ view: 'tickets' as const, icon: 'ticket' as const }, ...VIEWS]).map((v) => {
          const on = v.view === 'tickets' ? place.kind !== 'view' : place.kind === 'view' && place.view === v.view
          return (
            <button
              key={v.view}
              type="button"
              role="tab"
              aria-selected={on}
              aria-label={t(`bureau.activity.${v.view}`)}
              onClick={() => go(v.view === 'tickets' ? { kind: 'home' } : { kind: 'view', view: v.view })}
              className="bureau-onglet flex h-7 items-center gap-1.5 px-3 text-[12px]"
            >
              <Og name={v.icon} size={14} />
              {t(`bureau.tab.${v.view}`)}
            </button>
          )
        })}
      </nav>

      {/* The view on top; under it, always, the live pane: every agent at work and every file changed in the session
          (Theo, 2026-10-23: « on ne voit plus la fenêtre qui affiche en direct tous les agents et les fichiers
          modifiés »). Its height set by hand, folded to one line when the room is wanted. */}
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
                  <div className="bureau-outils flex h-8 shrink-0 items-center gap-1.5 px-2.5 text-[12px] font-semibold text-[#1f4f8f]">
                    <Og name="user" size={14} />
                    {t('mission.live.agents')}
                  </div>
                  <div className="min-h-0 flex-1">{view('feed')}</div>
                </div>
                <div className="flex min-h-0 flex-col overflow-hidden border-l border-[#c3d8ee] bg-white">
                  <div className="bureau-outils flex h-8 shrink-0 items-center gap-1.5 px-2.5 text-[12px] font-semibold text-[#1f4f8f]">
                    <Og name="document--pencil" size={14} />
                    {t('mission.live.files')}
                  </div>
                  <div className="min-h-0 flex-1">
                    <LiveFileList mission={m} cwd={ctx.cwd} onOpen={() => go({ kind: 'view', view: 'files' })} />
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

/** The groups the tickets fall in, in the order they're read: what waits on you first. */
const GROUPS: { id: 'waiting' | 'running' | 'upcoming' | 'shipped' | 'dropped'; open: boolean }[] = [
  { id: 'waiting', open: true },
  { id: 'running', open: true },
  { id: 'upcoming', open: true },
  { id: 'shipped', open: false },
  { id: 'dropped', open: false },
]

/**
 * The mission's tickets as Messenger's contact list (docs/design/recherche-hierarchie-mission.md): a title that names
 * the section, then groups titled by state with their count, foldable — what waits on you first and large, what's
 * shipped folded and small. The group says the state; the card says the ticket.
 */
function MissionHome({ mission: m, ctx, now, onOpen }: { mission: MissionView; ctx: Ctx; now: number; onOpen: (id: string, tab?: PeekTab) => void }): React.JSX.Element {
  const [folded, setFolded] = useState<Record<string, boolean>>({})
  const of = (g: string): MissionView['tickets'] => m.tickets.filter((x) => (x.status ?? 'upcoming') === g).sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
  const kept = m.tickets.filter((x) => x.status !== 'dropped')
  const summary = [
    t('mission.home.count', { count: kept.length }),
    ...GROUPS.filter((g) => g.id !== 'dropped' && of(g.id).length > 0).map((g) => t(`mission.home.short.${g.id}` as Parameters<typeof t>[0], { count: of(g.id).length })),
  ].join(' · ')
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <header className="flex shrink-0 items-baseline gap-3 px-4 pt-3.5 pb-2">
        <h2 className="text-[15px] font-semibold text-[var(--bureau-encre)]">{t('mission.home.title')}</h2>
        <span className="text-[12px] text-[var(--bureau-encre-douce)]">{summary}</span>
      </header>
      {m.tickets.length === 0 && <p className="px-4 text-[12.5px] text-[var(--bureau-encre-douce)]">{t('mission.noTickets')}</p>}
      {GROUPS.map((g) => {
        const list = of(g.id)
        if (list.length === 0) return null
        const open = !(folded[g.id] ?? !g.open)
        return (
          <section key={g.id} className="flex flex-col pb-2">
            <button type="button" onClick={() => setFolded((f) => ({ ...f, [g.id]: open }))} className="flex items-center gap-1.5 px-4 py-1 text-left text-[12.5px] font-semibold text-[#1f4f8f] hover:underline">
              <span className={cn('inline-block text-[9px] transition-transform', open && 'rotate-90')}>▶</span>
              {t(`mission.home.group.${g.id}` as Parameters<typeof t>[0])}
              <span className="font-normal text-[var(--bureau-encre-pale)]">({list.length})</span>
            </button>
            {open && (
              <div className={cn('grid gap-2 px-4 pt-1', g.id === 'waiting' || g.id === 'running' ? 'grid-cols-[repeat(auto-fill,minmax(400px,1fr))]' : 'grid-cols-1')}>
                {list.map((x) => (
                  <TicketCard key={x.id} ticket={x} mission={m} ctx={ctx} now={now} onOpen={(tab) => onOpen(x.id, tab)} />
                ))}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}

function TicketCard({ ticket: x, mission: m, ctx, now, onOpen }: { ticket: MissionView['tickets'][number]; mission: MissionView; ctx: Ctx; now: number; onOpen: (tab?: PeekTab) => void }): React.JSX.Element {
  const id = shortId(ctx.projectName, x.number)
  const tone = x.status === 'waiting' ? 'attention' : x.status === 'running' ? 'actif' : x.status === 'shipped' ? 'livre' : 'avenir'
  const run = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent).at(-1)
  const kind = x.wait_kind || 'question'
  const write = (e: React.MouseEvent): void => {
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).closest('.bureau-fenetre')?.querySelector<HTMLTextAreaElement>('#mission-conversation textarea')?.focus()
  }
  const label =
    x.status === 'waiting'
      ? t(`mission.wait.${kind}` as Parameters<typeof t>[0])
      : x.status === 'running' && x.step
        ? `${t('mission.column.running')} · ${t(`mission.step.${x.step}` as Parameters<typeof t>[0])}`
        : x.status === 'dropped'
          ? t('mission.ticketStatus.dropped')
          : t(`mission.column.${x.status === 'shipped' ? 'shipped' : 'upcoming'}` as Parameters<typeof t>[0])
  // To come, shipped or dropped: one line, the contact of a group that asks for nothing.
  if (tone === 'livre' || tone === 'avenir')
    return (
      <button type="button" onClick={() => onOpen()} className="flex min-w-0 items-center gap-2.5 rounded-[3px] px-2 py-1.5 text-left text-[13px] hover:bg-[var(--bureau-survol)]">
        <StateIcon state={x.status === 'shipped' ? 'done' : x.status === 'dropped' ? 'stopped' : 'todo'} size={14} />
        <span className="shrink-0 font-semibold text-[#1f4f8f]">{id}</span>
        <span className={cn('min-w-0 flex-1 truncate', x.status === 'dropped' ? 'text-[var(--bureau-encre-pale)] line-through' : 'text-[var(--bureau-encre)]')}>{x.title}</span>
        {x.status !== 'shipped' && x.status !== 'dropped' && <StepBar ticket={x} />}
      </button>
    )
  return (
    <article className="bureau-carte flex min-w-0 flex-col" data-ton={tone}>
      <button type="button" onClick={() => onOpen()} className="flex min-w-0 flex-col gap-2 px-3.5 pt-3 pb-3 text-left">
        <span className="flex items-center gap-2">
          <StateIcon state={x.status === 'shipped' ? 'done' : x.status === 'waiting' ? 'waitingOnYou' : x.status === 'running' ? 'active' : 'todo'} size={16} />
          <span className="text-[12.5px] font-semibold text-[#1f4f8f]">{id}</span>
          <span className="bureau-carte-etat ml-auto text-[11.5px] font-semibold">{x.status === 'running' && x.step ? t(`mission.step.${x.step}` as Parameters<typeof t>[0]) : x.status === 'waiting' ? label : ''}</span>
        </span>
        <span className="text-[15px] leading-snug font-semibold text-[var(--bureau-encre)]">{x.title}</span>
        <StepBar ticket={x} />
        {run && <AgentNow run={run} ctx={ctx} now={now} />}
        {x.status === 'waiting' && x.wait_text && <span className="text-[13px] leading-snug text-[var(--bureau-encre)]">{plainText(x.wait_text)}</span>}
        {x.status !== 'waiting' && x.demo && <DemoBadge demo={x.demo} />}
      </button>
      {x.status === 'waiting' && (
        <div className="flex flex-wrap items-center gap-2 border-t border-[#ecd896] px-3.5 py-2.5">
          {kind === 'test' && ctx.say && (
            <Button variant="gel-vert" size="sm" className="h-8 gap-1.5 px-3 text-[12.5px]" onClick={() => ctx.say?.(t('mission.action.ok', { id }))}>
              <Og name="tick" size={14} />
              {t('mission.action.okButton')}
            </Button>
          )}
          {kind === 'test' && (
            <Button variant="gel" size="sm" className="h-8 gap-1.5 px-3 text-[12.5px]" onClick={() => onOpen('demo')}>
              <Og name="traffic-light" size={14} />
              {t('mission.action.demo')}
            </Button>
          )}
          {kind === 'release' && (
            <Button size="sm" className="h-8 gap-1.5 px-3 text-[12.5px]" onClick={() => onOpen('release')}>
              <Og name="rocket" size={14} />
              {t('mission.action.release')}
            </Button>
          )}
          <Button variant="gel" size="sm" className="h-8 gap-1.5 px-3 text-[12.5px]" onClick={write}>
            <Og name="balloon" size={14} />
            {kind === 'test' ? t('mission.action.notOk') : t('mission.action.answer')}
          </Button>
        </div>
      )}
    </article>
  )
}

/** The agent at work on a ticket, on its card: who, what it does right now, for how long. */
function AgentNow({ run, ctx, now }: { run: MissionView['runs'][number]; ctx: Ctx; now: number }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, run.id, true)
  return (
    <span className="flex min-w-0 items-center gap-2 text-[12.5px]">
      <Og name="user" size={14} />
      <b className="shrink-0 font-semibold text-[var(--bureau-encre)]">{run.agent}</b>
      <span className="min-w-0 flex-1 truncate text-[var(--bureau-encre-douce)] italic">{doing.text || run.description}</span>
      <span className="shrink-0 text-[11.5px] text-[var(--bureau-encre-pale)] tabular-nums">{formatDuration(Math.max(0, now - Date.parse(run.started_at)))}</span>
    </span>
  )
}

/**
 * The live pane's head, the window's one line at the bottom: « En direct », and in a few words what runs — the agent at
 * work and what it does —, or when the mission last moved; its box folds or opens the pane.
 */
function LiveHeader({ mission: m, events, open, onToggle }: { mission: MissionView; events: TrailEvent[]; open: boolean; onToggle: () => void }): React.JSX.Element {
  const running = m.runs.filter((r) => !r.ended_at && !r.parent)
  const mine = events.filter((e) => !e.session || e.session === m.session)
  const last = mine.at(-1)
  const doing = running[0] ? [...mine].reverse().find((e) => e.call === running[0].id && e.kind !== 'read') : undefined
  const hour = (n: number): string => new Date(n).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return (
    <button type="button" onClick={onToggle} className="bureau-groupe flex h-7 w-full shrink-0 items-center gap-2 border-t border-[#c3d8ee] px-2 text-left text-[12.5px]">
      <span className="bureau-plus" aria-hidden>{open ? '−' : '+'}</span>
      <Og name="terminal" size={14} />
      <b className="shrink-0 font-semibold">{t('mission.live.title')}</b>
      {running.length > 0 ? (
        <>
          <i className="size-1.5 shrink-0 animate-pulse rounded-full bg-[var(--bureau-disponible)]" />
          <span className="min-w-0 truncate font-normal text-[var(--bureau-encre-douce)]">
            <b className="font-semibold text-[var(--bureau-encre)]">{running[0].agent}</b> · {doing ? (doing.kind === 'edit' ? `${t('mission.feedEdit')} ${doing.file.split('/').pop()}` : doing.description || running[0].description) : running[0].description}
            {running.length > 1 && ` · ${t('mission.live.more', { count: running.length - 1 })}`}
          </span>
        </>
      ) : (
        <span className="min-w-0 truncate font-normal text-[var(--bureau-encre-pale)]">{last ? t('mission.details.quiet', { at: hour(last.at) }) : t('mission.live.idle')}</span>
      )}
    </button>
  )
}
