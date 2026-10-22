import { useEffect, useState } from 'react'
import { GitPullRequest } from '@/components/design/icons'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { StateLabel, prStateOf } from '@/components/design/state'
import { StageProgress } from '@/components/design/progress'
import { TicketTypeLabel } from '@/components/design/type'
import { Ident } from '@/components/design/misc'
import { PrNumbers } from '@/components/design/prNumbers'
import type { TicketRow } from '../../shared/entities'
import type { BoardStatus } from '../../shared/board'
import { prsCi, prsState } from '../../shared/pr'
import { shortId } from '../../shared/format'
import { t } from '../../shared/i18n'

/**
 * A look without going there (Theo, 2026-10-21: « une preview du board sans avoir à l'ouvrir, pour éviter les
 * allers-retours »): a ticket, a PR, on hover. Each card reads its facts as
 * it opens, and again while it stays open.
 */

type Peek = {
  tickets: TicketRow[]
  board: Record<string, BoardStatus>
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
        window.atelier.projects(),
      ]).then(([tickets, board, projects]) => {
        if (live) setP({ tickets, board, names: Object.fromEntries(projects.map((x) => [x.path, x.name])) })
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
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Ident>{identOf(p, x)}</Ident>
        <TicketTypeLabel type={x.type} />
      </div>
      <p className="line-clamp-3 text-ui font-medium">{x.title.trim() || t('tickets.untitled')}</p>
      {x.status === 'shipped' ? (
        <StateLabel state="done" label={t('ticketStory.v2.inProd')} muted />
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
