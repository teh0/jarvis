import { useContext, useEffect, useRef, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { claimTickets } from '../../ticketClaims'
import { useNow } from '../../useSessionThread'
import { ShellPanel } from '@/components/shell/panelSlot'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Task } from '@/components/design/icons'
import { BoardBody, BoardHead, boardOrder, HeadButton, LiveStrip, MissionHead, TicketLanes, type BoardView, type MissionSalonProps } from './parts'
import { TicketPanel, type TicketTab } from './ticketPanel'
import { missionFeedMarks } from './markLine'

/** Where the board stands: one of its views, or a ticket's sheet. */
type Place = { kind: 'view'; view: BoardView } | { kind: 'ticket'; id: string; tab: TicketTab }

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
  const here = ctx

  // A ticket of this mission named anywhere opens here, on the board (ticketClaims.ts).
  const mine = useRef<Set<string>>(new Set())
  mine.current = new Set(m.tickets.map((x) => x.id))
  const goRef = useRef(go)
  goRef.current = go
  useEffect(
    () =>
      claimTickets((id) => {
        if (!mine.current.has(id)) return false
        goRef.current({ kind: 'ticket', id, tab: 'work' })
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
      <BoardHead mission={m} view={place.kind === 'view' ? place.view : 'tickets'} onPick={(v) => setPlace({ kind: 'view', view: v })} />
      <div className="min-h-0 flex-1 overflow-hidden">
        {place.kind === 'view' && place.view === 'tickets' && <TicketLanes mission={m} ctx={here} now={now} onOpen={(id, tab) => setPlace({ kind: 'ticket', id, tab: tab ?? 'work' })} />}
        {place.kind === 'view' && place.view !== 'tickets' && <BoardBody view={place.view} mission={m} asking={asking} ctx={here} events={events} now={now} />}
        {place.kind === 'ticket' &&
          (ticket ? (
            <div className="mx-auto h-full max-w-[880px]">
              <TicketPanel mission={m} ticket={ticket} ctx={here} now={now} tab={place.tab} onTab={(tab) => setPlace({ ...place, tab })} onBack={() => setPlace({ kind: 'view', view: 'tickets' })} backLabel={t('missionSalon.tabs.tickets')} prev={neighbour(-1)} next={neighbour(1)} />
            </div>
          ) : (
            <p className="px-4 py-3 text-body text-muted-foreground">{t('mission.ticketGone')}</p>
          ))}
      </div>
      {!(place.kind === 'view' && place.view === 'feed') && <LiveStrip mission={m} events={events} onOpen={() => setPlace({ kind: 'view', view: 'feed' })} />}
    </section>
  )

  const marks = missionFeedMarks(m, projectName, (id) => go({ kind: 'ticket', id, tab: 'work' }))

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
          conversation(marks)
        ) : (
          <ResizablePanelGroup orientation="horizontal" className="h-full">
            <ResizablePanel id="conversation" defaultSize="38" minSize="360px" className="min-h-0 overflow-hidden">
              {conversation(marks)}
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
