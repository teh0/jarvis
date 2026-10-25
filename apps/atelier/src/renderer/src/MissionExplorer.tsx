import { useEffect, useState } from 'react'
import { ChevronRight } from '@/components/design/icons'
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
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-surface-travail">
      <div className="min-h-0 flex-1 overflow-hidden">
      {place.kind === 'home' && <MissionHome mission={m} ctx={ctx} now={now} onOpen={(id, tab) => go({ kind: 'ticket', id, tab: tab ?? 'ticket' })} />}
      {place.kind === 'view' && <div className="h-full min-h-0">{view(place.view)}</div>}
      {place.kind === 'ticket' &&
        (ticket ? (
          <div className="flex h-full min-h-0 flex-col">
            {/* The way back to the list, in words: the tabs name the place, no address bar any more. */}
            <button type="button" onClick={() => go({ kind: 'home' })} className="border-b flex shrink-0 items-center gap-1.5 border-b-0 px-4 pt-2.5 text-left text-note text-etat-actif-texte hover:underline">
              ← {t('mission.allTickets')}
            </button>
            <TicketSheet mission={m} ticket={ticket} ctx={ctx} now={now} tab={place.tab} onTab={(tab) => go({ ...place, tab })} events={events} band={false} />
          </div>
        ) : (
          <p className="p-4 text-note text-muted-foreground">{t('mission.ticketGone')}</p>
        ))}
      </div>
    </div>
  )
  return (
    <section className="flex h-full min-h-0 flex-col" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} aria-label={name}>
      {/* The mission's sections as written tabs, the ribbon's and the Task Manager's (docs/design/recherche-hierarchie-
          mission.md: « aucune zone sans nom »): an icon alone said nothing. */}
      <nav className="flex h-8 shrink-0 items-stretch gap-0.5 border-b px-2" role="tablist" aria-label={t('mission.address')}>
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
              className="flex items-center gap-1.5 border-b-2 border-transparent px-2.5 text-ui text-muted-foreground hover:text-foreground aria-selected:border-foreground aria-selected:text-foreground"
            >
              <Og name={v.icon} size={14} className="opacity-70" />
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
                  <div className="border-b bg-surface-panneau flex h-8 shrink-0 items-center gap-1.5 px-2.5 text-note font-semibold text-foreground">
                    <Og name="user" size={14} />
                    {t('mission.live.agents')}
                  </div>
                  <div className="min-h-0 flex-1">{view('feed')}</div>
                </div>
                <div className="flex min-h-0 flex-col overflow-hidden border-l border-border bg-surface-travail">
                  <div className="border-b bg-surface-panneau flex h-8 shrink-0 items-center gap-1.5 px-2.5 text-note font-semibold text-foreground">
                    <Og name="document--pencil" size={14} />
                    {t('mission.live.files')}
                  </div>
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

/** The board's columns, in the order a ticket goes through them. */
const COLUMNS: { id: 'upcoming' | 'running' | 'waiting' | 'shipped'; icon: OgName }[] = [
  { id: 'upcoming', icon: 'clock-history' },
  { id: 'running', icon: 'hammer-screwdriver' },
  { id: 'waiting', icon: 'exclamation' },
  { id: 'shipped', icon: 'tick' },
]

/**
 * The mission's tickets as a kanban board (Theo, 2026-10-24: « afficher la vue ticket en tableau kanban, j'ai bien
 * réfléchi »): under a title that names the section, one column per state in the order a ticket goes — to come, at
 * work, waiting on you, shipped —, each titled with its count; the cards in it keep their look by state, the one that
 * waits on you amber with its buttons. Dropped tickets go under « À venir », struck through.
 */
function MissionHome({ mission: m, ctx, now, onOpen }: { mission: MissionView; ctx: Ctx; now: number; onOpen: (id: string, tab?: PeekTab) => void }): React.JSX.Element {
  const of = (c: string): MissionView['tickets'] =>
    m.tickets.filter((x) => (c === 'upcoming' ? x.status === 'upcoming' || x.status === 'dropped' || !x.status : x.status === c)).sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
  const kept = m.tickets.filter((x) => x.status !== 'dropped')
  const summary = [
    t('mission.home.count', { count: kept.length }),
    ...COLUMNS.filter((c) => of(c.id).length > 0).map((c) => t(`mission.home.short.${c.id}` as Parameters<typeof t>[0], { count: of(c.id).length })),
  ].join(' · ')
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-baseline gap-3 px-4 pt-3.5 pb-2.5">
        <h2 className="text-page font-semibold text-foreground">{t('mission.home.title')}</h2>
        <span className="text-note text-muted-foreground">{summary}</span>
      </header>
      {m.tickets.length === 0 ? (
        <p className="px-4 text-note text-muted-foreground">{t('mission.noTickets')}</p>
      ) : (
        // Each column wide enough to read a card (Theo, 2026-10-24: « fixe la width des tickets et la taille des colonnes »):
        // the board scrolls sideways when the window is narrower, as a kanban does, rather than crushing the titles.
        <div className="grid min-h-0 flex-1 auto-cols-[minmax(260px,1fr)] grid-flow-col gap-2 overflow-x-auto px-4 pb-4">
          {COLUMNS.map((c) => {
            const list = of(c.id)
            return (
              <section key={c.id} className="border bg-surface-panneau/50 flex min-h-0 flex-col" data-col={c.id}>
                <header className="border-b flex h-8 shrink-0 items-center gap-1.5 px-2.5 text-note font-semibold">
                  <Og name={c.icon} size={14} />
                  {t(`mission.home.group.${c.id}` as Parameters<typeof t>[0])}
                  <span className="ml-auto font-normal text-muted-foreground tabular-nums">{list.length}</span>
                </header>
                <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2">
                  {list.length === 0 && <p className="px-1 py-2 text-center text-micro text-muted-foreground">{t('mission.home.emptyColumn')}</p>}
                  {list.map((x) => (
                    <TicketCard key={x.id} ticket={x} mission={m} ctx={ctx} now={now} onOpen={(tab) => onOpen(x.id, tab)} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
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
  // To come, shipped or dropped: one line, the contact of a group that asks for nothing.
  if (tone === 'livre' || tone === 'avenir')
    return (
      <button type="button" onClick={() => onOpen()} className="border bg-surface-travail data-[ton=attention]:border-etat-attention/50 data-[ton=attention]:bg-etat-attention-fond/40 data-[ton=actif]:border-etat-actif/40 hover:border-foreground/30 flex min-w-0 flex-col gap-1 px-3 py-2 text-left text-ui" data-ton={tone}>
        <span className="flex items-center gap-2">
          <StateIcon state={x.status === 'shipped' ? 'done' : x.status === 'dropped' ? 'stopped' : 'todo'} size={14} />
          <span className="font-semibold text-foreground">{id}</span>
        </span>
        <span className={cn('leading-snug', x.status === 'dropped' ? 'text-muted-foreground line-through' : 'text-foreground')}>{x.title}</span>
      </button>
    )
  return (
    <article className="border bg-surface-travail data-[ton=attention]:border-etat-attention/50 data-[ton=attention]:bg-etat-attention-fond/40 data-[ton=actif]:border-etat-actif/40 hover:border-foreground/30 flex min-w-0 flex-col" data-ton={tone}>
      <button type="button" onClick={() => onOpen()} className="flex min-w-0 flex-col gap-2 px-3.5 pt-3 pb-3 text-left">
        <span className="flex items-center gap-2">
          <StateIcon state={x.status === 'shipped' ? 'done' : x.status === 'waiting' ? 'waitingOnYou' : x.status === 'running' ? 'active' : 'todo'} size={16} />
          <span className="text-note font-semibold text-foreground">{id}</span>
          <span className="text-muted-foreground ml-auto text-micro font-semibold">{x.status === 'running' && x.step ? t(`mission.step.${x.step}` as Parameters<typeof t>[0]) : ''}</span>
        </span>
        <span className="text-lecture leading-snug font-semibold text-foreground">{x.title}</span>
        <StepBar ticket={x} />
        {run && <AgentNow run={run} ctx={ctx} now={now} />}
        {x.status === 'waiting' && x.wait_text && <span className="text-ui leading-snug text-foreground">{plainText(x.wait_text)}</span>}
        {x.status !== 'waiting' && x.demo && <DemoBadge demo={x.demo} />}
      </button>
      {x.status === 'waiting' && (
        // One button, the step's own (Theo, 2026-10-24: « affiche le CTA relatif à son état ») — the decision itself
        // is made where you look: the Démo tab carries « Valider » and « Signaler un problème ».
        <div className="border-t border-etat-attention/40 px-3 py-2.5">
          {kind === 'test' ? (
            <Button variant="outline" size="sm" className="h-7 gap-1.5 px-2.5 text-note font-semibold" onClick={() => onOpen('demo')}>
              <Og name="traffic-light" size={14} />
              {t('mission.action.demo')}
            </Button>
          ) : kind === 'release' ? (
            <Button variant="outline" size="sm" className="h-7 gap-1.5 px-2.5 text-note font-semibold" onClick={() => onOpen('release')}>
              <Og name="rocket" size={14} />
              {t('mission.action.release')}
            </Button>
          ) : (
            <Button variant="outline" size="sm" className="h-7 gap-1.5 px-2.5 text-note font-semibold" onClick={write}>
              <Og name="balloon" size={14} />
              {t('mission.action.answer')}
            </Button>
          )}
        </div>
      )}
    </article>
  )
}

/** The agent at work on a ticket, on its card: who, what it does right now, for how long. */
function AgentNow({ run, ctx, now }: { run: MissionView['runs'][number]; ctx: Ctx; now: number }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, run.id, true)
  return (
    <span className="flex min-w-0 items-center gap-2 text-note">
      <Og name="user" size={14} />
      <b className="shrink-0 font-semibold text-foreground">{run.agent}</b>
      <span className="bureau-points min-w-0 flex-1 truncate text-muted-foreground italic">{doing.text || run.description}</span>
      <span className="shrink-0 text-micro text-muted-foreground tabular-nums">{formatDuration(Math.max(0, now - Date.parse(run.started_at)))}</span>
    </span>
  )
}

/**
 * The live pane's head, the window's one line at the bottom: « En direct », and in a few words what runs — the agent at
 * work and what it does —, or when the mission last moved; its box folds or opens the pane.
 */
function LiveHeader({ mission: m, events, open, onToggle }: { mission: MissionView; events: TrailEvent[]; open: boolean; onToggle: () => void }): React.JSX.Element {
  // Every agent at work, an agent's own agents included, the latest first: it is the one actually doing something.
  const running = m.runs.filter((r) => !r.ended_at).sort((a, b) => b.started_at.localeCompare(a.started_at))
  const mine = events.filter((e) => !e.session || e.session === m.session)
  const last = mine.at(-1)
  const doing = running[0] ? [...mine].reverse().find((e) => e.call === running[0].id && e.kind !== 'read') : undefined
  const hour = (n: number): string => new Date(n).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return (
    <button type="button" onClick={onToggle} className="bg-surface-panneau flex h-7 w-full shrink-0 items-center gap-2 border-t border-border px-2 text-left text-note">
      <ChevronRight className={cn('size-3 shrink-0 opacity-50 transition-transform', open && 'rotate-90')} />
      <Og name="terminal" size={14} />
      <b className="shrink-0 font-semibold">{t('mission.live.title')}</b>
      {running.length > 0 ? (
        <>
          <i className="size-1.5 shrink-0 animate-pulse rounded-full bg-etat-succes" />
          <span className="min-w-0 truncate font-normal text-muted-foreground">
            <b className="font-semibold text-foreground">{running[0].agent}</b> · {doing ? (doing.kind === 'edit' ? `${t('mission.feedEdit')} ${doing.file.split('/').pop()}` : doing.description || running[0].description) : running[0].description}
            {running.length > 1 && ` · ${t('mission.live.more', { count: running.length - 1 })}`}
          </span>
        </>
      ) : (
        <span className="min-w-0 truncate font-normal text-muted-foreground">{last ? t('mission.details.quiet', { at: hour(last.at) }) : t('mission.live.idle')}</span>
      )}
    </button>
  )
}
