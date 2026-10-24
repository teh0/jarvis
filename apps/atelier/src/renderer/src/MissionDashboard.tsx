import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from 'cn'
import type { TrailEvent } from '../../shared/trail'
import { TICKET_STEPS, type MissionView, type NoteEntry, type RunRow, type TicketRow } from '../../shared/entities'
import { Inline } from './AskView'
import type { Activity } from '@/components/bureau/missionBand'
import { formatDuration, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { Prose } from '@/components/design/prose'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { outcomeOf } from './LiveTrail'
import PlanView from './PlanView'
import Demo from './Demo'
import MissionReleases from './MissionReleases'
import { ChangeCard, readableCommand, SubagentWork, useAgentNow } from './ChatThread'
import { Ident } from '@/components/design/misc'
import { Og, type OgName } from '@/components/bureau/og'
import { Button } from '@/components/ui/button'
import { TicketTypeLabel } from '@/components/design/type'

/** Where the mission's conversation is: what a ticket's live work is read from. */
export type Ctx = { chatKey: string; project: string; projectName: string; cwd: string; openInside: (url: string) => void; /** an agent's work, live in the Flux */ showAgent?: (run: string) => void; /** words sent to the brain, as if typed */ say?: (text: string) => void }

/**
 * One of a mission's views, beside its conversation in its window (MissionExplorer): its releases, its internal note
 * (the decisions and what the tickets taught), the feed of its agents at work, the files they write.
 */
export function MissionDashboard({
  mission: m,
  view,
  asking = false,
  ctx,
  agentFocus = null,
  events = [],
}: {
  mission: MissionView
  view: Exclude<Activity, 'tickets'>
  asking?: boolean
  ctx: Ctx
  /** an agent asked for from the conversation: « En direct » comes forward on it */
  agentFocus?: { id: string; n: number } | null
  /** the hooks' trail of the mission's conversation: its live feed */
  events?: TrailEvent[]
}): React.JSX.Element {
  return (
    <div className="h-full min-h-0">
      {view === 'note' ? (
        <div className="h-full overflow-y-auto">
          <NoteTimeline mission={m} />
        </div>
      ) : view === 'releases' ? (
        <div className="h-full overflow-y-auto">
          <MissionReleases mission={m} ctx={ctx} asking={asking} />
        </div>
      ) : view === 'feed' ? (
        <AgentsLive mission={m} ctx={ctx} events={events} focus={agentFocus} />
      ) : (
        <LiveFiles mission={m} events={events} cwd={ctx.cwd} />
      )}
    </div>
  )
}

export type PeekTab = 'ticket' | 'plan' | 'demo' | 'release'

/**
 * A ticket as a property sheet of the time (langage.md, « Le bureau »): on top its number, its kind, its title and
 * its steps as a wizard's progress; under it raised tabs — the ticket, its plan, its test, its release —, each a page.
 * In its own desktop window (TicketWindow), or in its mission's explorer (MissionExplorer).
 */
export function TicketSheet({
  mission: m,
  ticket: x,
  ctx,
  now,
  tab,
  onTab,
  tools,
  events: _events,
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
    { id: 'plan', name: t('mission.peek.plan'), icon: 'script-text' },
    { id: 'demo', name: t('mission.peek.demo'), icon: 'traffic-light' },
    { id: 'release', name: t('mission.peek.release'), icon: 'rocket' },
  ]
  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bureau-fenetre)]">
      <div className="bureau-bandeau flex shrink-0 flex-col gap-2.5 px-4 pt-3 pb-3">
        {band && (
          <span className="flex items-center gap-2">
            <Og name="ticket" size={16} />
            <span className="text-[12.5px] font-semibold text-[var(--bureau-encre-section)]">{shortId(ctx.projectName, x.number)}</span>
            <TicketTypeLabel type={x.type} />
            <span className="flex-1" />
            {tools}
          </span>
        )}
        <h2 className="text-[17px] leading-tight font-semibold text-[var(--bureau-encre)]">{x.title}</h2>
        <Steps ticket={x} />
        {x.status === 'waiting' && tab !== 'demo' && (
          <span className="flex items-start gap-2 rounded-[var(--bureau-r-controle)] border border-[var(--bureau-ambre-tete-bord)] bg-[image:var(--bureau-ambre-bandeau)] px-2 py-1 text-[12px]">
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
        <p className={cn('shrink-0 border-b px-4 py-2.5 text-[13px] font-semibold', waitingTest ? 'border-[var(--bureau-ambre-filet)] bg-[var(--bureau-ambre-pale)] text-[var(--bureau-ambre-encre)]' : 'border-[var(--bureau-filet-doux)] bg-[var(--bureau-panneau)] text-[var(--bureau-encre)]')}>
          {x.demo ? t('mission.action.played', { ok: x.demo.ok, total: x.demo.total }) : ''}
          {waitingTest && ` ${t('mission.action.lead')}`}
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {state.played ? <Demo ticket={x.id} plain /> : <PaneEmpty icon="traffic-light" text={t('mission.peek.noDemo')} />}
      </div>
      {/* The foot: replay on the left, a link; the decision on the right, when the ticket waits on your test. */}
      {ctx.say && (state.played || waitingTest) && (
        <footer className={cn('flex shrink-0 flex-wrap items-center gap-2 border-t px-4 py-2.5', waitingTest ? 'border-[var(--bureau-ambre-filet)] bg-[image:var(--bureau-ambre-fond)]' : 'border-[var(--bureau-filet)] bg-[var(--bureau-panneau)]')}>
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
 * The mission's journal of agents (Theo, 2026-10-24: « qu'on comprenne qu'on a affaire à un journal qui recense le
 * travail des agents », « pas de cadre pour chaque agent », as the current Jarvis shows them): one line each, the
 * newest on top — when it started, its state, its role, its ticket, its task, how long, how it ended —; a click opens
 * its work just under it, in the conversation's rows. The brain's own last gestures, lines too.
 */
export function AgentsLive({ mission: m, ctx, events, ticket, focus = null }: { mission: MissionView; ctx: Ctx; events: TrailEvent[]; ticket?: string; focus?: { id: string; n: number } | null }): React.JSX.Element {
  const now = useNow(m.runs.some((r) => !r.ended_at))
  // Each agent, and under it the agents it sent — a builder per task, a reviewer, a researcher (Theo, 2026-10-24: « les
  // agents ne s'affichent pas tous dans le direct ») —; one whose sender isn't known stands on its own.
  const mine = m.runs.filter((r) => !ticket || r.ticket === ticket)
  const ids = new Set(mine.map((r) => r.id))
  const runs = mine.filter((r) => !r.parent || !ids.has(r.parent)).sort((a, b) => b.started_at.localeCompare(a.started_at))
  const childrenOf = (id: string): RunRow[] => mine.filter((r) => r.parent === id).sort((a, b) => a.started_at.localeCompare(b.started_at))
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
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-[var(--bureau-fenetre)] py-1.5">
      <p className="px-3 pb-1.5 text-[11.5px] text-[var(--bureau-encre-pale)]">{t('mission.agents.journal', { count: mine.length })}</p>
      {runs.map((r) => (
        <AgentTree key={r.id} run={r} depth={0} childrenOf={childrenOf} mission={m} ctx={ctx} now={now} focus={focus} hour={hour} />
      ))}
      {brain.length > 0 && (
        <>
          <p className="mt-2 border-t border-[var(--bureau-filet-pale)] px-3 pt-2 pb-1 text-[11.5px] text-[var(--bureau-encre-pale)]">{t('mission.agents.brainLast')}</p>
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

/** An agent and, set in under it along a dotted branch, the agents it sent, theirs under them. */
function AgentTree({ run: r, depth, childrenOf, mission, ctx, now, focus, hour }: { run: RunRow; depth: number; childrenOf: (id: string) => RunRow[]; mission: MissionView; ctx: Ctx; now: number; focus: { id: string; n: number } | null; hour: (iso: string) => string }): React.JSX.Element {
  const kids = childrenOf(r.id)
  return (
    <>
      <AgentRun run={r} mission={mission} ctx={ctx} now={now} focus={focus} hour={hour(r.started_at)} />
      {kids.length > 0 && (
        <div className={cn('bureau-branche', depth === 0 ? 'ml-[71px]' : 'ml-[24px]')}>
          {kids.map((k) => (
            <AgentTree key={k.id} run={k} depth={depth + 1} childrenOf={childrenOf} mission={mission} ctx={ctx} now={now} focus={focus} hour={hour} />
          ))}
        </div>
      )}
    </>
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
  // An agent that ended waits on nobody: its question went to the brain, which asks you itself (the mission says so).
  const state: StateName = running ? 'active' : r.outcome === 'failed' ? 'error' : r.outcome === 'stopped' ? 'stopped' : 'done'
  const ms = (r.ended_at ? Date.parse(r.ended_at) : now) - Date.parse(r.started_at)
  // At work but writing nothing for a quarter of an hour or more: said in amber, the sentinel having told the brain.
  const silent = running && r.silent_for ? Math.round(r.silent_for / 60_000) : 0
  const ended = silent ? t('mission.agents.silent', { min: silent }) : running ? t('mission.agents.working') : t(`mission.agents.outcome.${r.outcome || 'done'}` as Parameters<typeof t>[0])
  // What it does right now, as on its ticket's card: under its line while it works (Theo : « on ne peut pas voir une
  // phrase qui dit ce que fait l'agent ? »).
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, r.id, running)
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
          {x && <span className="shrink-0 font-semibold text-[var(--bureau-encre-section)]">{shortId(ctx.projectName, x.number)}</span>}
          <span className="min-w-0 truncate text-[var(--bureau-encre-douce)]">{r.description}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2 text-[11.5px] text-[var(--bureau-encre-pale)] tabular-nums">
          <span className={cn(state === 'error' && 'text-[var(--bureau-danger)]', running && !silent && 'text-[var(--bureau-actif)]', silent && 'text-[var(--bureau-ambre-encre)]')}>{ended}</span>
          {formatDuration(Math.max(0, ms))}
        </span>
        {running && doing.text && <span className="bureau-points col-span-2 col-start-3 min-w-0 truncate text-[12px] text-[var(--bureau-encre-douce)] italic">{doing.text}</span>}
      </button>
      {open && (
        <div className="bureau-branche mb-1.5 ml-[71px] pr-3 pl-3">
          <SubagentWork chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={r.id} running={running} onOpenInside={ctx.openInside} compact />
        </div>
      )}
    </div>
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
/** A path outside the mission's folder, as one reads it: its repository's folder and on, the home and worktrees folders cut. */
const shortPath = (p: string): string => p.replace(/^\/Users\/[^/]+\//, '~/').replace(/^~\/\.jarvis[^/]*\/worktrees\//, '').replace(/^~\/Sites\/(?:[^/]+\/)*?(?=[^/]+\/(?:src|apps|packages|terraform|k8s|docs|\.jarvis)\b)/, '')

function LiveFiles({ mission: m, events, cwd }: { mission: MissionView; events: TrailEvent[]; cwd: string }): React.JSX.Element {
  const files = useLiveFiles(m.folder || cwd, events, m.session)
  if (files.length === 0) return <PaneEmpty icon="documents-stack" text={t('mission.filesEmpty')} />
  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto px-3 py-3">
      {files.map((x) => (
        <div key={x.path} className="anim-arrive flex min-w-0 flex-col gap-1">
          <span className="px-1 text-[11px] text-[var(--bureau-encre-pale)] tabular-nums">
            {x.at ? new Date(x.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : t('mission.filesBefore')}
            {' · '}
            {x.outside ? t('mission.filesElsewhere') : x.committed ? t('mission.filesCommitted') : t('mission.filesUncommitted')}
          </span>
          <ChangeCard file={x.outside ? shortPath(x.path) : x.path} path={x.outside ? x.path : `${m.folder || cwd}/${x.path}`} lines={x.lines} />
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
export function LiveFileList({ mission: m, cwd, events, onOpen }: { mission: MissionView; cwd: string; events?: TrailEvent[]; onOpen: () => void }): React.JSX.Element {
  const files = useLiveFiles(m.folder || cwd, events, m.session)
  if (files.length === 0) return <PaneEmpty icon="documents-stack" text={t('mission.filesEmptyShort')} />
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto py-1">
      {files.map((x) => {
        const plus = x.lines.filter((l) => l.sign === '+').length
        const minus = x.lines.filter((l) => l.sign === '-').length
        const shown = x.outside ? shortPath(x.path) : x.path
        const dir = shown.includes('/') ? shown.slice(0, shown.lastIndexOf('/')) : ''
        return (
          <button key={x.path} type="button" onClick={onOpen} title={x.path} className="anim-arrive flex min-w-0 items-center gap-2 px-2.5 py-1 text-left text-[12px] hover:bg-[var(--bureau-survol)]">
            <Og name="document--pencil" size={14} />
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate font-semibold text-[var(--bureau-lien)]">{x.path.split('/').pop()}</span>
              {dir && <span className="truncate text-[11px] text-[var(--bureau-encre-pale)]">{dir}</span>}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">
              <span className="text-[var(--bureau-diff-plus)]">+{plus}</span> {minus > 0 && <span className="text-[var(--bureau-danger-texte)]">−{minus}</span>}
            </span>
            {x.at > 0 && <span className="shrink-0 text-[11px] text-[var(--bureau-encre-pale)] tabular-nums">{new Date(x.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>}
          </button>
        )
      })}
    </div>
  )
}

type LiveFile = { path: string; at: number; committed: boolean; lines: { sign: '+' | '-' | ' '; text: string }[]; /** written outside the mission's folder (another repository): `path` is absolute */ outside?: boolean }

/**
 * The files the mission changed, read from its folder and git, not from the agents' tools (Theo, 2026-10-23: « je ne
 * vois aucun fichier modifié en live », « fais quelque chose de robuste »): an agent that writes through a script, a
 * formatter or a generator changes files all the same. Every 2 s, the branch against main and what lies uncommitted;
 * a file whose count of lines changed is seen anew goes on top with the time it was seen. Its lines: what is
 * uncommitted when there is some — the work as it happens —, else what the branch brings.
 */
function useLiveFiles(cwd: string, events: TrailEvent[] = [], session = ''): LiveFile[] {
  const fromGit = useGitFiles(cwd)
  // What the agents wrote outside the mission's folder — another repository of the project, a worktree of it —, which
  // its git can't see (Theo, 2026-10-24: « les fichiers en live »): told by the hooks, each file its last change.
  const outside = useMemo(() => {
    const byFile = new Map<string, LiveFile>()
    for (const e of events) {
      if (e.kind !== 'edit' || !e.file || (cwd && e.file.startsWith(`${cwd}/`)) || (session && e.session && e.session !== session)) continue
      const lines = (e.hunks ?? []).flatMap((h) => h.lines.map((l) => ({ sign: (l[0] === '+' || l[0] === '-' ? l[0] : ' ') as '+' | '-' | ' ', text: l.slice(1) })))
      const was = byFile.get(e.file)
      byFile.set(e.file, { path: e.file, at: e.at, committed: false, outside: true, lines: was ? [...was.lines, ...lines].slice(-400) : lines })
    }
    return [...byFile.values()]
  }, [events, cwd, session])
  return useMemo(() => [...fromGit, ...outside].sort((a, b) => b.at - a.at || a.path.localeCompare(b.path)), [fromGit, outside])
}

/** The mission's folder against its base, every 2 s: see useLiveFiles. */
function useGitFiles(cwd: string): LiveFile[] {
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

/**
 * Its AI demo, at a glance on its card (Theo, 2026-10-22: « je n'avais pas vu qu'il avait fait la démo, la card
 * affichait encore À tester »): passed, failed or running, and how many steps went through.
 */
export function DemoBadge({ demo }: { demo: NonNullable<TicketRow['demo']> }): React.JSX.Element {
  const state: StateName = demo.state === 'running' ? 'active' : demo.state === 'passed' ? 'done' : demo.state === 'toTest' ? 'pending' : 'error'
  return (
    <span className={cn('flex min-w-0 shrink-0 items-center gap-1.5 text-[12px]', state === 'done' ? 'text-[var(--bureau-succes-texte)]' : state === 'error' ? 'text-[var(--bureau-danger)]' : 'text-[var(--bureau-encre-douce)]')}>
      <Og name="traffic-light" size={14} />
      <span className="tabular-nums">{t('mission.demoBadge', { ok: demo.ok, total: demo.total })}</span>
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
            <header className={cn('flex shrink-0 flex-col gap-3 border-b border-[var(--bureau-filet-doux)] px-6 py-5', bare && 'hidden')}>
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
                  <span className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-[var(--bureau-encre-section)]"><Og name="clock-history" size={14} />{t('mission.stepsDone')}</span>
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
        <h3 className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--bureau-encre-section)]">
          <Og name={x.kind?.icon ?? 'document-text'} size={16} />
          {x.title}
          {items.length > 0 && <span className="font-normal text-[var(--bureau-encre-pale)]">{done ? items.length : 0}/{items.length}</span>}
        </h3>
        {items.length > 0 ? (
          <ul className="flex flex-col gap-1.5 pl-6">
            {items.map((it, k) => (
              <li key={k} className="flex items-start gap-2 text-[13.5px] leading-snug">
                <span className="bureau-choix mt-[2px] grid size-[14px] shrink-0 place-items-center rounded-[var(--bureau-r-item)]">
                  {done && <span className="text-[10px] leading-none font-bold text-[var(--bureau-coche)]">✓</span>}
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
        <div className="flex flex-col gap-5 border-t border-[var(--bureau-filet-pale)] pt-3">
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
  const state: StateName = r.outcome === 'failed' ? 'error' : r.outcome === 'stopped' ? 'stopped' : 'done'
  return (
    <div className="flex flex-col">
      <button type="button" onClick={() => setOpen((o) => !o)} className="-mx-2 flex h-8 min-w-0 items-center gap-2.5 rounded-md px-2 text-left text-ui hover:bg-[var(--bureau-survol)]">
        <StateIcon state={state} size={12} muted={state === 'done'} className="shrink-0" />
        <span className="shrink-0">{r.step ? t(`mission.step.${r.step}` as Parameters<typeof t>[0]) : r.agent}</span>
        <span className="min-w-0 flex-1 truncate text-[12.5px] text-[var(--bureau-encre-douce)]">{r.agent}{r.description ? ` · ${r.description}` : ''}</span>
        <span className="shrink-0 text-[11.5px] text-[var(--bureau-encre-pale)] tabular-nums">{formatDuration(Math.max(0, ms))}</span>
      </button>
      {open && (
        <div className="anim-arrive mb-3 ml-[22px] flex flex-col gap-3 border-l border-dotted border-[var(--bureau-filet-fort)] pl-3">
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

/** Each kind of line on the note: a decision, a lesson, something to come back to, something that waits on the person. */
const NOTE_ICON: Record<NoteEntry['kind'], React.ComponentProps<typeof Og>['name']> = { decision: 'flag-green', learned: 'light-bulb', followup: 'clock-history', pending: 'hourglass' }
const NOTE_LABEL = { decision: 'mission.noteDecision', learned: 'mission.noteLearned', followup: 'mission.noteFollowup', pending: 'mission.notePending' } as const

export function NoteTimeline({ mission: m }: { mission: MissionView }): React.JSX.Element {
  let entries: NoteEntry[] = []
  try {
    entries = JSON.parse(m.notes || '[]') as NoteEntry[]
  } catch {
    entries = []
  }
  // A mission from before the dates: its lines, undated.
  if (entries.length === 0)
    for (const [kind, md] of [['decision', m.decisions], ['learned', m.learned], ['followup', m.followups ?? ''], ['pending', m.pending ?? '']] as const)
      for (const l of md.split('\n').map((x) => x.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim()).filter(Boolean)) entries.push({ kind, text: l, at: '' })
  const sorted = [...entries].sort((a, b) => b.at.localeCompare(a.at))
  const label = 'flex items-center gap-1.5 text-[12px] font-semibold text-[var(--bureau-encre-section)]'
  return (
    <section className="flex flex-col gap-3 px-4 py-4">
      {/* The brief on top, as a ticket's text (Theo, 2026-10-22: « une idée de ce qu'on dit faire finalement »):
          rewritten whole as the scope moves, where the dated lines below say how it got there. */}
      {m.brief?.trim() && (
        // Pinned as a sticky note of the time (Windows 7's): what the mission says it does, rewritten as it moves.
        <div className="bureau-postit flex flex-col gap-1.5 px-4 pt-3 pb-4">
          <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--bureau-ambre-encre-douce)]">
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
          <li key={`${e.kind}:${e.text}`} className="flex gap-2.5 border-b border-[var(--bureau-filet-pale)] py-2 last:border-b-0">
            <Og name={NOTE_ICON[e.kind] ?? 'light-bulb'} size={16} className="mt-[1px]" />
            <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center gap-2 text-[11.5px] text-[var(--bureau-encre-pale)]">
              <b className="font-semibold text-[var(--bureau-encre-douce)]">{t(NOTE_LABEL[e.kind] ?? 'mission.noteLearned')}</b>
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
