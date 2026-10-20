import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, ListChecks, Pause, Play, Route, ScrollText, Stop, X } from '@/components/design/icons'
import { cn } from 'cn'
import type { Ask, TicketRow } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { shortId } from '../../shared/format'
import { lifeBoardState } from '../../shared/board'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Prose } from '@/components/design/prose'
import { PageContainer } from '@/components/design/page'
import { RowGroup, EmptyRow, SettingsSection } from '@/components/design/settings'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import ChatThread from './ChatThread'
import Shade, { ShadeLayer, useMotif } from './Shade'
import { TicketLine } from './Release'
import { dollars } from './SessionUsage'
import { ToolButtons, ToolPortal, useTools, useToolScope, useToolViews } from './Tools'
import { journeysOf, managerLine, type Journey, type JourneyState } from './lib/factoryMap'

type FactoryView = Awaited<ReturnType<typeof window.atelier.factory.list>>[number]

/**
 * The Usine page (Theo, 2026-10-18): an overview, one row per project in the factory — its journeys
 * as a strip of cells, what runs now, what waits on you, what it cost — then the projects that can
 * enter. A row opens that project's factory over the page, as a release opens over its list: the
 * site manager's conversation in the centre, its journeys, map and tickets in the tool area.
 */
export default function Factory({
  projects,
  onOpenTicket,
  focus = null,
}: {
  projects: Project[]
  onOpenTicket: (t: TicketRow) => void
  /** the project to open (from « À toi »: its question waits at the top of its view) */
  focus?: string | null
}): React.JSX.Element {
  const [list, setList] = useState<FactoryView[] | null>(null)
  const read = (): void => void window.atelier.factory.list().then(setList)
  useEffect(() => {
    read()
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [])

  const [open, setOpen] = useState<string | null>(focus)
  const focused = useRef(focus)
  useEffect(() => {
    if (!focus || focused.current === focus) return
    focused.current = focus
    setOpen(focus)
  }, [focus])
  useToolScope(open ? `factory:${open}` : 'factory')

  const act = (p: Promise<unknown>): void => void p.then(read)
  const inside = (list ?? []).filter((f) => f.state !== '' || f.tickets.length > 0)
  const outside = (list ?? []).filter((f) => f.state === '' && f.tickets.length === 0)
  const asked = inside.reduce((n, f) => n + f.asks.length, 0)
  const opened = inside.find((f) => f.path === open) ?? null
  const motif = useMotif()
  const running = inside.reduce((n, f) => n + (f.state === 'on' ? f.tickets.filter((x) => x.life_state === 'working').length : 0), 0)

  return (
    <div className="relative h-full bg-surface-travail">
      {/* Jarvis behind the page, as on the home: the factory's one living spot, beating while a
          ticket of it works; the strips' cells stay still. */}
      <Shade activity={inside.reduce((n, f) => n + f.tickets.length, 0)} busy={running > 0} waiting={asked > 0} motif={motif} clearCentre={false} />
      {/* Below the window's own buttons, as the home's title. */}
      <div className="relative h-full overflow-y-auto pt-6">
      <PageContainer>
      <SettingsSection
        title={t('factory.inside')}
        action={
          list !== null &&
          inside.length > 0 &&
          (asked > 0 ? (
            <StateLabel state="waitingOnYou" label={t('factory.waiting', { count: asked })} large ink />
          ) : (
            <span className="text-ui text-muted-foreground">{t('factory.noneWaiting')}</span>
          ))
        }
      >
        <RowGroup>
          {list !== null && inside.length === 0 && <EmptyRow>{t('factory.none')}</EmptyRow>}
          {inside.map((f) => (
            <FactoryRow key={f.path} f={f} onOpen={() => setOpen(f.path)} />
          ))}
        </RowGroup>
      </SettingsSection>

      <SettingsSection title={t('factory.canEnter')}>
        <RowGroup>
          {list !== null && outside.length === 0 && <EmptyRow>{t('factory.none')}</EmptyRow>}
          {outside.map((f) => (
            <div key={f.path} className="flex min-h-11 items-center gap-3 px-3 py-2">
              <ProjectIcon project={f.path} name={f.name} size={20} />
              <span className="min-w-0 flex-1 truncate text-ui font-medium">{f.name}</span>
              {!f.canStart && <span className="text-note text-muted-foreground">{t('factory.needsFoundation')}</span>}
              <Button size="sm" className="h-7 text-ui" disabled={!f.canStart} onClick={() => act(window.atelier.factory.start(f.path))}>
                <Play className="size-3.5" />
                {t('factory.start')}
              </Button>
            </div>
          ))}
        </RowGroup>
      </SettingsSection>

      </PageContainer>
      </div>
      {opened && <FactoryProject key={opened.path} f={opened} projects={projects} onOpenTicket={onOpenTicket} onClose={() => setOpen(null)} onAct={act} />}
    </div>
  )
}

/** Its state, said once: running, paused (and why — the budget asks something of you), stopped. */
function stateOf(f: FactoryView): { state: StateName; label: string } {
  // « En cours », not « Actif »: the glider would be a second living spot beside the strip's cells.
  if (f.state === 'on') return { state: 'inProgress', label: t('factory.on') }
  if (f.state === 'paused')
    return f.reason === 'budget'
      ? { state: 'waitingOnYou', label: `${t('factory.paused')} · ${t('factory.budgetReached')}` }
      : f.reason === 'stalled'
        ? { state: 'waitingOnYou', label: `${t('factory.paused')} · ${t('factory.stalled')}` }
        : { state: 'pending', label: `${t('factory.paused')} · ${t('factory.pausedByYou')}` }
  return { state: 'stopped', label: t('factory.stopped') }
}

/** A ticket of the factory: where its session says it is; one it never started waits. */
const ticketState = (x: TicketRow): StateName => (x.life_state ? lifeBoardState(x.life_state, false) : 'todo')

/** What runs now: the tickets of the journeys in progress, and any ticket whose session works. */
function runningOf(f: FactoryView, journeys: Journey[] | null): string[] {
  const fromMap = (journeys ?? []).filter((j) => j.state === 'running').flatMap((j) => j.tickets)
  const working = f.tickets.filter((x) => x.life_state === 'working').map((x) => shortId(f.name, x.number))
  return [...new Set([...fromMap, ...working])].filter(Boolean)
}

/** A journey's state in the closed vocabulary of states (langage.md), for its icon in the list. */
const STATE_OF: Record<JourneyState, StateName> = {
  done: 'done',
  running: 'inProgress',
  next: 'todo',
  waiting: 'waitingOnYou',
  blocked: 'error',
}
const wordOf = (j: Journey): string => (j.vague ? t('factory.journeyState.vague') : t(`factory.journeyState.${j.state}`))

/**
 * The journeys as a strip of square cells, one each: done is filled at the text's ink, what comes
 * next an outline; colour only for a state — in progress, waits on you, blocked. Still: the living
 * spot of these screens is Jarvis behind them.
 */
function JourneyStrip({ journeys }: { journeys: Journey[] }): React.JSX.Element {
  const done = journeys.filter((j) => j.state === 'done').length
  return (
    <span className="flex flex-wrap items-center gap-[3px]" role="img" aria-label={doneOf(done, journeys.length)}>
      {journeys.map((j) => (
        <span
          key={j.number}
          title={`${j.number} · ${j.name} — ${wordOf(j)}`}
          className={cn(
            'size-2.5 shrink-0',
            j.state === 'done' && 'bg-foreground/60',
            j.state === 'next' && 'border border-foreground/30',
            j.state === 'running' && 'bg-etat-actif',
            j.state === 'waiting' && 'bg-etat-attention',
            j.state === 'blocked' && 'bg-etat-danger',
          )}
        />
      ))}
    </span>
  )
}

/** « 52,74 $ / 200 $ »: what it cost against its budget, small. */
const costOf = (f: FactoryView): string => `${dollars(f.cost)} / ${f.budget.toLocaleString('fr-FR')} $`

/** « 5/18 parcours » */
const doneOf = (done: number, total: number): string => t('factory.doneOf', { done, total })

/** Idents in mono, joined: « RIT-5, RIT-7 ». */
const Idents = ({ ids }: { ids: string[] }): React.JSX.Element => <span className="font-mono">{ids.join(', ')}</span>

/** A project in the factory, on one row: its journeys, what runs or why not, what waits on you, its cost. */
function FactoryRow({ f, onOpen }: { f: FactoryView; onOpen: () => void }): React.JSX.Element {
  const journeys = useMemo(() => journeysOf(f.map), [f.map])
  const running = runningOf(f, journeys)
  const s = stateOf(f)
  return (
    <button type="button" onClick={onOpen} className="flex min-h-11 w-full items-center gap-4 px-3 py-2 text-left hover:bg-accent/50">
      <span className="flex w-36 shrink-0 items-center gap-3">
        <ProjectIcon project={f.path} name={f.name} size={20} />
        <span className="min-w-0 truncate text-ui font-medium">{f.name}</span>
      </span>
      {journeys && journeys.length > 0 ? (
        <>
          <span className="max-w-60 shrink-0">
            <JourneyStrip journeys={journeys} />
          </span>
          <span className="shrink-0 font-mono text-note text-muted-foreground">
            {doneOf(journeys.filter((j) => j.state === 'done').length, journeys.length)}
          </span>
        </>
      ) : (
        <span className="shrink-0 text-note text-muted-foreground">{t('factory.noMap')}</span>
      )}
      <span className="flex min-w-0 flex-1 items-center gap-3">
        {f.state === 'on' && running.length > 0 ? (
          <span className="flex min-w-0 items-center gap-1.5 text-note text-muted-foreground">
            <StateIcon state="inProgress" muted />
            <span className="truncate">
              {t('factory.running')} <Idents ids={running} />
            </span>
          </span>
        ) : (
          <StateLabel state={s.state} label={s.label} muted={s.state === 'inProgress'} />
        )}
        {f.asks.length > 0 && <StateLabel state="waitingOnYou" label={t('factory.asks', { count: f.asks.length })} />}
      </span>
      <span className="shrink-0 font-mono text-note text-muted-foreground" title={t('factory.budgetTitle')}>
        {costOf(f)}
      </span>
      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  )
}

/**
 * A project's factory, over the page (as a release over its list), in the frame every screen shares
 * (Theo, 2026-10-18): the header with its gestures; in the centre, the conversation with the site
 * manager, as a discussion shows it — its questions as cards in it, a message to it wakes it when it
 * sleeps; in the tool area, its journeys (open first, with its cost on its budget), the map as the
 * skill wrote it, and its tickets.
 */
function FactoryProject({
  f,
  projects,
  onOpenTicket,
  onClose,
  onAct,
}: {
  f: FactoryView
  projects: Project[]
  onOpenTicket: (t: TicketRow) => void
  onClose: () => void
  onAct: (p: Promise<unknown>) => void
}): React.JSX.Element {
  const journeys = useMemo(() => journeysOf(f.map), [f.map])
  const s = stateOf(f)
  const factory = window.atelier.factory
  const tools = useTools()
  useToolViews('factory', [
    { id: 'journeys', name: t('factory.journeys'), Icon: Route },
    ...(f.map.trim() ? [{ id: 'map', name: t('factory.map'), Icon: ScrollText }] : []),
    { id: 'tickets', name: t('factory.tickets'), Icon: ListChecks, count: f.tickets.length },
  ])
  // The first time, the area opens on its journeys.
  useEffect(() => tools.revealFirst('journeys'), [])
  // A question it waits on (it shouldn't: the person is away), as a discussion's; those it asked
  // without waiting are kept cards after it, and the composer still talks to it.
  const [asks, setAsks] = useState<Ask[]>([])
  useEffect(() => {
    setAsks([])
    if (!f.folder || !f.session) return
    void window.atelier.openDraft(f.folder).then((x) => setAsks(x.asks))
    return window.atelier.onDraftChange((which, x) => {
      if (which === f.folder) setAsks(x.asks)
    })
  }, [f.folder, f.session])
  const line = managerLine(f.state, f.alive)
  const project = projects.find((p) => p.path === f.path)

  return (
    /* Over the overview, in the frame's terrain (Shade.tsx): it beats while a ticket of the project
       works, behind the conversation and the tool area alike. */
    <ShadeLayer
      className="absolute inset-0 z-30 flex flex-col"
      signals={{ activity: f.tickets.length, busy: f.state === 'on' && f.tickets.some((x) => x.life_state === 'working'), waiting: f.asks.length > 0 }}
    >
      <div className="flex h-11 shrink-0 items-center gap-2 border-b pr-3 pl-[calc(0.75rem+var(--bar-inset,0px))]">
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={onClose} aria-label={t('common.close')} title={t('common.close')}>
          <X className="size-4" />
        </Button>
        <ProjectIcon project={f.path} name={f.name} size={16} />
        <span className="shrink-0 text-page font-medium">{f.name}</span>
        {/* Narrow with the area open: its state gives way first, its name never. */}
        <span className="ml-2 flex min-w-0 flex-1 overflow-hidden" title={s.label}>
          <StateLabel state={s.state} label={s.label} className="min-w-0 truncate" />
        </span>
        {f.state === 'on' && (
          <Button variant="outline" size="sm" className="h-7 text-ui" onClick={() => onAct(factory.pause(f.path))}>
            <Pause className="size-3.5" />
            {t('factory.pause')}
          </Button>
        )}
        {f.state === 'paused' && (
          <Button size="sm" className="h-7 text-ui" onClick={() => onAct(factory.resume(f.path))}>
            <Play className="size-3.5" />
            {t('factory.resume')}
          </Button>
        )}
        {f.state === '' ? (
          <Button size="sm" className="h-7 text-ui" disabled={!f.canStart} title={f.canStart ? undefined : t('factory.needsFoundation')} onClick={() => onAct(factory.start(f.path))}>
            <Play className="size-3.5" />
            {t('factory.start')}
          </Button>
        ) : (
          <Button variant="ghost" size="sm" className="h-7 text-ui text-muted-foreground" onClick={() => onAct(factory.stop(f.path))}>
            <Stop className="size-3" />
            {t('factory.stop')}
          </Button>
        )}
        <ToolButtons />
      </div>

      {/* The site manager's latest session: a fresh one at each wake; asleep, its last one, to read. */}
      <div className="min-h-0 flex-1">
        <ChatThread
          key={`${f.key}:${f.session}`}
          chatKey={f.key}
          project={f.path}
          cwd={f.path}
          folder={f.folder}
          ask={asks.find((a) => !a.later) ?? null}
          kept={f.asks}
          closed={f.alive ? '' : f.session}
          status={line === 'none' ? undefined : t(line === 'asleep' ? 'factory.managerAsleep' : line === 'paused' ? 'factory.managerPaused' : 'factory.managerStopped')}
          onSend={f.alive ? undefined : (text) => onAct(window.atelier.startProjectSession(f.path, 'factory', false, text))}
          onOpenInside={(u) => tools.openUrl(u)}
          scene
        />
      </div>

      <ToolPortal id="journeys">
        <Journeys f={f} journeys={journeys} onOpenTicket={onOpenTicket} onAct={onAct} />
      </ToolPortal>
      {f.map.trim() && (
        <ToolPortal id="map">
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            <Prose text={f.map} />
          </div>
        </ToolPortal>
      )}
      <ToolPortal id="tickets">
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <RowGroup>
            {f.tickets.length === 0 && <EmptyRow>{t('factory.noTickets')}</EmptyRow>}
            {f.tickets.map((x) => (
              <TicketLine key={x.id} ticket={x} project={project} state={ticketState(x)} onOpen={() => onOpenTicket(x)} />
            ))}
          </RowGroup>
        </div>
      </ToolPortal>
    </ShadeLayer>
  )
}

/**
 * The journeys, beside the conversation, as a setup's progression: on top the strip of cells, how
 * many are done, what runs and what it cost on its budget; then one compact line per journey.
 */
function Journeys({
  f,
  journeys,
  onOpenTicket,
  onAct,
}: {
  f: FactoryView
  journeys: Journey[] | null
  onOpenTicket: (t: TicketRow) => void
  onAct: (p: Promise<unknown>) => void
}): React.JSX.Element {
  const running = runningOf(f, journeys)
  const ticketOf = (id: string): TicketRow | undefined => f.tickets.find((x) => shortId(f.name, x.number) === id)
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5">
      <div className="flex flex-col gap-2.5">
        {journeys && journeys.length > 0 && <JourneyStrip journeys={journeys} />}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-note text-muted-foreground">
          {journeys && journeys.length > 0 && (
            <span className="font-mono">{doneOf(journeys.filter((j) => j.state === 'done').length, journeys.length)}</span>
          )}
          {running.length > 0 && (
            <span>
              {t('factory.running')} <Idents ids={running} />
            </span>
          )}
          <span className="flex-1" />
          <Budget f={f} onAct={onAct} />
        </div>
      </div>
      {journeys === null ? (
        <p className="text-ui text-muted-foreground">{f.map.trim() ? t('factory.noJourneys') : t('factory.noMap')}</p>
      ) : (
        <div className="-mx-2 flex flex-col">
          {journeys.length === 0 && <p className="px-2 text-ui text-muted-foreground">{t('factory.noJourneys')}</p>}
          {journeys.map((j) => (
            <JourneyLine key={j.number} j={j} ticketOf={ticketOf} projectName={f.name} onOpenTicket={onOpenTicket} />
          ))}
        </div>
      )}
    </div>
  )
}

/** Code spans of the map's phrase in mono, the rest as text. */
const Phrase = ({ text }: { text: string }): React.JSX.Element => (
  <>{text.split('`').map((part, k) => (k % 2 ? <span key={k} className="font-mono">{part}</span> : part))}</>
)

/**
 * A journey, compact for the narrow area: its state, number, name on one line, its tickets (each
 * opens its page); under it, muted, where it stands in a word and a phrase — whole on hover.
 */
function JourneyLine({
  j,
  ticketOf,
  projectName,
  onOpenTicket,
}: {
  j: Journey
  ticketOf: (id: string) => TicketRow | undefined
  projectName: string
  onOpenTicket: (t: TicketRow) => void
}): React.JSX.Element {
  const where = j.note ? `${wordOf(j)} · ${j.note.replaceAll('`', '')}` : wordOf(j)
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-md px-2 py-1.5 hover:bg-accent/40" title={[j.name, j.screens, where].filter(Boolean).join('\n')}>
      <div className="flex min-w-0 items-center gap-2.5">
        {/* Colour only where something moves or asks: done and next stay at the text's ink, as in the strip. */}
        <StateLabel state={STATE_OF[j.state]} label={wordOf(j)} showWord={false} muted={j.state === 'done' || j.state === 'next'} />
        <span className="w-6 shrink-0 font-mono text-note text-muted-foreground">{j.number}</span>
        <span className="min-w-0 flex-1 truncate text-ui">
          <Phrase text={j.name} />
        </span>
        {j.tickets.length > 0 && (
          <span className="flex shrink-0 items-center gap-2 font-mono text-note">
            {j.tickets.map((id) => {
              const x = ticketOf(id)
              return x ? (
                <button key={id} type="button" className="text-foreground hover:underline" onClick={() => onOpenTicket(x)} aria-label={`${id} — ${projectName}`}>
                  {id}
                </button>
              ) : (
                <span key={id} className="text-muted-foreground">
                  {id}
                </span>
              )
            })}
          </span>
        )}
      </div>
      <span className="truncate pl-[calc(12px+0.625rem+1.5rem+0.625rem)] text-note text-muted-foreground">
        {wordOf(j)}
        {j.note && (
          <>
            {' · '}
            <Phrase text={j.note} />
          </>
        )}
      </span>
    </div>
  )
}

/** « 1,74 $ sur 50 $ »: the budget is a field, kept when it leaves it. */
function Budget({ f, onAct }: { f: FactoryView; onAct: (p: Promise<unknown>) => void }): React.JSX.Element {
  const [value, setValue] = useState(String(f.budget))
  useEffect(() => setValue(String(f.budget)), [f.budget])
  const save = (): void => {
    const usd = Number(value.replace(',', '.'))
    if (Number.isFinite(usd) && usd >= 0 && usd !== f.budget) onAct(window.atelier.factory.budget(f.path, usd))
    else setValue(String(f.budget))
  }
  return (
    <span className="flex items-center gap-1.5 font-mono text-note text-muted-foreground" title={t('factory.budgetTitle')}>
      {dollars(f.cost)} {t('factory.of')}
      <Input
        aria-label={t('factory.budget')}
        inputMode="decimal"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="h-6 w-16 px-2 text-right font-mono text-note"
      />
      $
    </span>
  )
}
