import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, MessagesSquare, Pause, Play, ScrollText, Stop, X } from '@/components/design/icons'
import { cn } from 'cn'
import type { Ask, TicketRow } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { shortId } from '../../shared/format'
import { lifeBoardState } from '../../shared/board'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageContainer } from '@/components/design/page'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Prose } from '@/components/design/prose'
import { RowGroup, EmptyRow, SettingsSection } from '@/components/design/settings'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import ChatThread from './ChatThread'
import QuestionCard from './QuestionCard'
import { TicketLine } from './Release'
import { dollars } from './SessionUsage'
import { ToolButtons, ToolPortal, useTools, useToolScope, useToolViews } from './Tools'
import { journeysOf, type Journey, type JourneyState } from './lib/factoryMap'

type FactoryView = Awaited<ReturnType<typeof window.atelier.factory.list>>[number]

/**
 * The screen's new words. They stay here, not in `shared/i18n/fr.json`: the main process bundles
 * that catalogue, and a test Jarvis running from this tree would restart on any change to it.
 */
const TEXT = {
  journeys: 'Parcours',
  done: (n: number, total: number): string => `${n}/${total} parcours`,
  waiting: (n: number): string => (n === 1 ? 'Une question t’attend' : `${n} questions t’attendent`),
  noneWaiting: 'Aucune question ne t’attend',
  questions: (n: number): string => (n === 1 ? '1 question' : `${n} questions`),
  running: 'En cours',
  noJourneys: 'Le chef de chantier n’a pas encore écrit ses parcours.',
  state: {
    done: 'Fait',
    running: 'En cours',
    next: 'À venir',
    vague: 'Pas encore précis',
    waiting: 'Attend',
    blocked: 'Bloqué',
  },
}

/**
 * The Usine page (Theo, 2026-10-18): an overview, one row per project in the factory — its journeys
 * as a strip of cells, what runs now, what waits on you, what it cost — then the projects that can
 * enter. A row opens that project's factory over the page, as a release opens over its list: its
 * questions, its journeys one line each; the full map and the site manager's conversation are side
 * views in the tool area.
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

  return (
    <>
      <SettingsSection
        title={t('factory.inside')}
        action={
          list !== null &&
          inside.length > 0 &&
          (asked > 0 ? (
            <StateLabel state="waitingOnYou" label={TEXT.waiting(asked)} large ink />
          ) : (
            <span className="text-ui text-muted-foreground">{TEXT.noneWaiting}</span>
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

      {opened && <FactoryProject key={opened.path} f={opened} projects={projects} onOpenTicket={onOpenTicket} onClose={() => setOpen(null)} onAct={act} />}
    </>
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
const wordOf = (j: Journey): string => (j.vague ? TEXT.state.vague : TEXT.state[j.state])

/**
 * The journeys as a strip of square cells, one each: done is filled at the text's ink, what comes
 * next an outline; colour only for a state — in progress, waits on you, blocked. The cells in
 * progress are the screen's one living spot, and only while the factory runs.
 */
function JourneyStrip({ journeys, live }: { journeys: Journey[]; live: boolean }): React.JSX.Element {
  const done = journeys.filter((j) => j.state === 'done').length
  return (
    <span className="flex flex-wrap items-center gap-[3px]" role="img" aria-label={TEXT.done(done, journeys.length)}>
      {journeys.map((j) => (
        <span
          key={j.number}
          title={`${j.number} · ${j.name} — ${wordOf(j)}`}
          className={cn(
            'size-2.5 shrink-0',
            j.state === 'done' && 'bg-foreground/60',
            j.state === 'next' && 'border border-foreground/30',
            j.state === 'running' && 'bg-etat-actif',
            j.state === 'running' && live && 'anim-case-vit',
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
            <JourneyStrip journeys={journeys} live={f.state === 'on'} />
          </span>
          <span className="shrink-0 font-mono text-note text-muted-foreground">
            {TEXT.done(journeys.filter((j) => j.state === 'done').length, journeys.length)}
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
              {TEXT.running} <Idents ids={running} />
            </span>
          </span>
        ) : (
          <StateLabel state={s.state} label={s.label} muted={s.state === 'inProgress'} />
        )}
        {f.asks.length > 0 && <StateLabel state="waitingOnYou" label={TEXT.questions(f.asks.length)} />}
      </span>
      <span className="shrink-0 font-mono text-note text-muted-foreground" title={t('factory.budgetTitle')}>
        {costOf(f)}
      </span>
      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  )
}

/**
 * A project's factory, over the page (as a release over its list): the header with its gestures,
 * a line of facts, its questions, its journeys one line each. The map and the site manager's
 * conversation are side views in the tool area.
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
  const running = runningOf(f, journeys)
  const s = stateOf(f)
  const factory = window.atelier.factory
  const tools = useTools()
  useToolViews('factory', [
    ...(f.map.trim() ? [{ id: 'map', name: t('factory.map'), Icon: ScrollText }] : []),
    ...(f.session ? [{ id: 'manager', name: t('factory.manager'), Icon: MessagesSquare }] : []),
  ])
  // A question it waits on (it shouldn't: the person is away) in its conversation's card; those it
  // asked without waiting are at the top of the view.
  const [asks, setAsks] = useState<Ask[]>([])
  useEffect(() => {
    setAsks([])
    if (!f.folder || !f.session) return
    void window.atelier.openDraft(f.folder).then((x) => setAsks(x.asks))
    return window.atelier.onDraftChange((which, x) => {
      if (which === f.folder) setAsks(x.asks)
    })
  }, [f.folder, f.session])
  const ticketOf = (id: string): TicketRow | undefined => f.tickets.find((x) => shortId(f.name, x.number) === id)
  const project = projects.find((p) => p.path === f.path)

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-surface-travail">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={onClose} aria-label={t('common.close')} title={t('common.close')}>
          <X className="size-4" />
        </Button>
        <ProjectIcon project={f.path} name={f.name} size={16} />
        <span className="truncate text-page font-medium">{f.name}</span>
        <StateLabel state={s.state} label={s.label} className="ml-2" />
        <span className="flex-1" />
        {f.session && (
          <Button variant="outline" size="sm" className="h-7 text-ui" onClick={() => tools.reveal('manager')}>
            <MessagesSquare className="size-3.5" />
            {t('factory.manager')}
          </Button>
        )}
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
      {/* The facts: its journeys at a glance, what runs, its cost against its budget. */}
      <div className="flex min-h-8 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-1.5 text-note text-muted-foreground">
        {journeys && journeys.length > 0 && (
          <>
            <JourneyStrip journeys={journeys} live={f.state === 'on'} />
            <span className="font-mono">{TEXT.done(journeys.filter((j) => j.state === 'done').length, journeys.length)}</span>
          </>
        )}
        {running.length > 0 && (
          <span>
            {TEXT.running} <Idents ids={running} />
          </span>
        )}
        <span className="flex-1" />
        <Budget f={f} onAct={onAct} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <PageContainer>
          {/* What it asked you without waiting, before anything else: the factory goes on, but it waits on you there. */}
          {f.asks.length > 0 && (
            <SettingsSection title={t('factory.questions', { count: f.asks.length })}>
              <div className="flex flex-col gap-3">
                {f.asks.map((a) => (
                  <QuestionCard key={a.qid} ask={a} folderId={f.folder} onSent={() => onAct(Promise.resolve())} />
                ))}
              </div>
            </SettingsSection>
          )}
          {journeys ? (
            <SettingsSection title={TEXT.journeys}>
              <RowGroup>
                {journeys.length === 0 && <EmptyRow>{TEXT.noJourneys}</EmptyRow>}
                {journeys.map((j) => (
                  <JourneyLine key={j.number} j={j} ticketOf={ticketOf} projectName={f.name} onOpenTicket={onOpenTicket} />
                ))}
              </RowGroup>
            </SettingsSection>
          ) : (
            // No journeys table to read: the map as the skill wrote it, and its tickets, as before.
            <>
              <SettingsSection title={t('factory.map')}>
                {f.map.trim() ? <Prose text={f.map} className="mesure" /> : <p className="text-ui text-muted-foreground">{t('factory.noMap')}</p>}
              </SettingsSection>
              <SettingsSection title={t('factory.tickets')}>
                <RowGroup>
                  {f.tickets.length === 0 && <EmptyRow>{t('factory.noTickets')}</EmptyRow>}
                  {f.tickets.map((x) => (
                    <TicketLine key={x.id} ticket={x} project={project} state={ticketState(x)} aside={x.life_note?.split('\n')[0]} onOpen={() => onOpenTicket(x)} />
                  ))}
                </RowGroup>
              </SettingsSection>
            </>
          )}
        </PageContainer>
      </div>

      {f.map.trim() && (
        <ToolPortal id="map">
          <div className="px-6 py-5">
            <Prose text={f.map} className="mesure" />
          </div>
        </ToolPortal>
      )}
      {f.session && (
        <ToolPortal id="manager">
          <ChatThread
            key={`${f.key}:${f.session}`}
            chatKey={f.key}
            project={f.path}
            cwd={f.path}
            folder={f.folder}
            ask={asks.find((a) => !a.later) ?? null}
            closed={f.alive ? '' : f.session}
            footer={f.alive ? undefined : <p className="border-t px-4 py-3 text-ui text-muted-foreground">{t('factory.managerAsleep')}</p>}
            onOpenInside={(u) => tools.openUrl(u)}
          />
        </ToolPortal>
      )}
    </div>
  )
}

/** Code spans of the map's phrase in mono, the rest as text. */
const Phrase = ({ text }: { text: string }): React.JSX.Element => (
  <>{text.split('`').map((part, k) => (k % 2 ? <span key={k} className="font-mono">{part}</span> : part))}</>
)

/** A journey, on one line: its state, number and name, its tickets (each opens its page), where it stands. */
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
  return (
    <div className="flex h-9 items-center gap-3 px-3" title={j.screens ? `${j.name}\n${j.screens}` : j.name}>
      {/* Colour only where something moves or asks: done and next stay at the text's ink, as in the strip. */}
      <StateLabel state={STATE_OF[j.state]} label={wordOf(j)} showWord={false} muted={j.state === 'done' || j.state === 'next'} />
      <span className="w-7 shrink-0 font-mono text-note text-muted-foreground">{j.number}</span>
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
      <span className="w-[38%] shrink-0 truncate text-note text-muted-foreground" title={j.note || undefined}>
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
