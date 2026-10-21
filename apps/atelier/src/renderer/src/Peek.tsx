import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { GitPullRequest } from '@/components/design/icons'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { StateLabel, prStateOf } from '@/components/design/state'
import { StageProgress } from '@/components/design/progress'
import { TicketTypeLabel } from '@/components/design/type'
import { Ident } from '@/components/design/misc'
import { PrNumbers } from '@/components/design/prNumbers'
import type { TicketRow } from '../../shared/entities'
import type { ReleaseRow } from '../../shared/release'
import { BOARD_COLUMNS, type BoardState, type BoardStatus } from '../../shared/board'
import { prsCi, prsState } from '../../shared/pr'
import { shortId } from '../../shared/format'
import { t } from '../../shared/i18n'

/**
 * A look without going there (Theo, 2026-10-21: « une preview du board sans avoir à l'ouvrir, pour éviter les
 * allers-retours »): a ticket, a PR, the board, the release under way, on hover. Each card reads its facts as
 * it opens, and again while it stays open.
 */

type Peek = {
  tickets: TicketRow[]
  board: Record<string, BoardStatus>
  releases: { running: (ReleaseRow & { name: string; tickets: string[]; waitingOnYou: boolean })[]; shipped: string[] }
  names: Record<string, string>
}

function usePeek(on: boolean): Peek | null {
  const [p, setP] = useState<Peek | null>(null)
  useEffect(() => {
    if (!on) return
    let live = true
    const read = (): void =>
      void Promise.all([
        window.atelier.localTickets(),
        window.atelier.board(),
        window.atelier.releaseStatus?.() ?? Promise.resolve({ running: [], shipped: [] }),
        window.atelier.projects(),
      ]).then(([tickets, board, releases, projects]) => {
        if (live) setP({ tickets, board, releases, names: Object.fromEntries(projects.map((x) => [x.path, x.name])) })
      })
    read()
    const timer = setInterval(read, 3000)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [on])
  return p
}

const identOf = (p: Peek, x: TicketRow): string => shortId(p.names[x.project] ?? '', x.number)
const open = (id: string): void => void window.dispatchEvent(new CustomEvent('jarvis:open-ticket', { detail: id }))
const delivered = (x: TicketRow): boolean => x.prs.some((r) => r.own) && prsState(x.prs) !== 'CLOSED'

/** Where its PRs stand, as the board's card says it: their numbers, a word, the checks when they say something. */
function PrLine({ x }: { x: TicketRow }): React.JSX.Element {
  const merged = prsState(x.prs) === 'MERGED'
  const ci = merged ? '' : prsCi(x.prs)
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-note text-muted-foreground">
      <GitPullRequest className="size-3 shrink-0 self-center text-trait" aria-hidden />
      <PrNumbers prs={x.prs} />
      <span>{merged ? t('tickets.prMergedWaiting') : t('tickets.prOpenToMerge')}</span>
      {ci === 'red' && <StateLabel state="error" label={t('tickets.ciRed')} />}
      {ci === 'running' && <StateLabel state="active" label={t('tickets.ciRunning')} muted />}
    </span>
  )
}

/** One ticket: its id and type, its title, where it stands. */
function TicketCard({ p, x }: { p: Peek; x: TicketRow }): React.JSX.Element {
  const s = p.board[x.id]
  const releasing = p.releases.running.some((l) => l.tickets.includes(x.id))
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Ident>{identOf(p, x)}</Ident>
        <TicketTypeLabel type={x.type} />
      </div>
      <p className="line-clamp-3 text-ui font-medium">{x.title.trim() || t('tickets.untitled')}</p>
      {p.releases.shipped.includes(x.id) ? (
        <StateLabel state="done" label={t('ticketStory.v2.inProd')} muted />
      ) : releasing ? (
        <StateLabel state="active" label={t('peek.releaseRunning')} />
      ) : delivered(x) ? (
        <PrLine x={x} />
      ) : (
        <span className="flex items-center gap-2.5">
          <StateLabel state={s?.state ?? 'todo'} muted={!s || s.state === 'todo'} />
          <StageProgress p={s?.progress} showWord />
        </span>
      )}
    </div>
  )
}

const CARD = 'w-80 p-3'

/** A ticket named in a conversation, on hover. */
export function TicketHover({ id, children }: { id: string; children: React.ReactNode }): React.JSX.Element {
  const [on, setOn] = useState(false)
  const p = usePeek(on)
  const x = p?.tickets.find((y) => y.id === id)
  return (
    <HoverCard openDelay={250} closeDelay={100} onOpenChange={setOn}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent side="top" align="start" className={CARD}>
        {p && x ? <TicketCard p={p} x={x} /> : <span className="text-note text-muted-foreground">{t('peek.reading')}</span>}
      </HoverCardContent>
    </HoverCard>
  )
}

/** A PR named in a conversation, on hover: where it stands, the ticket it carries; a click opens it on GitHub. */
export function PrHover({ url, children }: { url: string; children: React.ReactNode }): React.JSX.Element {
  const [on, setOn] = useState(false)
  const p = usePeek(on)
  const x = p?.tickets.find((y) => y.prs.some((r) => r.url === url))
  const pr = x?.prs.find((r) => r.url === url)
  const state = pr ? prStateOf(pr.state) : null
  return (
    <HoverCard openDelay={250} closeDelay={100} onOpenChange={setOn}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent side="top" align="start" className={CARD}>
        {p && x && pr && state ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-note">
              <GitPullRequest className="size-3 text-trait" aria-hidden />
              <span className="font-mono">{`${pr.repo.split('/').pop()}#${pr.number}`}</span>
              <StateLabel state={state.state} label={state.word} muted />
              {pr.state === 'OPEN' && pr.ci === 'red' && <StateLabel state="error" label={t('tickets.ciRed')} />}
              {pr.state === 'OPEN' && pr.ci === 'running' && <StateLabel state="active" label={t('tickets.ciRunning')} muted />}
            </div>
            <button type="button" onClick={() => open(x.id)} className="flex min-w-0 items-baseline gap-2 text-left hover:underline">
              <Ident>{identOf(p, x)}</Ident>
              <span className="truncate text-ui">{x.title}</span>
            </button>
            <a href={url} className="text-note text-muted-foreground underline underline-offset-2 hover:text-foreground">
              {t('peek.openOnGithub')}
            </a>
          </div>
        ) : (
          <a href={url} className="text-note underline underline-offset-2">{t('peek.openOnGithub')}</a>
        )}
      </HoverCardContent>
    </HoverCard>
  )
}

type Group = BoardState | 'interrupted' | 'toShip'
/** The rail's order (boardSummary.tsx): what waits on you, what was cut off, works, waits to be checked, to ship. */
const GROUPS: Group[] = ['waitingOnYou', 'interrupted', 'inProgress', 'toReview', 'toShip']
const SHOWN = 4

/** The board of the project, at a glance: beside « Tickets » in the rail. */
function BoardCard({ p, project }: { p: Peek; project: string }): React.JSX.Element {
  const releasing = new Set(p.releases.running.flatMap((l) => l.tickets))
  const mine = p.tickets.filter((x) => x.project === project && !p.releases.shipped.includes(x.id) && !releasing.has(x.id))
  const groupOf = (x: TicketRow): Group =>
    delivered(x) ? 'toShip' : p.board[x.id]?.state === 'inProgress' && p.board[x.id]?.interrupted ? 'interrupted' : (p.board[x.id]?.state ?? 'todo')
  const groups = GROUPS.map((g) => ({ g, l: mine.filter((x) => groupOf(x) === g) })).filter((x) => x.l.length > 0)
  const todo = mine.filter((x) => groupOf(x) === 'todo').length
  return (
    <div className="flex flex-col gap-3">
      {groups.length === 0 && <span className="text-note text-muted-foreground">{t('peek.quiet')}</span>}
      {groups.map(({ g, l }) => (
        <div key={g} className="flex flex-col gap-1">
          {g === 'toShip' ? (
            <span className="flex items-center gap-1.5 text-note font-medium">
              <GitPullRequest className="size-3 text-trait" aria-hidden />
              {t('tickets.toShip')}
            </span>
          ) : g === 'interrupted' ? (
            <StateLabel state="error" label={t('tickets.interrupted')} />
          ) : (
            <StateLabel state={g} label={BOARD_COLUMNS.find((c) => c.id === g)?.title} />
          )}
          {l.slice(0, SHOWN).map((x) => (
            <button key={x.id} type="button" onClick={() => open(x.id)} className="flex min-w-0 items-baseline gap-2 rounded-sm px-1 py-0.5 text-left hover:bg-accent">
              <Ident>{identOf(p, x)}</Ident>
              <span className="truncate text-ui">{x.title.trim() || t('tickets.untitled')}</span>
            </button>
          ))}
          {l.length > SHOWN && <span className="px-1 text-note text-muted-foreground">{t('peek.more', { count: l.length - SHOWN })}</span>}
        </div>
      ))}
      {todo > 0 && <span className="text-note text-muted-foreground">{t('peek.toDo', { count: todo })}</span>}
    </div>
  )
}

/** The release under way, at a glance: beside « Livraisons » in the rail. */
function ReleaseCard({ p, project }: { p: Peek; project: string }): React.JSX.Element {
  const running = p.releases.running.filter((l) => l.project === project)
  if (running.length === 0) return <span className="text-note text-muted-foreground">{t('peek.noRelease')}</span>
  return (
    <div className="flex flex-col gap-3">
      {running.map((l) => (
        <div key={l.id} className="flex flex-col gap-1">
          <span className="flex items-center gap-2">
            <StateLabel state={l.waitingOnYou ? 'waitingOnYou' : 'active'} label={l.waitingOnYou ? undefined : t('peek.releaseRunning')} />
            <span className="truncate text-note text-muted-foreground">{l.name}</span>
          </span>
          {l.tickets.map((id) => p.tickets.find((x) => x.id === id)).filter((x): x is TicketRow => !!x).map((x) => (
            <button key={x.id} type="button" onClick={() => open(x.id)} className="flex min-w-0 items-baseline gap-2 rounded-sm px-1 py-0.5 text-left hover:bg-accent">
              <Ident>{identOf(p, x)}</Ident>
              <span className="truncate text-ui">{x.title}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}

/** A rail entry with its look on hover, beside it. */
export function RailPeek({ what, project, children }: { what: 'board' | 'release'; project: string; children: React.ReactNode }): React.JSX.Element {
  const [on, setOn] = useState(false)
  const p = usePeek(on)
  return (
    <HoverCard openDelay={350} closeDelay={150} onOpenChange={setOn}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent side="right" align="start" sideOffset={8} className={cn(CARD, 'max-h-[70vh] overflow-y-auto')}>
        {!p ? (
          <span className="text-note text-muted-foreground">{t('peek.reading')}</span>
        ) : what === 'board' ? (
          <BoardCard p={p} project={project} />
        ) : (
          <ReleaseCard p={p} project={project} />
        )}
      </HoverCardContent>
    </HoverCard>
  )
}

/** Beside « Livraisons »: a release under way, the person's turn in amber. */
export function ReleaseBadge({ project }: { project: string }): React.JSX.Element | null {
  const [running, setRunning] = useState<{ waitingOnYou: boolean } | null>(null)
  useEffect(() => {
    let live = true
    const read = (): void =>
      void (window.atelier.releaseStatus?.() ?? Promise.resolve({ running: [], shipped: [] })).then((r) => {
        const l = r.running.filter((x) => x.project === project)
        if (live) setRunning(l.length ? { waitingOnYou: l.some((x) => x.waitingOnYou) } : null)
      })
    read()
    const timer = setInterval(read, 3000)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [project])
  if (!running) return null
  return <StateLabel state={running.waitingOnYou ? 'waitingOnYou' : 'active'} showWord={false} />
}
