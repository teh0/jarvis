import { useEffect, useRef, useState } from 'react'
import { MessagesSquare, Pause, Play, Stop } from '@/components/design/icons'
import type { Ask, TicketRow } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { lifeBoardState } from '../../shared/board'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Prose } from '@/components/design/prose'
import { RowGroup, EmptyRow, SettingsSection } from '@/components/design/settings'
import { StateLabel, type StateName } from '@/components/design/state'
import ChatThread from './ChatThread'
import QuestionCard from './QuestionCard'
import { TicketLine } from './Release'
import { dollars } from './SessionUsage'
import { ToolPortal, useTools, useToolScope, useToolViews } from './Tools'

type FactoryView = Awaited<ReturnType<typeof window.atelier.factory.list>>[number]

/**
 * The Usine page (Theo, 2026-10-18): what is specific to the factory, nothing more. A project
 * with its foundation can enter; one in it shows its state, what it cost against its budget, the
 * site manager's map (`.jarvis/factory.md`, written by the skill: the journeys, what was decided
 * for you, the open questions) and the tickets it wrote — they live in Tickets, a row opens one.
 * The site manager's conversation is in the tool area, as every session's.
 */
export default function Factory({
  projects,
  onOpenTicket,
  focus = null,
}: {
  projects: Project[]
  onOpenTicket: (t: TicketRow) => void
  /** the project to bring into view (from « À toi »: its question waits at the top of its block) */
  focus?: string | null
}): React.JSX.Element {
  const [list, setList] = useState<FactoryView[] | null>(null)
  const read = (): void => void window.atelier.factory.list().then(setList)
  useEffect(() => {
    read()
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [])

  // The site manager in the tool area: one at a time, the last one asked for.
  const tools = useTools()
  useToolScope('factory')
  const [watched, setWatched] = useState<string | null>(null)
  const manager = (list ?? []).find((f) => f.path === watched && f.session) ?? null
  useToolViews('factory', manager ? [{ id: 'manager', name: t('factory.manager'), Icon: MessagesSquare }] : [])
  const watch = (path: string): void => {
    setWatched(path)
    tools.reveal('manager')
  }
  // A question it waits on (it shouldn't: the person is away) in its card, as in a discussion; those
  // it asked without waiting are on top of its block.
  const [asks, setAsks] = useState<Ask[]>([])
  const folder = manager?.folder ?? ''
  useEffect(() => {
    setAsks([])
    if (!folder) return
    void window.atelier.openDraft(folder).then((x) => setAsks(x.asks))
    return window.atelier.onDraftChange((which, x) => {
      if (which === folder) setAsks(x.asks)
    })
  }, [folder])
  const blocks = useRef(new Map<string, HTMLElement>())
  const focused = useRef<string | null>(null)
  useEffect(() => {
    const el = focus ? blocks.current.get(focus) : undefined
    if (!el || focused.current === focus) return
    focused.current = focus
    el.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [focus, list])

  const act = (p: Promise<unknown>): void => void p.then(read)
  const inside = (list ?? []).filter((f) => f.state !== '' || f.tickets.length > 0)
  const outside = (list ?? []).filter((f) => f.state === '' && f.tickets.length === 0)

  return (
    <>
      <SettingsSection title={t('factory.inside')}>
        {list !== null && inside.length === 0 && (
          <RowGroup>
            <EmptyRow>{t('factory.none')}</EmptyRow>
          </RowGroup>
        )}
        <div className="flex flex-col gap-6">
          {inside.map((f) => (
            <div
              key={f.path}
              className="scroll-mt-6"
              ref={(el) => {
                if (el) blocks.current.set(f.path, el)
                else blocks.current.delete(f.path)
              }}
            >
              <InFactory f={f} projects={projects} onOpenTicket={onOpenTicket} onWatch={() => watch(f.path)} onAct={act} />
            </div>
          ))}
        </div>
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

      {manager && (
        <ToolPortal id="manager">
          <ChatThread
            key={`${manager.key}:${manager.session}`}
            chatKey={manager.key}
            project={manager.path}
            cwd={manager.path}
            folder={manager.folder}
            ask={asks.find((a) => !a.later) ?? null}
            closed={manager.alive ? '' : manager.session}
            footer={manager.alive ? undefined : <p className="border-t px-4 py-3 text-ui text-muted-foreground">{t('factory.managerAsleep')}</p>}
            onOpenInside={(u) => tools.openUrl(u)}
          />
        </ToolPortal>
      )}
    </>
  )
}

/** Its state, said once: running, paused (and why — the budget asks something of you), stopped. */
function stateOf(f: FactoryView): { state: StateName; label: string } {
  if (f.state === 'on') return { state: f.busy ? 'active' : 'inProgress', label: t('factory.on') }
  if (f.state === 'paused')
    return f.reason === 'budget'
      ? { state: 'waitingOnYou', label: `${t('factory.paused')} · ${t('factory.budgetReached')}` }
      : { state: 'pending', label: `${t('factory.paused')} · ${t('factory.pausedByYou')}` }
  return { state: 'stopped', label: t('factory.stopped') }
}

/** A ticket of the factory: where its session says it is; one it never started waits. */
const ticketState = (x: TicketRow): StateName => (x.life_state ? lifeBoardState(x.life_state, false) : 'todo')

function InFactory({
  f,
  projects,
  onOpenTicket,
  onWatch,
  onAct,
}: {
  f: FactoryView
  projects: Project[]
  onOpenTicket: (t: TicketRow) => void
  onWatch: () => void
  onAct: (p: Promise<unknown>) => void
}): React.JSX.Element {
  const s = stateOf(f)
  const onAnswered = (): void => onAct(Promise.resolve())
  const factory = window.atelier.factory
  return (
    <RowGroup>
      {/* The project, its state and its cost; the gestures of the moment on the right. */}
      <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
        <ProjectIcon project={f.path} name={f.name} size={20} />
        <span className="truncate text-ui font-medium">{f.name}</span>
        <StateLabel state={s.state} label={s.label} />
        <span className="flex-1" />
        <Budget f={f} onAct={onAct} />
        {f.session && (
          <Button variant="outline" size="sm" className="h-7 text-ui" onClick={onWatch}>
            <MessagesSquare className="size-3.5" />
            {t('factory.seeManager')}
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
      </div>
      {/* What it asked you without waiting, before anything else: the factory goes on, but it waits on you there. */}
      {f.asks.length > 0 && (
        <div className="flex flex-col gap-3 px-4 py-3">
          <h3 className="text-note text-muted-foreground">{t('factory.questions', { count: f.asks.length })}</h3>
          {f.asks.map((a) => (
            <QuestionCard key={a.qid} ask={a} folderId={f.folder} onSent={onAnswered} />
          ))}
        </div>
      )}
      {/* The site manager's map, as the skill writes it. */}
      <div className="px-4 py-3">
        <h3 className="mb-2 text-note text-muted-foreground">{t('factory.map')}</h3>
        {f.map.trim() ? <Prose text={f.map} className="mesure" /> : <p className="text-ui text-muted-foreground">{t('factory.noMap')}</p>}
      </div>
      <div>
        <h3 className="px-4 pt-3 pb-1 text-note text-muted-foreground">{t('factory.tickets')}</h3>
        {f.tickets.length === 0 && <EmptyRow>{t('factory.noTickets')}</EmptyRow>}
        {f.tickets.map((x) => (
          <TicketLine
            key={x.id}
            ticket={x}
            project={projects.find((p) => p.path === x.project)}
            state={ticketState(x)}
            aside={x.life_note?.split('\n')[0]}
            onOpen={() => onOpenTicket(x)}
          />
        ))}
      </div>
    </RowGroup>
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
        className="h-7 w-16 px-2 text-right font-mono text-note"
      />
      $
    </span>
  )
}
