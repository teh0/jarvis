import { useEffect, useRef, useState } from 'react'
import { Box, Check, Copy, ListChecks, Database, ExternalLink, GitBranch, GitMerge, LayoutDashboard, Route, ScrollText, Server, Smartphone, Tag as TagIcon, X, Zap, Stop } from '@/components/design/icons'
import { cn } from 'cn'
import { ToolAddInHeader, ToolPortal, useStageBlocks, useToolChanges, useTools, useToolScope, useToolViews } from './Tools'
import { SessionCut } from './ChatThread'
import { PanelHead, type Step } from '@/components/design/panel'
import { Canvas } from '@/components/design/canvas'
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
import { PrNumbers } from '@/components/design/prNumbers'
import { prsState } from '../../shared/pr'
import { RelativeTime } from '@/components/design/misc'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Button } from '@/components/ui/button'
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
    { id: 'progress', name: t('ticketStory.progress'), Icon: Route },
    { id: 'tickets', name: t('releaseView.tabs.tickets'), Icon: ListChecks, count: l ? tickets.filter((x) => l.tickets.includes(x.id)).length : 0 },
    { id: 'recap', name: t('releaseView.tabs.recap'), Icon: ScrollText },
  ])
  // Its blocks follow its state, as a ticket's (Tools' useStageBlocks): its progress — the drawing, opened wide
  // enough to read its cards —; over, its recap beside it.
  const stateKey = l ? (l.state === 'running' ? 'running' : l.progress.recap ? 'recap' : 'over') : null
  useStageBlocks(stateKey, stateKey === 'recap' ? ['progress', 'recap'] : ['progress'], Math.round(Math.min(720, window.innerWidth * 0.5)))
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
        <Progress l={l} waiting={pendingAsk !== null} count={shipping.length} drawing={content('journey')} />
      </ToolPortal>
      <ReleaseChanges id={id} />
      {(['tickets', 'recap'] as const).map((v) => (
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

/** A stage's state as the head's segments colour it. */
const stepOf = (s: StateName): Step['state'] =>
  s === 'done' ? 'done' : s === 'active' ? 'active' : s === 'waitingOnYou' ? 'attention' : s === 'error' ? 'danger' : 'todo'

/**
 * A release's progress, in the tool area as a ticket's (Theo, 2026-10-18): how it ended, once it has —
 * the one line that says it —, its stages as one bar cut in segments, then the way to production drawn.
 */
function Progress({ l, waiting, count, drawing }: { l: ReleaseView; waiting: boolean; count: number; drawing: React.ReactNode }): React.JSX.Element {
  const j = journey(l)
  const states = stageStates(l, j, waiting)
  const now = j.stages[Math.max(j.current, 0)]
  // The head every panel has (panel.tsx), then the way to production drawn — not a list (Theo, 2026-10-21:
  // « mettre en avant la progression en graphe plutôt qu'un onglet de la sorte »).
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PanelHead
        title={l.state === 'done' ? t('releaseView.headDone', { count }) : l.state === 'failed' ? t('releaseView.failed') : now ? now.label : t('releaseView.running')}
        steps={j.stages.map((stage, i) => ({ key: stage.key, label: stage.label, state: stepOf(states[i]) }))}
      />
      {l.state !== 'running' && (
        <div className="shrink-0 px-4 pt-3">
          <Outcome l={l} count={count} />
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col">{drawing}</div>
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

/** The drawing's measures: two columns of cards, a gap between rows, room for the curves between steps. */
const CARD_W = 236
const GAP = 14
const STEP = 52
const W = CARD_W * 2 + GAP
const H_TICKET = 96
const H_POINT = 62
/** a point that waits on the person carries its button */
const H_POINT_ASK = 92
const H_PART = 60

/** A curve down from one card's bottom to another's top. */
const down = (x1: number, y1: number, x2: number, y2: number): string => {
  const dy = (y2 - y1) * 0.5
  return `M${x1} ${y1} C${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`
}

/** Cards two by two from `top`, a last one alone centered: each one's left and top. */
function grid(n: number, top: number, h: number): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const alone = i === n - 1 && n % 2 === 1
    return { x: alone ? (W - CARD_W) / 2 : (i % 2) * (CARD_W + GAP), y: top + Math.floor(i / 2) * (h + GAP) }
  })
}
const gridHeight = (n: number, h: number): number => (n === 0 ? 0 : Math.ceil(n / 2) * (h + GAP) - GAP)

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
 * The code's way to production, drawn from what the session declared, top to bottom on a board
 * (Theo, 2026-10-21: « afficher le diagramme verticalement, les éléments en plus grand », the cards
 * kept): the tickets, each point of the path one under the other, then the parts, each from the point
 * that ships it. The panel is tall and narrow: the board fits its width and one scrolls down. What
 * works moves, what waits on the person glows, what's done is green; the parts the release doesn't
 * touch, in one line at the end.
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
  const { path } = j
  const done = l.state === 'done'
  const gathered = done || ['active', 'waiting', 'done'].includes(path[0]?.state ?? '')
  // A point as shown: once the release is done, everything on its way is.
  const shownOf = (x: Waypoint): WaypointState => (done && x.state !== 'error' ? 'done' : x.state)
  const asks = (x: Waypoint): boolean => shownOf(x) === 'waiting' && !!x.url
  const parts = j.parts.filter((x) => x.state !== 'unchanged')
  const unchanged = j.parts.filter((x) => x.state === 'unchanged')

  // Top to bottom: the tickets, the points, the parts.
  const ticketAt = grid(tickets.length, 0, H_TICKET)
  let y = gridHeight(tickets.length, H_TICKET) + (tickets.length > 0 ? STEP : 0)
  const pointAt = path.map((x) => {
    const at = { x: (W - CARD_W) / 2, y, h: asks(x) ? H_POINT_ASK : H_POINT }
    y += at.h + STEP
    return at
  })
  const partAt = grid(parts.length, y, H_PART)
  y += gridHeight(parts.length, H_PART)
  const footY = y + (parts.length > 0 ? 18 : 0)
  const H = footY + (unchanged.length > 0 || j.parts.length === 0 ? 20 : 0)
  const indexOf = (name: string): number => Math.max(0, path.findIndex((x) => x.name === name))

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
  const mid = CARD_W / 2
  return (
    <Canvas width={W} height={H} tall className="min-h-0 flex-1">
      <div className="relative" style={{ width: W, height: H }}>
        <svg width={W} height={H} className="absolute inset-0 overflow-visible">
          {path.length > 0 &&
            tickets.map((ticket, i) =>
              edge(down(ticketAt[i].x + mid, ticketAt[i].y + H_TICKET, pointAt[0].x + mid, pointAt[0].y), gathered ? 'done' : 'idle', ticket.id),
            )}
          {path.slice(1).map((x, k) =>
            edge(down(pointAt[k].x + mid, pointAt[k].y + pointAt[k].h, pointAt[k + 1].x + mid, pointAt[k + 1].y), done ? 'done' : edgeOf(shownOf(x)), `p-${x.name}`),
          )}
          {path.length > 0 &&
            parts.map((x, i) => {
              const from = pointAt[indexOf(x.from)]
              return edge(down(from.x + mid, from.y + from.h, partAt[i].x + mid, partAt[i].y), edgeOf(x.state), x.name)
            })}
        </svg>

        {tickets.map((ticket, i) => (
          <Node key={ticket.id} x={ticketAt[i].x} y={ticketAt[i].y} h={H_TICKET} onClick={() => onTicket(ticket)}>
            {/* One line, whatever its PRs: the node's height is fixed, a wrapped line pushed its title out
                (Theo, 2026-10-21: « petit bug dans l'affichage de la card »). The PRs give way, whole on hover. */}
            <span className="flex min-w-0 items-center gap-2 whitespace-nowrap">
              <StateIcon state={gathered ? 'done' : 'pending'} />
              <span className="shrink-0 font-mono text-note text-muted-foreground">{shortId(projectName, ticket.number)}</span>
              <TicketTypeLabel type={ticket.type} className="shrink-0" />
              <span className="flex-1" />
              {ticket.prs.length > 0 && (
                <span className="min-w-0 truncate text-note text-muted-foreground">
                  <PrNumbers prs={ticket.prs} />
                </span>
              )}
            </span>
            <span className="line-clamp-3 text-ui leading-[18px]">
              {p.shipping.find((x) => ticketNumberOf(x.ticket) === ticket.number)?.change || ticket.title.trim() || t('tickets.untitled')}
            </span>
          </Node>
        ))}

        {path.map((x, k) => {
          const Icon = POINT_ICON[x.kind] ?? Route
          const shown = shownOf(x)
          const waitingOnYou = shown === 'waiting'
          return (
            <Node
              key={x.name}
              x={pointAt[k].x}
              y={pointAt[k].y}
              h={pointAt[k].h}
              tone={waitingOnYou ? 'attention' : shown === 'error' ? 'danger' : undefined}
              dim={shown === 'pending'}
              live={shown === 'active'}
            >
              <span className="flex items-center gap-2 font-mono text-ui">
                <Icon className={cn('size-3.5 shrink-0', shown === 'done' ? 'text-etat-succes' : waitingOnYou ? 'text-etat-attention' : 'text-muted-foreground')} />
                <span className="truncate">{x.name}</span>
              </span>
              <span className={cn('truncate text-note', waitingOnYou ? 'font-medium text-etat-attention-texte' : shown === 'active' ? 'text-etat-actif-texte' : 'text-muted-foreground')}>
                {pointLine({ ...x, state: shown })}
              </span>
              {asks(x) && (
                <Button size="sm" className="mt-1 h-6 gap-1 self-start px-2 text-note" onClick={() => window.open(x.url, '_blank')}>
                  {t('releaseView.openPr')} <ExternalLink className="size-3" />
                </Button>
              )}
            </Node>
          )
        })}

        {parts.map((x, i) => {
          const Icon = partIcon(x.name)
          return (
            <Node
              key={x.name}
              x={partAt[i].x}
              y={partAt[i].y}
              h={H_PART}
              live={x.state === 'active'}
              tone={x.state === 'error' ? 'danger' : undefined}
              onClick={onPart && (() => onPart(x.name))}
            >
              <span className="flex items-center gap-2">
                <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-ui font-medium">{x.name}</span>
                <StateIcon state={x.state === 'unchanged' ? 'pending' : x.state} className={cn(x.state === 'done' && 'anim-pop')} />
              </span>
              <span className={cn('truncate text-note', x.state === 'active' ? 'text-etat-actif-texte' : 'text-muted-foreground')}>{x.line || ' '}</span>
            </Node>
          )
        })}

        {(unchanged.length > 0 || j.parts.length === 0) && (
          <span className="absolute inset-x-0 text-center text-note text-muted-foreground" style={{ top: footY }}>
            {j.parts.length === 0 ? t('releaseView.noParts') : t('releaseView.unchangedParts', { names: unchanged.map((x) => x.name).join(', ') })}
          </span>
        )}
      </div>
    </Canvas>
  )
}

/** A card on the board: its place and its height are the drawing's, so the curves meet its edges. */
function Node({
  x,
  y,
  h,
  children,
  tone,
  dim = false,
  live = false,
  onClick,
}: {
  x: number
  y: number
  h: number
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
        'absolute flex flex-col justify-center gap-1 overflow-hidden border bg-surface-panneau px-3 py-2 text-left shadow-sm',
        onClick && 'cursor-pointer hover:border-foreground/40',
        tone === 'attention' && 'border-etat-attention/70 bg-etat-attention-fond ring-2 ring-etat-attention/25',
        tone === 'danger' && 'border-etat-danger/60',
        dim && 'border-dashed bg-surface-panneau/60 opacity-60 shadow-none',
        live && 'border-etat-actif/60',
      )}
      style={{ left: x, top: y, width: CARD_W, height: h }}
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
      <PanelHead title={t('releaseView.recapHead')} />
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
      <StateIcon state={state ?? (prsState(ticket.prs) === 'MERGED' ? 'done' : 'inProgress')} muted />
      {project && <ProjectIcon project={project.path} name={project.name} size={14} />}
      <span className="w-14 shrink-0 font-mono text-note text-muted-foreground">{shortId(project?.name ?? '', ticket.number)}</span>
      <span className="flex w-[72px] shrink-0">
        <TicketTypeLabel type={ticket.type} />
      </span>
      <span className="min-w-0 flex-1 truncate text-ui">{ticket.title.trim() || t('tickets.untitled')}</span>
      {aside && <span className="max-w-[45%] shrink-0 truncate text-note text-muted-foreground">{aside}</span>}
      {ticket.prs.length > 0 && (
        <span className="shrink-0 text-right text-note text-muted-foreground">
          <PrNumbers prs={ticket.prs} />
        </span>
      )}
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
      <PanelHead title={t('releaseView.tickets', { count: tickets.length })} />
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
