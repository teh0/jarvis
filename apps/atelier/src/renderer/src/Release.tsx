import { useEffect, useState } from 'react'
import { Box, Check, Copy, Database, ExternalLink, GitBranch, GitMerge, LayoutDashboard, RotateCcw, Server, Smartphone, Square, X, Zap } from 'lucide-react'
import { cn } from 'cn'
import type { Ask, TicketRow } from '../../shared/entities'
import type { Project } from '../../shared/types'
import {
  RELEASE_TERMINAL_KEY,
  RELEASE_FOLDER_ID,
  RELEASE_STAGES,
  type ReleasePart,
  type ReleaseProgress,
  type ReleaseRow,
  type ReleaseStage,
} from '../../shared/release'
import { formatDuration, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { StateLabel, StateIcon, type StateName } from '@/components/design/state'
import { TicketTypeLabel } from '@/components/design/type'
import { RelativeTime } from '@/components/design/misc'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Button } from '@/components/ui/button'
import { RowGroup, EmptyRow, SettingsSection } from '@/components/design/settings'
import { ChevronRight } from 'lucide-react'
import ChatThread from './ChatThread'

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
export default function Release({
  id,
  projects,
  tickets,
  onClose,
}: {
  id: number
  projects: Project[]
  tickets: TicketRow[]
  onClose: () => void
}): React.JSX.Element {
  const [l, setL] = useState<ReleaseView | null>(null)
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

  if (!l) return <div className="absolute inset-0 z-30 bg-surface-travail" />

  const project = projects.find((p) => p.path === l.project)
  const projectName = project?.name ?? l.project.split('/').pop() ?? ''
  const shipping = tickets.filter((ticket) => l.tickets.includes(ticket.id))
  const pendingAsk = asks[0] ?? null
  const status: { state: StateName; label: string } =
    l.state === 'done'
      ? { state: 'done', label: t('releaseView.done') }
      : l.state === 'failed'
        ? { state: 'error', label: t('releaseView.failed') }
        : pendingAsk
          ? { state: 'waitingOnYou', label: t('tickets.waitingOnYou') }
          : { state: 'active', label: t('releaseView.running') }

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-surface-travail">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={onClose} aria-label={t('common.close')}>
          <X className="size-4" />
        </Button>
        <ProjectIcon project={l.project} name={projectName} size={16} />
        <span className="truncate text-page font-medium">{l.name}</span>
        <StateLabel state={status.state} label={status.label} className="ml-2" />
        <span className="flex-1" />
        {l.state === 'running' && (
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => void window.atelier.stopRelease(id)}>
            <Square className="size-3" />
            {t('releaseView.stop')}
          </Button>
        )}
      </div>
      <StageBand l={l} waiting={pendingAsk !== null} />

      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1 overflow-auto">
          <div className="mx-auto flex max-w-[1000px] flex-col gap-10 px-8 pt-8 pb-12">
            {l.state === 'done' && <Sheet l={l} count={shipping.length} />}
            {l.state === 'failed' && l.reason && (
              <section className="flex flex-col gap-1.5 rounded-xl border border-etat-danger/40 bg-etat-danger/[0.06] p-5">
                <StateLabel state="error" label={t('releaseView.failedTitle')} large />
                <p className="whitespace-pre-wrap text-ui text-muted-foreground">{l.reason}</p>
              </section>
            )}
            <div className="overflow-x-auto pt-7">
              <Journey l={l} tickets={shipping} projectName={projectName} waiting={pendingAsk !== null} />
            </div>
            <WhatShips p={l.progress} tickets={shipping} projectName={projectName} />
          </div>
        </div>

        {/* On the right, the session: Jarvis in the chat, its questions in the thread. */}
        <div className="flex w-[440px] shrink-0 flex-col border-l bg-surface-panneau">
          <div className="flex h-9 shrink-0 items-center gap-2 px-3 shadow-[inset_0_-1px_0_var(--border)]">
            <StateIcon state={l.alive ? (pendingAsk ? 'waitingOnYou' : 'active') : 'stopped'} muted />
            <span className="text-ui font-medium">{t('releaseView.session')}</span>
            {!l.alive && <span className="text-note text-muted-foreground">{t('releaseView.closed')}</span>}
          </div>
          <div className="min-h-0 flex-1">
            <ChatThread
              key={l.alive ? 'live' : 'closed'}
              chatKey={RELEASE_TERMINAL_KEY(id)}
              project={l.project}
              cwd={l.worktree}
              folder={draftFolder}
              ask={pendingAsk}
              closed={l.session}
              onOpenInside={(u) => window.open(u, '_blank')}
              footer={
                l.alive ? undefined : (
                  <div className="flex flex-col items-start gap-2 border-t p-3">
                    <p className="text-ui text-muted-foreground">{t('releaseView.sessionClosed')}</p>
                    {l.session && (
                      <Button variant="outline" size="sm" className="h-7 gap-1.5 text-ui" disabled={resuming} onClick={resume}>
                        <RotateCcw className="size-3.5" />
                        {t('releaseView.resume')}
                      </Button>
                    )}
                    {resumeError && <p className="text-note text-etat-danger-texte">{resumeError}</p>}
                  </div>
                )
              }
            />
          </div>
        </div>
      </div>
    </div>
  )
}

// ── The stages ─────────────────────────────────────────────────────────────

/** Each stage's state: those before the current one are done; the current one works, waits on you, or failed. */
function stageStates(l: ReleaseView, waiting: boolean): StateName[] {
  const current = RELEASE_STAGES.indexOf(l.progress.stage as ReleaseStage)
  return RELEASE_STAGES.map((_, i) => {
    if (l.state === 'done') return 'done'
    // A session that hasn't said anything yet is reading.
    const at = Math.max(current, 0)
    if (i < at) return 'done'
    if (i > at) return 'pending'
    if (l.state === 'failed') return 'error'
    return waiting ? 'waitingOnYou' : 'active'
  })
}

function StageBand({ l, waiting }: { l: ReleaseView; waiting: boolean }): React.JSX.Element {
  const states = stageStates(l, waiting)
  return (
    <div className="flex shrink-0 items-start border-b px-6 pt-3 pb-2.5">
      {RELEASE_STAGES.map((stage, i) => {
        const state = states[i]
        const note = l.progress.notes[stage] || clock(l.progress.at[stage])
        const last = i === RELEASE_STAGES.length - 1
        return (
          <div key={stage} className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-center gap-2">
              <StateIcon state={state} className={cn(last && state === 'done' && 'anim-pop')} />
              {!last && (
                <span className="relative h-px flex-1 overflow-hidden bg-border">
                  {state === 'done' && <span className="absolute inset-0 bg-etat-succes/70" />}
                  {state === 'active' && <span className="phase-en-cours absolute inset-y-0 left-0 w-1/3 bg-etat-actif" />}
                </span>
              )}
            </div>
            <span
              className={cn(
                'text-ui font-medium',
                state === 'pending' ? 'text-muted-foreground' : 'text-foreground',
                state === 'waitingOnYou' && 'text-etat-attention-texte',
                state === 'error' && 'text-etat-danger-texte',
              )}
            >
              {t(`releaseView.stages.${stage}`)}
            </span>
            <span className="truncate pr-3 text-note text-muted-foreground">{note || ' '}</span>
          </div>
        )
      })}
    </div>
  )
}

// ── The journey: tickets → release branch → main → the project's parts ─────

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

const W = 940
const COL = { ticket: 0, release: 250, main: 500, parts: 730 }
const CARD = { ticket: 196, release: 196, main: 170, parts: 210 }
const PART_ROW = 70
const TICKET_ROW = 104

const curve = (x1: number, y1: number, x2: number, y2: number): string => {
  const dx = (x2 - x1) * 0.5
  return `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
}

type Edge = 'done' | 'active' | 'wait' | 'idle' | 'error'
const edgeOf = (part: ReleasePart): Edge =>
  part.state === 'done' ? 'done' : part.state === 'active' ? 'active' : part.state === 'error' ? 'error' : 'idle'

/**
 * The code's way to production, drawn from what the session declared: each ticket into the release
 * branch; from it, the parts shipped before the merge; then the release PR into main, and from main
 * the parts shipped after. What works moves, what's done is green, what the release doesn't touch
 * stays dotted.
 */
function Journey({
  l,
  tickets,
  projectName,
  waiting,
}: {
  l: ReleaseView
  tickets: TicketRow[]
  projectName: string
  waiting: boolean
}): React.JSX.Element {
  const p = l.progress
  const parts = p.parts
  const H = Math.max(parts.length * PART_ROW, tickets.length * TICKET_ROW, 220)
  const partY = (i: number): number => H / 2 + (i - (parts.length - 1) / 2) * PART_ROW
  const ticketY = (i: number): number => H / 2 + (i - (tickets.length - 1) / 2) * TICKET_ROW
  const after = parts.map((x, i) => ({ x, y: partY(i) })).filter((x) => x.x.when === 'after')
  const releaseY = H / 2 - (after.length > 0 ? 36 : 0)
  const mainY = after.length > 0 ? Math.max(releaseY + 80, after.reduce((n, x) => n + x.y, 0) / after.length) : H / 2 + 80
  const merged = p.pr?.merged === true || l.state === 'done'
  const yourMerge = !merged && p.pr !== null && p.stage === 'merge'
  const reached = (stage: ReleaseStage): boolean => l.state === 'done' || RELEASE_STAGES.indexOf(p.stage as ReleaseStage) >= RELEASE_STAGES.indexOf(stage)
  const rx = COL.release + CARD.release
  const mx = COL.main + CARD.main
  const edge = (d: string, kind: Edge, key: string): React.JSX.Element => (
    <path
      key={key}
      d={d}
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
  const before = parts.some((x) => x.when === 'before')
  return (
    <div className="relative mx-auto" style={{ width: W, height: H }}>
      <svg width={W} height={H} className="absolute inset-0 overflow-visible">
        {tickets.map((ticket, i) => edge(curve(COL.ticket + CARD.ticket, ticketY(i), COL.release, releaseY), reached('gather') ? 'done' : 'idle', ticket.id))}
        {edge(curve(rx, releaseY + 8, COL.main, mainY), merged ? 'done' : yourMerge || (waiting && p.stage === 'merge') ? 'wait' : 'idle', 'r-m')}
        {parts.map((x, i) =>
          x.when === 'before'
            ? edge(curve(rx, releaseY - 8, COL.parts, partY(i)), edgeOf(x), x.name)
            : edge(curve(mx, mainY, COL.parts, partY(i)), edgeOf(x), x.name),
        )}
      </svg>
      {(
        [
          ['tickets', COL.ticket],
          ['branch', COL.release],
          ['main', COL.main],
          ['production', COL.parts],
        ] as const
      ).map(([column, x]) => (
        <span key={column} className="absolute -top-7 text-micro font-medium tracking-wide text-muted-foreground uppercase" style={{ left: x }}>
          {t(`releaseView.columns.${column}`)}
        </span>
      ))}
      {before && (
        <span className="absolute rounded bg-background px-1 text-micro text-muted-foreground" style={{ left: rx + 30, top: Math.min(releaseY, partY(0)) - 4 }}>
          {t('releaseView.beforeMerge')}
        </span>
      )}

      {tickets.map((ticket, i) => (
        <Node key={ticket.id} x={COL.ticket} y={ticketY(i)} w={CARD.ticket}>
          <span className="flex items-center gap-2">
            <StateIcon state={reached('gather') ? 'done' : 'pending'} />
            <span className="font-mono text-note text-muted-foreground">{shortId(projectName, ticket.number)}</span>
            <TicketTypeLabel type={ticket.type} />
          </span>
          <span className="line-clamp-2 text-ui leading-[18px]">{ticket.title.trim() || t('tickets.untitled')}</span>
          {ticket.pr && <span className="font-mono text-note text-muted-foreground">#{ticket.pr}</span>}
        </Node>
      ))}

      <Node x={COL.release} y={releaseY} w={CARD.release} dim={!p.branch}>
        <span className="flex items-center gap-2 font-mono text-ui">
          <GitBranch className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{p.branch || 'release/…'}</span>
        </span>
        <span className="truncate text-note text-muted-foreground">{p.branch ? p.notes.check || p.notes.gather || '' : t('releaseView.branchPending')}</span>
      </Node>

      <Node x={COL.main} y={mainY} w={CARD.main} tone={yourMerge ? 'attention' : undefined} dim={!p.pr}>
        <span className="flex items-center gap-2 font-mono text-ui">
          <GitMerge className={cn('size-3.5', merged ? 'text-etat-succes' : yourMerge ? 'text-etat-attention' : 'text-muted-foreground')} />
          {p.pr ? `PR #${p.pr.number}` : 'PR'}
        </span>
        {!p.pr ? (
          <span className="text-note text-muted-foreground">{t('releaseView.prPending')}</span>
        ) : merged ? (
          <span className="text-note text-muted-foreground">{t('releaseView.prMerged')}</span>
        ) : yourMerge ? (
          <>
            <span className="text-note font-medium text-etat-attention-texte">{t('releaseView.yourMerge')}</span>
            {p.pr.url && (
              <Button size="sm" className="mt-1 h-6 gap-1 self-start px-2 text-note" onClick={() => window.open(p.pr?.url, '_blank')}>
                {t('releaseView.openPr')} <ExternalLink className="size-3" />
              </Button>
            )}
          </>
        ) : null}
      </Node>

      {parts.length === 0 && (
        <span className="absolute text-note text-muted-foreground" style={{ left: COL.parts, top: H / 2 - 8, width: CARD.parts }}>
          {t('releaseView.noParts')}
        </span>
      )}
      {parts.map((x, i) => {
        const Icon = partIcon(x.name)
        return (
          <Node key={x.name} x={COL.parts} y={partY(i)} w={CARD.parts} dim={x.state === 'unchanged'} live={x.state === 'active'} tone={x.state === 'error' ? 'danger' : undefined}>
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
}: {
  x: number
  y: number
  w: number
  children: React.ReactNode
  tone?: 'attention' | 'danger'
  dim?: boolean
  live?: boolean
}): React.JSX.Element {
  return (
    <div
      className={cn(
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
    </div>
  )
}

// ── What ships, for people ─────────────────────────────────────────────────

function WhatShips({ p, tickets, projectName }: { p: ReleaseProgress; tickets: TicketRow[]; projectName: string }): React.JSX.Element {
  const side = p.irreversible.length > 0 || p.compatibility
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-ui font-semibold">{t('releaseView.whatShips')}</h3>
      <div className={cn('grid gap-3', side ? 'grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]' : 'grid-cols-1')}>
        <div className="flex flex-col gap-2">
          {tickets.map((ticket) => {
            const ident = shortId(projectName, ticket.number)
            const change = p.shipping.find((x) => x.ticket === ident)?.change
            return (
              <div key={ticket.id} className="flex flex-col gap-2 rounded-lg border p-4">
                <span className="flex items-center gap-2 text-note text-muted-foreground">
                  <span className="font-mono">{ident}</span>
                  <TicketTypeLabel type={ticket.type} />
                  <span className="flex-1" />
                  {ticket.pr_url && (
                    <a href={ticket.pr_url} target="_blank" rel="noreferrer" className="font-mono hover:text-foreground">
                      #{ticket.pr}
                    </a>
                  )}
                </span>
                <p className="text-[15px] leading-[22px] font-medium">{change || ticket.title.trim() || t('tickets.untitled')}</p>
                {change && <p className="text-ui text-muted-foreground">{ticket.title}</p>}
              </div>
            )
          })}
        </div>
        {side && (
          <div className="flex flex-col gap-2">
            {p.irreversible.length > 0 && (
              <div className="flex flex-col gap-1 rounded-lg border border-etat-attention/40 bg-etat-attention-fond/60 p-3">
                <span className="text-note font-semibold text-etat-attention-texte">{t('releaseView.irreversible')}</span>
                {p.irreversible.map((x) => (
                  <span key={x} className="text-ui">
                    {x}
                  </span>
                ))}
              </div>
            )}
            {p.compatibility && (
              <div className="flex items-start gap-2 rounded-lg border p-3">
                <StateIcon state="done" muted className="mt-0.5" />
                <span className="text-ui text-muted-foreground">{p.compatibility}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

// ── The release sheet, at the end ──────────────────────────────────────────

function Sheet({ l, count }: { l: ReleaseView; count: number }): React.JSX.Element {
  const p = l.progress
  const [copied, setCopied] = useState(false)
  const ended = l.ended_at ?? ''
  const live = p.at.done ?? ended
  return (
    <section className="flex gap-6 rounded-xl border border-etat-succes/40 bg-etat-succes/[0.06] p-5">
      <span className="anim-pop flex size-11 shrink-0 items-center justify-center rounded-full bg-etat-succes text-background">
        <Check className="size-6" strokeWidth={3} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <h2 className="text-[17px] leading-6 font-semibold">{t('releaseView.shipped')}</h2>
          <p className="text-ui text-muted-foreground">
            {t('releaseView.shippedLine', {
              time: clock(live),
              tickets: t('releaseView.tickets', { count }),
              duration: ended ? formatDuration(Date.parse(ended) - Date.parse(l.created_at)) : '',
            })}
          </p>
        </div>
        {p.releaseNotes && (
          <div className="flex flex-col gap-1.5 rounded-lg border bg-background p-3">
            <span className="flex items-center text-note font-medium text-muted-foreground">
              {t('releaseView.releaseNotes')}
              <span className="flex-1" />
              <Button
                variant="ghost"
                size="sm"
                className="h-6 gap-1 px-2 text-note"
                onClick={() => {
                  void navigator.clipboard.writeText(p.releaseNotes)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
              >
                {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                {copied ? t('releaseView.copied') : t('releaseView.copy')}
              </Button>
            </span>
            <p className="whitespace-pre-wrap text-ui">{p.releaseNotes}</p>
          </div>
        )}
        <p className="text-ui">
          <span className="font-medium">{t('releaseView.leftByHand')}</span>{' '}
          <span className="whitespace-pre-wrap text-muted-foreground">{p.leftByHand || l.reason}</span>
        </p>
      </div>
    </section>
  )
}

/**
 * The Livraisons page, in the rail: every release, the latest first — the running ones and the
 * finished ones, to come back to one (a build that failed after it ended). A row opens the
 * release's view, where its session resumes. Releases start from the Tickets page, « À livrer ».
 */
export function Releases({ projects }: { projects: Project[] }): React.JSX.Element {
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
      {open !== null && <Release id={open} projects={projects} tickets={tickets} onClose={() => setOpen(null)} />}
    </SettingsSection>
  )
}
