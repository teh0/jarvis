import { useEffect, useState } from 'react'
import { GitPullRequest } from '@/components/ui/icons'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { StateLabel, prStateOf } from '@/components/ui/state'
import { Ident } from '@/components/ui/misc'
import type { MissionView, TicketRow } from '../../../../shared/entities'
import type { Ctx } from '@/components/mission/types'
import { TicketCard } from '@/components/mission/ticketList'
import { shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Pressable } from '@/components/ui/pressable'

/**
 * A look without going there (Theo, 2026-10-21: a preview of the board without opening it, to avoid
 * going back and forth): a ticket, a PR, on hover. Each card reads its facts as
 * it opens, and again while it stays open.
 */

type Peek = {
  tickets: TicketRow[]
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
        window.atelier.projects(),
      ]).then(([tickets, projects]) => {
        if (live) setP({ tickets, names: Object.fromEntries(projects.map((x) => [x.path, x.name])) })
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

const CARD = 'w-80 p-3'

/**
 * A ticket and its mission, read as the hover opens and again while it stays open: the mission it belongs to (its
 * brain's session), else the ticket alone, outside any mission.
 */
function useTicketPeek(id: string, on: boolean): { ticket: TicketRow; mission: MissionView } | null {
  const [found, setFound] = useState<{ ticket: TicketRow; mission: MissionView } | null>(null)
  useEffect(() => {
    if (!on) return
    let live = true
    const read = async (): Promise<void> => {
      const owner = await window.atelier.mission.ofTicket(id)
      const mission = owner ? await window.atelier.mission.ofSession(owner.session) : null
      const ticket = mission?.tickets.find((x) => x.id === id) ?? (await window.atelier.localTickets()).find((x) => x.id === id)
      if (!live) return
      setFound(ticket ? { ticket, mission: mission ?? LONE } : null)
    }
    void read().catch(() => undefined)
    const timer = setInterval(() => void read().catch(() => undefined), 3000)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [on, id])
  return found
}

/** A ticket outside any mission: no number in one, no agent sent for it. */
const LONE = { tickets: [], runs: [] } as unknown as MissionView

/**
 * A ticket named in a conversation, on hover: the same card as in its mission's list of tickets (ticketList.tsx) — one
 * way to show a ticket everywhere; a click on it opens it.
 */
export function TicketHover({ id, children }: { id: string; children: React.ReactNode }): React.JSX.Element {
  const [on, setOn] = useState(false)
  const found = useTicketPeek(id, on)
  const ctx: Ctx = { chatKey: '', project: found?.mission.project ?? '', projectName: '', cwd: found?.mission.folder ?? '', openInside: () => undefined }
  return (
    <HoverCard openDelay={250} closeDelay={100} onOpenChange={setOn}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent side="top" align="start" className={found ? 'w-80 p-1.5' : CARD}>
        {found ? <TicketCard ticket={found.ticket} mission={found.mission} ctx={ctx} onOpen={() => open(id)} /> : <span className="text-xs text-muted">{t('peek.reading')}</span>}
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
            <div className="flex items-center gap-2 text-xs">
              <GitPullRequest className="size-3 text-faint" aria-hidden />
              <span className="font-mono">{`${pr.repo.split('/').pop()}#${pr.number}`}</span>
              <StateLabel state={state.state} label={state.word} muted />
              {pr.state === 'OPEN' && pr.ci === 'red' && <StateLabel state="error" label={t('tickets.ciRed')} />}
              {pr.state === 'OPEN' && pr.ci === 'running' && <StateLabel state="active" label={t('tickets.ciRunning')} muted />}
            </div>
            <Pressable onClick={() => open(x.id)} className="flex min-w-0 items-baseline gap-2 text-left hover:underline">
              <Ident>{identOf(p, x)}</Ident>
              <span className="truncate text-sm">{x.title}</span>
            </Pressable>
            <a href={url} className="text-xs text-muted underline underline-offset-2 hover:text-default">
              {t('peek.openOnGithub')}
            </a>
          </div>
        ) : (
          <a href={url} className="text-xs underline underline-offset-2">{t('peek.openOnGithub')}</a>
        )}
      </HoverCardContent>
    </HoverCard>
  )
}
