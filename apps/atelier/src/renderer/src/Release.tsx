import { useEffect, useRef, useState } from 'react'
import { Box, Check, Copy, ListChecks, Database, ExternalLink, GitBranch, GitMerge, LayoutDashboard, ListTodo, Route, ScrollText, Server, Smartphone, Tag as TagIcon, X, Zap, Stop } from '@/components/design/icons'
import { cn } from 'cn'
import { ToolAddInHeader, ToolPortal, useToolChanges, useTools, useToolScope, useToolViews } from './Tools'
import { SessionCut } from './ChatThread'
import { PanelHead, RowCell } from '@/components/design/panel'
import type { Ask, TicketRow } from '../../shared/entities'
import type { Project } from '../../shared/types'
import {
  RELEASE_TERMINAL_KEY,
  RELEASE_FOLDER_ID,
  journeyOf,
  type Journey,
  type ReleasePart,
  type ReleaseProgress,
  type ReleaseRow,
  type Waypoint,
  type WaypointState,
  ticketNumberOf,
} from '../../shared/release'
import { formatDuration, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { StateLabel, StateIcon, type StateName } from '@/components/design/state'
import { TicketTypeLabel } from '@/components/design/type'
import { RelativeTime } from '@/components/design/misc'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Button } from '@/components/ui/button'
import { Canvas } from '@/components/design/canvas'
import { Prose } from '@/components/design/prose'
import { RowGroup, EmptyRow, SettingsSection } from '@/components/design/settings'
import { ChevronRight } from '@/components/design/icons'
import ChatThread from './ChatThread'

import { ShadeLayer, useFrameShade } from './Shade'
import { glassClass } from '@/components/ui/card'
import type { DiffRange } from '../../shared/types'

type ReleaseView = ReleaseRow & { name: string; tickets: string[]; alive: boolean; progress: ReleaseProgress }

/** "14:21": when a stage was reached. */
const clock = (iso?: string): string =>
  iso ? new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''

/**
 * A release's view (Theo, 2026-10-14: the most stressful moment of the cycle, told by what really
 * moves). Across the top, its stages; in the middle, the code's way from the tickets to each part in
 * production, then what ships for people — and at the end, the release sheet; on the right, its
 * session in the chat. Everything drawn is what the session declared with `release_progress`:
 * the screen computes nothing.
 */
type ReleaseProps = {
  id: number
  projects: Project[]
  tickets: TicketRow[]
  onClose: () => void
  /** a ticket of the release clicked: its page */
  onOpenTicket: (t: TicketRow) => void
}

/**
 * A release, over the page in the frame's terrain, as a ticket or the factory (Theo, 2026-10-19: « du
 * gros legacy en termes d'UI »): its session in the middle, its questions in the thread, its views in
 * the tool area. Its hooks live inside its layer: declared outside, its views counted as covered.
 */
export default function Release(props: ReleaseProps): React.JSX.Element {
  return (
    <ShadeLayer className="absolute inset-0 z-30 flex flex-col">
      <ReleaseScreen {...props} />
    </ShadeLayer>
  )
}

function ReleaseScreen({ id, projects, tickets, onClose, onOpenTicket }: ReleaseProps): React.JSX.Element {
  const [l, setL] = useState<ReleaseView | null>(null)
  // Its side views in the tool area every screen shares (Tools.tsx): the drawing, its tickets, what it
  // brings to main, the recap; its session in the middle. It has its own pages there, as a ticket has.
  const tools = useTools()
  const scope = `release:${id}`
  useToolScope(scope)
  useToolViews('release', [
    { id: 'progress', name: t('ticketStory.progress'), Icon: ListTodo },
    { id: 'journey', name: t('releaseView.tabs.journey'), Icon: Route },
    { id: 'tickets', name: t('releaseView.tabs.tickets'), Icon: ListChecks, count: l ? tickets.filter((x) => l.tickets.includes(x.id)).length : 0 },
    { id: 'recap', name: t('releaseView.tabs.recap'), Icon: ScrollText },
  ])
  // Its blocks follow its state, as a ticket's (TicketStory): running, its progress and its drawing; over, its
  // recap. Once known and steady; closed or added after, your choice holds until it changes state.
  const stateKey = l ? (l.state === 'running' ? 'running' : l.progress.recap ? 'recap' : 'over') : ''
  useEffect(() => {
    if (!stateKey || tools.scope !== scope) return
    const timer = setTimeout(() => {
      const key = `atelier.releaseStage.${id}`
      let was = ''
      try {
        was = localStorage.getItem(key) ?? ''
        localStorage.setItem(key, stateKey)
      } catch {
        /* not kept */
      }
      if (was !== stateKey) tools.showOnly(stateKey === 'running' ? ['progress', 'journey'] : stateKey === 'recap' ? ['recap'] : ['progress'])
    }, 400)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateKey, tools.scope])
  // The part clicked in the drawing: the recap opens on its section.
  const [part, setPart] = useState('')
  const [asks, setAsks] = useState<Ask[]>([])
  const draftFolder = RELEASE_FOLDER_ID(id)
  // Coming back to a finished release: its session resumed, with all it said and did.
  const [resuming, setResuming] = useState(false)
  const [resumeError, setResumeError] = useState('')
  const resume = (): void => {
    setResuming(true)
    setResumeError('')
    void window.atelier.resumeRelease(id).then((r) => {
      setResuming(false)
      if (!r.ok) setResumeError(r.reason)
    })
  }

  // Cut off (Jarvis restarted) while it was running: its session resumes on its own, once — no button
  // to look for (Theo, 2026-10-19: « reprendre par défaut la session »).
  const autoResumed = useRef(false)
  useEffect(() => {
    if (!l || autoResumed.current || l.state !== 'running' || l.alive || !l.session) return
    autoResumed.current = true
    resume()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [l?.state, l?.alive, l?.session])

  // The release is re-read like the list: a database write doesn't stir a folder watcher.
  useEffect(() => {
    const read = (): void => void window.atelier.release(id).then(setL)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [id])

  // Its questions arrive through its folder, like a ticket's.
  useEffect(() => {
    void window.atelier.openDraft(draftFolder).then((d) => setAsks(d.asks))
    return window.atelier.onDraftChange((which, d) => {
      if (which === draftFolder) setAsks(d.asks)
    })
  }, [draftFolder])

  const pendingAsk = asks[0] ?? null
  const shipping = l ? tickets.filter((ticket) => l.tickets.includes(ticket.id)) : []
  // The terrain beats while it works, glows while it waits on you.
  useFrameShade(l ? { activity: shipping.length, busy: l.state === 'running' && l.alive && !pendingAsk, waiting: pendingAsk !== null } : null)

  if (!l) return <></>

  const project = projects.find((p) => p.path === l.project)
  const projectName = project?.name ?? l.project.split('/').pop() ?? ''
  // Each in its tab, in halves like a ticket's (Theo, 2026-10-14): the drawing (dimmed while there is
  // nothing to draw — a release from before release_progress), its tickets, what it brings to main,
  // the recap (dimmed until written), and the session.
  const drawn = l.state === 'running' || l.progress.stage !== ''
  const status: { state: StateName; label: string } =
    l.state === 'done'
      ? { state: 'done', label: t('releaseView.done') }
      : l.state === 'failed'
        ? { state: 'error', label: t('releaseView.failed') }
        : pendingAsk
          ? { state: 'waitingOnYou', label: t('tickets.waitingOnYou') }
          : { state: 'active', label: t('releaseView.running') }

  const content = (v: 'journey' | 'tickets' | 'recap'): React.ReactNode => {
    switch (v) {
      case 'journey':
        return drawn ? (
          <Journey
            l={l}
            tickets={shipping}
            projectName={projectName}
            onTicket={onOpenTicket}
            onPart={
              l.progress.recap
                ? (name) => {
                    setPart(name)
                    tools.reveal('recap')
                  }
                : undefined
            }
          />
        ) : (
          <p className="p-6 text-ui text-muted-foreground">{t('releaseView.noJourney')}</p>
        )
      case 'tickets':
        return <TicketList tickets={shipping} projects={projects} progress={l.progress} onOpen={onOpenTicket} />
      case 'recap':
        return l.progress.recap ? <Recap text={l.progress.recap} part={part} /> : <p className="p-6 text-ui text-muted-foreground">{t('releaseView.noRecap')}</p>
    }
  }
  // The session, in the middle: what it says and does, its questions in the thread.
  const session = (
    <div className="flex min-h-0 flex-1 flex-col">
      <ChatThread
        key={l.alive ? 'live' : 'closed'}
        chatKey={RELEASE_TERMINAL_KEY(id)}
        project={l.project}
        cwd={l.worktree}
        folder={draftFolder}
        ask={pendingAsk}
        closed={l.session}
        onOpenInside={(u) => tools.openUrl(u)}
        scene
      />
      {resumeError && <p className="px-6 pb-2 text-note text-etat-danger-texte">{resumeError}</p>}
    </div>
  )
  // Its session closed: said in the thread, and the box where you write picks it up (SessionCut), as a cut ticket.
  const closedSession =
    !l.alive && l.session && !resuming
      ? {
          resume,
          send: (text: string) => {
            setResuming(true)
            void window.atelier.resumeRelease(id).then((r) => {
              setResuming(false)
              if (!r.ok) return setResumeError(r.reason)
              void window.atelier.chat.send(RELEASE_TERMINAL_KEY(id), text)
            })
          },
          line: t('releaseView.sessionClosed'),
          placeholder: t('releaseView.resumePlaceholder'),
        }
      : null
  return (
    <>
      <div className={cn('flex h-11 shrink-0 items-center gap-2 border-b pr-3 pl-[calc(0.75rem+var(--bar-inset,0px))]', glassClass)}>
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={onClose} aria-label={t('common.close')}>
          <X className="size-4" />
        </Button>
        <ProjectIcon project={l.project} name={projectName} size={16} />
        <span className="truncate text-page font-medium">{l.name}</span>
        <StateLabel state={status.state} label={status.label} className="ml-2" />
        <span className="flex-1" />
        {l.state === 'running' && (
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => void window.atelier.stopRelease(id)}>
            <Stop className="size-3" />
            {t('releaseView.stop')}
          </Button>
        )}
        <ToolAddInHeader />
      </div>
      <SessionCut.Provider value={closedSession}>
        <div className="flex min-h-0 flex-1 flex-col">{session}</div>
      </SessionCut.Provider>
      <ToolPortal id="progress">
        <Progress l={l} waiting={pendingAsk !== null} count={shipping.length} />
      </ToolPortal>
      <ReleaseChanges id={id} />
      {(['journey', 'tickets', 'recap'] as const).map((v) => (
        <ToolPortal key={v} id={v}>
          {content(v)}
        </ToolPortal>
      ))}

    </>
  )
}

// ── The stages ─────────────────────────────────────────────────────────────

/** The journey as drawn: the stages and the path the session declared, or a release from before as it was. */
const journey = (l: ReleaseView): Journey => journeyOf(l.progress, (stage) => t(`releaseView.stages.${stage}`))

/** Each stage's state: those before the current one are done; the current one works, waits on you, or failed. */
function stageStates(l: ReleaseView, j: Journey, waiting: boolean): StateName[] {
  return j.stages.map((_, i) => {
    if (l.state === 'done') return 'done'
    // A session that hasn't said anything yet is reading.
    const at = Math.max(j.current, 0)
    if (i < at) return 'done'
    if (i > at) return 'pending'
    if (l.state === 'failed') return 'error'
    return waiting ? 'waitingOnYou' : 'active'
  })
}

/**
 * A release's progress, in the tool area as a ticket's (Theo, 2026-10-18): how it ended, once it has —
 * the one line that says it —, then its stages one under the other, told as a ticket's phases (Beat).
 */
function Progress({ l, waiting, count }: { l: ReleaseView; waiting: boolean; count: number }): React.JSX.Element {
  const j = journey(l)
  const states = stageStates(l, j, waiting)
  const done = states.filter((x) => x === 'done').length
  const now = j.stages[Math.max(j.current, 0)]
  // The head every panel has (panel.tsx), then its stages as a list's rows (Theo, 2026-10-21: « repasser sur la
  // page de livraison »).
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PanelHead
        state={l.state === 'done' ? 'done' : l.state === 'failed' ? 'error' : waiting ? 'waitingOnYou' : 'active'}
        title={l.state === 'done' ? t('releaseView.headDone', { count }) : l.state === 'failed' ? t('releaseView.failed') : now ? now.label : t('releaseView.running')}
        parts={[
          { n: done, tone: 'done' },
          { n: states.filter((x) => x === 'active').length, tone: 'active' },
          { n: states.filter((x) => x === 'waitingOnYou').length, tone: 'attention' },
          { n: states.filter((x) => x === 'error').length, tone: 'danger' },
        ]}
        total={j.stages.length}
        meta={<span>{t('releaseView.tickets', { count })}</span>}
      />
      {l.state !== 'running' && (
        <div className="px-4 pt-4">
          <Outcome l={l} count={count} />
        </div>
      )}
      <ol className="flex flex-col py-1.5">
        {j.stages.map((stage, i) => (
          <li key={stage.key} className={cn('flex items-start gap-3 px-4 py-2.5', states[i] === 'active' && 'bg-white/[0.03]')}>
            <RowCell
              state={states[i] === 'done' ? 'done' : states[i] === 'active' ? 'active' : states[i] === 'waitingOnYou' ? 'attention' : states[i] === 'error' ? 'danger' : 'todo'}
              className="mt-[8px]"
            />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={cn('text-[14px] leading-[1.6]', states[i] === 'pending' ? 'text-muted-foreground' : states[i] === 'active' ? 'font-medium text-[var(--texte-fort)]' : 'text-[var(--texte-lecture)]')}>{stage.label}</span>
              {(stage.note || stage.at) && <span className="text-note text-muted-foreground">{stage.note || clock(stage.at)}</span>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

// ── The journey: tickets → the path the session declared → the project's parts ─

/** A part's icon, from what it is called. */
function partIcon(name: string): typeof Box {
  const n = name.toLowerCase()
  if (/supabase|base|database|migration|sql|db\b/.test(n)) return Database
  if (/edge/.test(n)) return Zap
  if (/api|function|server|backend/.test(n)) return Server
  if (/app|mobile|ios|android/.test(n)) return Smartphone
  if (/bo\b|back-office|backoffice|admin|web|site|dashboard/.test(n)) return LayoutDashboard
  return Box
}

const POINT_ICON: Record<Waypoint['kind'], typeof Box> = { branch: GitBranch, pr: GitMerge, tag: TagIcon, step: Route }

/** Room above the drawing for its columns' titles. */
const TITLES = 32
const PART_ROW = 70
const TICKET_ROW = 104
const CARD = { ticket: 210, point: 180, parts: 220 }

/** The columns over the drawing's width: tickets, each point of the path, the parts; the edges take the rest. */
function geometry(points: number): { W: number; ticket: number; point: number[]; parts: number } {
  const W = Math.max(980, CARD.ticket + CARD.parts + points * CARD.point + (points + 1) * 56)
  const gap = (W - CARD.ticket - CARD.parts - points * CARD.point) / (points + 1)
  return { W, ticket: 0, point: Array.from({ length: points }, (_, k) => CARD.ticket + gap * (k + 1) + CARD.point * k), parts: W - CARD.parts }
}

const curve = (x1: number, y1: number, x2: number, y2: number): string => {
  const dx = (x2 - x1) * 0.5
  return `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
}

type Edge = 'done' | 'active' | 'wait' | 'idle' | 'error'
const edgeOf = (state: ReleasePart['state'] | WaypointState): Edge =>
  state === 'done' ? 'done' : state === 'active' ? 'active' : state === 'waiting' ? 'wait' : state === 'error' ? 'error' : 'idle'

/** Under a point, when the session said nothing there: what a branch or a PR is waiting for. */
function pointLine(x: Waypoint): string {
  if (x.line) return x.line
  if (x.kind === 'branch' && x.state === 'pending') return t('releaseView.branchPending')
  if (x.kind === 'pr') return x.state === 'pending' ? t('releaseView.prPending') : x.state === 'done' ? t('releaseView.prMerged') : x.state === 'waiting' ? t('releaseView.yourMerge') : ''
  return ''
}

/**
 * The code's way to production, drawn from what the session declared: each ticket into the first
 * point of the path (a release branch, main), from point to point (a PR, a tag), and from each point
 * the parts it ships. What works moves, what waits on the person glows, what's done is green, what
 * the release doesn't touch stays dotted.
 */
function Journey({
  l,
  tickets,
  projectName,
  onPart,
  onTicket,
}: {
  l: ReleaseView
  tickets: TicketRow[]
  projectName: string
  /** a part clicked: its section of the recap, once there is one */
  onPart?: (name: string) => void
  /** a ticket clicked: its page */
  onTicket: (t: TicketRow) => void
}): React.JSX.Element {
  const j = journey(l)
  const p = l.progress
  const { parts, path } = j
  const G = geometry(path.length)
  const H = Math.max(parts.length * PART_ROW, tickets.length * TICKET_ROW, 220)
  const partY = (i: number): number => H / 2 + (i - (parts.length - 1) / 2) * PART_ROW
  const ticketY = (i: number): number => H / 2 + (i - (tickets.length - 1) / 2) * TICKET_ROW
  // A point sits level with the parts it ships; two points side by side never at the same height.
  const pointY: number[] = []
  path.forEach((x, k) => {
    const mine = parts.map((part, i) => ({ part, y: partY(i) })).filter((q) => q.part.from === x.name)
    let y = mine.length > 0 ? mine.reduce((n, q) => n + q.y, 0) / mine.length : H / 2
    if (k > 0 && Math.abs(y - pointY[k - 1]) < 60) y = pointY[k - 1] + 80
    pointY.push(Math.min(Math.max(y, 40), H - 40))
  })
  const done = l.state === 'done'
  const gathered = done || ['active', 'waiting', 'done'].includes(path[0]?.state ?? '')
  const edge = (d: string, kind: Edge, key: string): React.JSX.Element => (
    <path
      key={key}
      d={d}
      pathLength={kind === 'done' ? 1 : undefined}
      fill="none"
      strokeWidth={kind === 'idle' ? 1 : 1.75}
      className={cn(
        kind === 'done' && 'trajet-trace stroke-etat-succes/70',
        kind === 'active' && 'trajet-flux stroke-etat-actif',
        kind === 'wait' && 'trajet-flux stroke-etat-attention',
        kind === 'error' && 'stroke-etat-danger',
        kind === 'idle' && 'stroke-border',
      )}
      strokeDasharray={kind === 'idle' ? '3 4' : undefined}
    />
  )
  const indexOf = (name: string): number => Math.max(0, path.findIndex((x) => x.name === name))
  type Column = 'tickets' | 'branch' | 'main' | 'path' | 'production'
  const titles: [Column, number][] = [
    ['tickets', G.ticket],
    ...(j.legacy ? ([['branch', G.point[0]], ['main', G.point[1]]] as [Column, number][]) : ([['path', G.point[0]]] as [Column, number][])),
    ['production', G.parts],
  ]
  const fromFirst = j.legacy && parts.some((x) => x.from === path[0]?.name)
  return (
    <Canvas width={G.W} height={H + TITLES} className="min-h-0 flex-1">
    <div className="relative" style={{ top: TITLES, width: G.W, height: H }}>
      <svg width={G.W} height={H} className="absolute inset-0 overflow-visible">
        {path.length > 0 && tickets.map((ticket, i) => edge(curve(G.ticket + CARD.ticket, ticketY(i), G.point[0], pointY[0]), gathered ? 'done' : 'idle', ticket.id))}
        {path.slice(1).map((x, k) => edge(curve(G.point[k] + CARD.point, pointY[k] + 8, G.point[k + 1], pointY[k + 1]), done ? 'done' : edgeOf(x.state), `p-${x.name}`))}
        {parts.map((x, i) => {
          const k = indexOf(x.from)
          return edge(curve(G.point[k] + CARD.point, pointY[k] - (k < path.length - 1 ? 8 : 0), G.parts, partY(i)), edgeOf(x.state), x.name)
        })}
      </svg>
      {titles.map(([column, x]) => (
        <span key={column} className="absolute -top-7 text-micro font-medium tracking-wide text-muted-foreground uppercase" style={{ left: x }}>
          {t(`releaseView.columns.${column}`)}
        </span>
      ))}
      {fromFirst && (
        <span className="absolute rounded-none bg-background px-1 text-micro text-muted-foreground" style={{ left: G.point[0] + CARD.point + 30, top: Math.min(pointY[0], partY(0)) - 4 }}>
          {t('releaseView.beforeMerge')}
        </span>
      )}

      {tickets.map((ticket, i) => (
        <Node key={ticket.id} x={G.ticket} y={ticketY(i)} w={CARD.ticket} onClick={() => onTicket(ticket)}>
          <span className="flex items-center gap-2">
            <StateIcon state={gathered ? 'done' : 'pending'} />
            <span className="font-mono text-note text-muted-foreground">{shortId(projectName, ticket.number)}</span>
            <TicketTypeLabel type={ticket.type} />
            <span className="flex-1" />
            {ticket.pr && <span className="font-mono text-note text-muted-foreground">#{ticket.pr}</span>}
          </span>
          <span className="line-clamp-3 text-ui leading-[18px]">
            {p.shipping.find((x) => ticketNumberOf(x.ticket) === ticket.number)?.change || ticket.title.trim() || t('tickets.untitled')}
          </span>
        </Node>
      ))}

      {path.map((x, k) => {
        const Icon = POINT_ICON[x.kind] ?? Route
        const waitingOnYou = x.state === 'waiting' && !done
        const shown = done && x.state !== 'error' ? 'done' : x.state
        return (
          <Node
            key={x.name}
            x={G.point[k]}
            y={pointY[k]}
            w={CARD.point}
            tone={waitingOnYou ? 'attention' : x.state === 'error' ? 'danger' : undefined}
            dim={shown === 'pending'}
            live={shown === 'active'}
          >
            <span className="flex items-center gap-2 font-mono text-ui">
              <Icon className={cn('size-3.5 shrink-0', shown === 'done' ? 'text-etat-succes' : waitingOnYou ? 'text-etat-attention' : 'text-muted-foreground')} />
              <span className="truncate">{x.name}</span>
            </span>
            <span className={cn('truncate text-note', waitingOnYou ? 'font-medium text-etat-attention-texte' : 'text-muted-foreground')}>{pointLine({ ...x, state: shown })}</span>
            {waitingOnYou && x.url && (
              <Button size="sm" className="mt-1 h-6 gap-1 self-start px-2 text-note" onClick={() => window.open(x.url, '_blank')}>
                {t('releaseView.openPr')} <ExternalLink className="size-3" />
              </Button>
            )}
          </Node>
        )
      })}

      {parts.length === 0 && (
        <span className="absolute -translate-y-1/2 text-note text-muted-foreground" style={{ left: G.parts, top: H / 2, width: CARD.parts }}>
          {t('releaseView.noParts')}
        </span>
      )}
      {parts.map((x, i) => {
        const Icon = partIcon(x.name)
        return (
          <Node
            key={x.name}
            x={G.parts}
            y={partY(i)}
            w={CARD.parts}
            dim={x.state === 'unchanged'}
            live={x.state === 'active'}
            tone={x.state === 'error' ? 'danger' : undefined}
            onClick={onPart && (() => onPart(x.name))}
          >
            <span className="flex items-center gap-2">
              <Icon className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate text-ui font-medium">{x.name}</span>
              {x.state !== 'unchanged' && <StateIcon state={x.state === 'error' ? 'error' : x.state} className={cn(x.state === 'done' && 'anim-pop')} />}
            </span>
            <span className={cn('truncate text-note', x.state === 'active' ? 'text-etat-actif-texte' : 'text-muted-foreground')}>
              {x.line || (x.state === 'unchanged' ? t('releaseView.unchanged') : ' ')}
            </span>
          </Node>
        )
      })}
    </div>
    </Canvas>
  )
}

function Node({
  x,
  y,
  w,
  children,
  tone,
  dim = false,
  live = false,
  onClick,
}: {
  x: number
  y: number
  w: number
  children: React.ReactNode
  tone?: 'attention' | 'danger'
  dim?: boolean
  live?: boolean
  onClick?: () => void
}): React.JSX.Element {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'text-left',
        onClick && 'cursor-pointer hover:border-foreground/40',
        'absolute flex -translate-y-1/2 flex-col gap-1 overflow-hidden rounded-lg border bg-surface-panneau px-3 py-2 shadow-sm',
        tone === 'attention' && 'border-etat-attention/70 bg-etat-attention-fond ring-2 ring-etat-attention/25',
        tone === 'danger' && 'border-etat-danger/60',
        dim && 'border-dashed bg-transparent opacity-55 shadow-none',
        live && 'border-etat-actif/60',
      )}
      style={{ left: x, top: y, width: w }}
    >
      {children}
      {live && (
        <span className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-etat-actif/15">
          <span className="phase-en-cours absolute inset-y-0 left-0 w-1/3 bg-etat-actif" />
        </span>
      )}
    </Tag>
  )
}

// ── What it brings to main ─────────────────────────────────────────────────

/**
 * Every ticket's changes at once: the release PR's diff, in the Modifs view a ticket has — main
 * before it to its merge (or to its head while it's open), read in the project's folder.
 */
function ReleaseChanges({ id }: { id: number }): null {
  const [d, setD] = useState<{ cwd: string; range: DiffRange } | null>(null)
  useEffect(() => {
    let alive = true
    void window.atelier.releaseDiffRange(id).then((r) => alive && setD(r))
    return () => {
      alive = false
    }
  }, [id])
  // Modifs, the project's tool, reads the release's range while it's in front.
  useToolChanges(d)
  return null
}

// ── The recap ──────────────────────────────────────────────────────────────

/**
 * Everything that went out, as the session wrote it at the end (Markdown, its own form). A part
 * clicked in the drawing scrolls to the heading that names it, if there is one.
 */
function Recap({ text, part }: { text: string; part: string }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!part || !box.current) return
    const heading = [...box.current.querySelectorAll('h1, h2, h3, h4')].find((h) => h.textContent?.toLowerCase().includes(part.toLowerCase()))
    heading?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [part, text])
  return (
    <div ref={box} className="min-h-0 flex-1 overflow-auto">
      <PanelHead state="done" title={t('releaseView.recapHead')} />
      <div className="mesure px-4 py-4">
        <Prose text={text} />
      </div>
    </div>
  )
}

// ── How it ended ───────────────────────────────────────────────────────────

/**
 * How it ended, in one line: shipped (since when, how long) or failed (its first line). What the
 * session said in full is in its chat; the release notes and what's left by hand unfold below.
 */
function Outcome({ l, count }: { l: ReleaseView; count: number }): React.JSX.Element {
  const p = l.progress
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(false)
  const done = l.state === 'done'
  const ended = l.ended_at ?? ''
  const more = done && p.releaseNotes
  return (
    <section
      className={cn(
        // Quiet, under the panel's head that already says how it ended: the head line and its notes, no colour block.
        'flex flex-col border',
        done ? 'border-white/[0.08] bg-white/[0.02]' : 'border-etat-danger/30 bg-etat-danger/[0.04]',
      )}
    >
      <div className="flex min-h-12 items-center gap-3 px-4 py-2.5">
        {done ? (
          <span className="anim-pop flex size-6 shrink-0 items-center justify-center rounded-sm bg-etat-succes text-background">
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        ) : (
          <StateIcon state="error" size={18} />
        )}
        <span className="text-ui font-semibold">{done ? t('releaseView.shipped') : t('releaseView.failedTitle')}</span>
        <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">
          {done
            ? t('releaseView.shippedLine', {
                time: clock(p.at.done ?? ended),
                tickets: t('releaseView.tickets', { count }),
                duration: ended ? formatDuration(Date.parse(ended) - Date.parse(l.created_at)) : '',
              })
            : l.reason.split('\n')[0]}
        </span>
        {more && (
          <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-note text-muted-foreground" onClick={() => setOpen(!open)}>
            {t('releaseView.releaseNotes')}
            <ChevronRight className={cn('size-3 transition-transform', open && 'rotate-90')} />
          </Button>
        )}
      </div>
      {open && more && (
        <div className="flex flex-col gap-3 border-t border-etat-succes/20 px-4 py-3">
          {p.releaseNotes && (
            <div className="flex items-start gap-3">
              <p className="min-w-0 flex-1 whitespace-pre-wrap text-ui">{p.releaseNotes}</p>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 shrink-0 gap-1 px-2 text-note"
                onClick={() => {
                  void navigator.clipboard.writeText(p.releaseNotes)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
              >
                {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                {copied ? t('releaseView.copied') : t('releaseView.copy')}
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

/**
 * The Livraisons page, in the rail: every release, the latest first — the running ones and the
 * finished ones, to come back to one (a build that failed after it ended). A row opens the
 * release's view, where its session resumes. Releases start from the Tickets page, « À livrer ».
 * Below, the tickets they shipped: they left the board, this is where one finds them again.
 */
export function Releases({ projects, onOpenTicket }: { projects: Project[]; onOpenTicket: (t: TicketRow) => void }): React.JSX.Element {
  const [list, setList] = useState<ReleaseView[] | null>(null)
  const [tickets, setTickets] = useState<TicketRow[]>([])
  const [open, setOpen] = useState<number | null>(null)
  useEffect(() => {
    if (typeof window.atelier.releases !== 'function') return setList([])
    const read = (): void => void window.atelier.releases().then(setList)
    read()
    void window.atelier.localTickets().then(setTickets)
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [])
  const projectOf = (l: ReleaseView): Project | undefined => projects.find((p) => p.path === l.project)
  const identsOf = (l: ReleaseView): string =>
    l.tickets
      .map((id) => tickets.find((x) => x.id === id))
      .filter((x): x is TicketRow => !!x && x.number != null)
      .map((x) => shortId(projectOf(l)?.name ?? '', x.number))
      .join(' · ')
  return (
    <SettingsSection title={t('releaseView.history')}>
      <p className="mb-2 text-note text-muted-foreground">{t('releaseView.historyHint')}</p>
      <RowGroup>
        {list !== null && list.length === 0 && <EmptyRow>{t('releaseView.noHistory')}</EmptyRow>}
        {(list ?? []).map((l) => {
          const p = projectOf(l)
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => setOpen(l.id)}
              className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left hover:bg-accent/50"
            >
              <StateLabel
                state={l.state === 'done' ? 'done' : l.state === 'failed' ? 'error' : 'active'}
                label={l.state === 'done' ? t('releaseView.done') : l.state === 'failed' ? t('releaseView.failed') : t('releaseView.running')}
              />
              {p && <ProjectIcon project={p.path} name={p.name} size={14} />}
              <span className="shrink-0 text-ui">{l.name}</span>
              <span className="shrink-0 font-mono text-note text-muted-foreground">{identsOf(l)}</span>
              <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">{l.reason.split('\n')[0]}</span>
              {l.ended_at && <RelativeTime date={l.ended_at} />}
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          )
        })}
      </RowGroup>
      {open !== null && <Release id={open} projects={projects} tickets={tickets} onClose={() => setOpen(null)} onOpenTicket={onOpenTicket} />}
      <ShippedTickets releases={(list ?? []).filter((l) => l.state === 'done')} tickets={tickets} projects={projects} onOpen={onOpenTicket} />
    </SettingsSection>
  )
}

/** A shipped ticket's line: its number, type, title, and on the right what situates it. Its state, when another page says it (Usine). */
export function TicketLine({
  ticket,
  project,
  aside,
  state,
  onOpen,
}: {
  ticket: TicketRow
  project?: Project
  aside?: string
  state?: StateName
  onOpen: () => void
}): React.JSX.Element {
  return (
    <button type="button" onClick={onOpen} className="flex h-9 w-full items-center gap-3 px-3 text-left hover:bg-accent/50">
      <StateIcon state={state ?? (ticket.pr_state === 'MERGED' ? 'done' : 'inProgress')} muted />
      {project && <ProjectIcon project={project.path} name={project.name} size={14} />}
      <span className="w-14 shrink-0 font-mono text-note text-muted-foreground">{shortId(project?.name ?? '', ticket.number)}</span>
      <span className="flex w-[72px] shrink-0">
        <TicketTypeLabel type={ticket.type} />
      </span>
      <span className="min-w-0 flex-1 truncate text-ui">{ticket.title.trim() || t('tickets.untitled')}</span>
      {aside && <span className="max-w-[45%] shrink-0 truncate text-note text-muted-foreground">{aside}</span>}
      {ticket.pr != null && <span className="w-12 shrink-0 text-right font-mono text-note text-muted-foreground">#{ticket.pr}</span>}
    </button>
  )
}

/** A release's tickets, in its view: each opens its page; under it, what it changes for people, when the session said. */
function TicketList({
  tickets,
  projects,
  progress,
  onOpen,
}: {
  tickets: TicketRow[]
  projects: Project[]
  progress: ReleaseProgress
  onOpen: (t: TicketRow) => void
}): React.JSX.Element {
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <PanelHead state="done" title={t('releaseView.tickets', { count: tickets.length })} />
      <div className="px-4 py-4">
      <RowGroup>
        {tickets.map((ticket) => (
          <TicketLine
            key={ticket.id}
            ticket={ticket}
            project={projects.find((x) => x.path === ticket.project)}
            aside={progress.shipping.find((x) => ticketNumberOf(x.ticket) === ticket.number)?.change}
            onOpen={() => onOpen(ticket)}
          />
        ))}
      </RowGroup>
      </div>
    </div>
  )
}

/** The tickets of done releases, the latest release first: each opens its ticket. */
function ShippedTickets({
  releases,
  tickets,
  projects,
  onOpen,
}: {
  releases: ReleaseView[]
  tickets: TicketRow[]
  projects: Project[]
  onOpen: (t: TicketRow) => void
}): React.JSX.Element | null {
  const rows = releases.flatMap((l) =>
    l.tickets
      .map((id) => tickets.find((x) => x.id === id))
      .filter((x): x is TicketRow => !!x)
      .map((ticket) => ({ ticket, release: l })),
  )
  if (rows.length === 0) return null
  return (
    <div className="mt-8">
      <h3 className="mb-2 text-ui font-semibold">{t('releaseView.shippedTickets')}</h3>
      <RowGroup>
        {rows.map(({ ticket, release }) => (
          <TicketLine
            key={`${release.id}:${ticket.id}`}
            ticket={ticket}
            project={projects.find((x) => x.path === ticket.project)}
            aside={release.name}
            onOpen={() => onOpen(ticket)}
          />
        ))}
      </RowGroup>
    </div>
  )
}
