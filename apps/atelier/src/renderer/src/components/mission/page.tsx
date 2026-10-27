import { useContext, useEffect, useRef, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { claimTickets } from '../../ticketClaims'
import { useNow } from '../../useSessionThread'
import { ShellPanel } from '@/components/shell/panelSlot'
import { BoardBody, boardOrder, CloseButton, MissionHead, PaneTabs, TicketShelf, type PaneView, type MissionSalonProps } from './parts'
import { TicketPanel, type TicketTab } from './ticketPanel'
import { missionFeedMarks } from './markLine'

/** What the page's right panel holds, one at a time: one of the mission's views, or a ticket. */
type Pane = { kind: 'view'; view: PaneView } | { kind: 'ticket'; id: string; tab: TicketTab }

/**
 * A mission's salon (Theo, 2026-10-27: the board « très parlant pour suivre l'avancée des tickets », over the
 * conversation): its 48 px head with the views it opens at the right; under it the tickets in lanes, a shelf the whole
 * width that folds into one line; then the conversation, and beside it the right panel when something is open in it — a
 * view (journal, files, releases, note) or a ticket. One panel at a time, the shell's included (an agent's thread, a
 * page): the conversation stays where it is and only narrows.
 */
export function MissionPage({ mission: m, projectName, asking, diff, ctx, events, onStopAll, conversation }: MissionSalonProps): React.JSX.Element {
  const shell = useContext(ShellPanel)
  const [pane, setPane] = useState<Pane | null>(null)
  useEffect(() => setPane(null), [m.id])
  // The shell's panel opening (an agent's thread, a page) takes the place.
  const wasOpen = useRef(shell.open)
  useEffect(() => {
    if (shell.open && !wasOpen.current) setPane(null)
    wasOpen.current = shell.open
  }, [shell.open])
  const open = (p: Pane | null): void => {
    setPane(p)
    if (p) shell.close()
  }
  const now = useNow(m.runs.some((r) => !r.ended_at))

  // A ticket of this mission named anywhere opens here, in the panel (ticketClaims.ts).
  const mine = useRef<Set<string>>(new Set())
  mine.current = new Set(m.tickets.map((x) => x.id))
  const openRef = useRef(open)
  openRef.current = open
  useEffect(
    () =>
      claimTickets((id) => {
        if (!mine.current.has(id)) return false
        openRef.current({ kind: 'ticket', id, tab: 'work' })
        return true
      }),
    [],
  )

  const ticket = pane?.kind === 'ticket' ? m.tickets.find((x) => x.id === pane.id) : undefined
  const order = boardOrder(m)
  const neighbour = (d: number): (() => void) | undefined => {
    if (pane?.kind !== 'ticket') return undefined
    const to = order[order.findIndex((x) => x.id === pane.id) + d]
    return to ? () => setPane({ kind: 'ticket', id: to.id, tab: pane.tab }) : undefined
  }
  const marks = missionFeedMarks(m, projectName, (id) => open({ kind: 'ticket', id, tab: 'work' }))
  const view = pane?.kind === 'view' ? pane.view : null

  return (
    <div className="flex h-full min-h-0 flex-col bg-shell-main">
      <MissionHead
        mission={m}
        projectName={projectName}
        asking={asking}
        diff={diff}
        onStopAll={onStopAll}
        onReleases={() => open({ kind: 'view', view: 'releases' })}
        right={<PaneTabs current={view} onPick={(v) => open(view === v ? null : { kind: 'view', view: v })} />}
      />
      <TicketShelf mission={m} ctx={ctx} now={now} selected={pane?.kind === 'ticket' ? pane.id : ''} onOpen={(id, tab) => open({ kind: 'ticket', id, tab: tab ?? 'work' })} />
      <div className="flex min-h-0 flex-1">
        {/* Always here, in the same place: opening or closing a panel never draws it again. */}
        <div className="min-h-0 min-w-0 flex-1">{conversation(marks)}</div>
        {pane && (
          <aside aria-label={ticket?.title ?? (view ? t(`missionSalon.tabs.${view}`) : t('shell.panel.ticket'))} className="flex w-[min(560px,46%)] shrink-0 flex-col border-l border-shell-hairline bg-shell-main">
            {pane.kind === 'view' ? (
              <>
                <header className="flex h-12 shrink-0 items-center gap-2 pr-2 pl-5">
                  <h2 className="min-w-0 flex-1 truncate text-row font-semibold text-[var(--strong-foreground)]">{t(`missionSalon.tabs.${pane.view}`)}</h2>
                  <CloseButton onClick={() => open(null)} label={t('shell.panel.close')} />
                </header>
                <div className="min-h-0 flex-1 overflow-hidden">
                  <BoardBody view={pane.view} mission={m} asking={asking} ctx={ctx} events={events} now={now} />
                </div>
              </>
            ) : ticket ? (
              <TicketPanel key={ticket.id} mission={m} ticket={ticket} ctx={ctx} now={now} tab={pane.tab} onTab={(tab) => setPane({ ...pane, tab })} onClose={() => open(null)} prev={neighbour(-1)} next={neighbour(1)} />
            ) : (
              <p className="px-4 py-3 text-body text-muted-foreground">{t('mission.ticketGone')}</p>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
