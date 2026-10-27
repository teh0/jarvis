import { useContext, useEffect, useRef, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { TicketSheet, type PeekTab } from '../../MissionDashboard'
import { claimTickets } from '../../ticketClaims'
import { useNow } from '../../useSessionThread'
import { ShellPanel } from '@/components/shell/panelSlot'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Task } from '@/components/design/icons'
import { BoardBody, boardOrder, boardTabs, HeadButton, LiveStrip, MissionHead, SegmentedTabs, TicketLanes, type BoardView, type MissionSalonProps } from './parts'

/** Where the board stands: one of its views, or a ticket's sheet. */
type Place = { kind: 'view'; view: BoardView } | { kind: 'ticket'; id: string; tab: PeekTab }

/**
 * Version A, « la page de mission, au propre »: the page Theo likes, rebuilt in the shell's language. The 48 px head
 * says only the title, the state and the progress — the branch, the folder and the diff behind its details —; the
 * conversation at the left, the board at the right under its segmented tabs, the kanban in rounded lanes, « En direct »
 * a quiet strip at the board's foot. The shell's panel (an agent's thread, a page, the device), once open, takes the
 * board's place instead of squeezing three columns; « Tableau » brings the board back.
 */
export function MissionPageA({ mission: m, projectName, asking, diff, ctx, events, onStopAll, conversation }: MissionSalonProps): React.JSX.Element {
  const shell = useContext(ShellPanel)
  const [place, setPlace] = useState<Place>({ kind: 'view', view: 'tickets' })
  useEffect(() => setPlace({ kind: 'view', view: 'tickets' }), [m.id])
  const now = useNow(m.runs.some((r) => !r.ended_at))
  const go = (p: Place): void => {
    setPlace(p)
    shell.close()
  }
  // An agent asked for from the conversation: the journal, on it.
  const [agentFocus, setAgentFocus] = useState<{ id: string; n: number } | null>(null)
  const here = { ...ctx, showAgent: (id: string) => (go({ kind: 'view', view: 'feed' }), setAgentFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }))) }

  // A ticket of this mission named anywhere opens here, on the board (ticketClaims.ts).
  const mine = useRef<Set<string>>(new Set())
  mine.current = new Set(m.tickets.map((x) => x.id))
  const goRef = useRef(go)
  goRef.current = go
  useEffect(
    () =>
      claimTickets((id) => {
        if (!mine.current.has(id)) return false
        goRef.current({ kind: 'ticket', id, tab: 'ticket' })
        return true
      }),
    [],
  )

  const ticket = place.kind === 'ticket' ? m.tickets.find((x) => x.id === place.id) : undefined
  const order = boardOrder(m)
  const neighbour = (d: number): (() => void) | undefined => {
    if (place.kind !== 'ticket') return undefined
    const to = order[order.findIndex((x) => x.id === place.id) + d]
    return to ? () => setPlace({ kind: 'ticket', id: to.id, tab: place.tab }) : undefined
  }
  const board = (
    <section aria-label={t('missionSalon.board')} className="flex h-full min-h-0 flex-col bg-shell-main">
      <div className="flex h-12 shrink-0 items-center border-b border-shell-hairline px-3">
        <SegmentedTabs tabs={boardTabs(m)} current={place.kind === 'view' ? place.view : 'tickets'} onPick={(v) => setPlace({ kind: 'view', view: v })} label={t('missionSalon.board')} />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        {place.kind === 'view' && place.view === 'tickets' && <TicketLanes mission={m} ctx={here} now={now} onOpen={(id, tab) => setPlace({ kind: 'ticket', id, tab: tab ?? 'ticket' })} />}
        {place.kind === 'view' && place.view !== 'tickets' && <BoardBody view={place.view} mission={m} asking={asking} ctx={here} events={events} agentFocus={agentFocus} />}
        {place.kind === 'ticket' &&
          (ticket ? (
            <TicketSheet mission={m} ticket={ticket} ctx={here} now={now} tab={place.tab} onTab={(tab) => setPlace({ ...place, tab })} onBack={() => setPlace({ kind: 'view', view: 'tickets' })} prev={neighbour(-1)} next={neighbour(1)} events={events} />
          ) : (
            <p className="px-4 py-3 text-body text-muted-foreground">{t('mission.ticketGone')}</p>
          ))}
      </div>
      {!(place.kind === 'view' && place.view === 'feed') && <LiveStrip mission={m} events={events} onOpen={() => setPlace({ kind: 'view', view: 'feed' })} />}
    </section>
  )

  return (
    <div className="flex h-full min-h-0 flex-col bg-shell-main">
      <MissionHead
        mission={m}
        projectName={projectName}
        asking={asking}
        diff={diff}
        onStopAll={onStopAll}
        onReleases={() => go({ kind: 'view', view: 'releases' })}
        right={shell.open && <HeadButton icon={Task} label={t('missionSalon.board')} hint={t('missionSalon.backToBoard')} onClick={shell.close} />}
      />
      <div className="min-h-0 flex-1">
        {shell.open ? (
          conversation()
        ) : (
          <ResizablePanelGroup orientation="horizontal" className="h-full">
            <ResizablePanel id="conversation" defaultSize="38" minSize="360px" className="min-h-0 overflow-hidden">
              {conversation()}
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel id="board" defaultSize="62" minSize="320px" className="min-h-0 overflow-hidden border-l border-shell-hairline">
              {board}
            </ResizablePanel>
          </ResizablePanelGroup>
        )}
      </div>
    </div>
  )
}
