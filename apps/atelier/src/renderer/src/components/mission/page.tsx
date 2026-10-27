import { useContext, useEffect, useRef, useState } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import type { MissionView, RunRow } from '../../../../shared/entities'
import { t } from '../../../../shared/i18n'
import { claimTickets } from '../../ticketClaims'
import { useNow } from '../../useSessionThread'
import { ShellPanel } from '@/components/shell/panelSlot'
import { BoardBody, boardOrder, CloseButton, MissionHead, PaneTabs, TicketShelf, type PaneView, type MissionSalonProps } from './parts'
import { TicketPanel, type TicketTab } from './ticketPanel'
import { AgentThread } from '../../ChatThread'
import { ArrowLeft } from '@/components/design/icons'
import type { Ctx } from '../../MissionDashboard'
import { missionFeedMarks } from './markLine'

/** What the page's right panel holds: one of the mission's views. */
type Pane = { kind: 'view'; view: PaneView }
/** A ticket open over the salon: on one of its tabs, or on one of its agents' threads. */
type Sheet = { id: string; tab: TicketTab; agent: RunRow | null }

/**
 * A mission's salon (Theo, 2026-10-27: the board « très parlant pour suivre l'avancée des tickets », over the
 * conversation): its 48 px head with the views it opens at the right; under it the tickets in lanes, a shelf the whole
 * width that folds into one line; then the conversation, and beside it the right panel when a view is open in it
 * (journal, files, releases, note). One panel at a time, the shell's included (an agent's thread, a page): the
 * conversation stays where it is and only narrows. A ticket opens over it all, in a modal.
 */
export function MissionPage({ mission: m, projectName, asking, diff, ctx, events, onStopAll, conversation }: MissionSalonProps): React.JSX.Element {
  const shell = useContext(ShellPanel)
  const [pane, setPane] = useState<Pane | null>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  useEffect(() => {
    setPane(null)
    setSheet(null)
  }, [m.id])
  const openTicket = (id: string, tab: TicketTab = 'work'): void => setSheet({ id, tab, agent: null })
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

  // A ticket of this mission named anywhere opens here, in its modal (ticketClaims.ts).
  const mine = useRef<Set<string>>(new Set())
  mine.current = new Set(m.tickets.map((x) => x.id))
  const openRef = useRef(openTicket)
  openRef.current = openTicket
  useEffect(
    () =>
      claimTickets((id) => {
        if (!mine.current.has(id)) return false
        openRef.current(id)
        return true
      }),
    [],
  )

  const marks = missionFeedMarks(m, projectName, (id) => openTicket(id))
  const view = pane?.view ?? null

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
      <TicketShelf mission={m} ctx={ctx} now={now} selected={sheet?.id ?? ''} onOpen={(id, tab) => openTicket(id, tab)} />
      <div className="flex min-h-0 flex-1">
        {/* Always here, in the same place: opening or closing a panel never draws it again. */}
        <div className="min-h-0 min-w-0 flex-1">{conversation(marks)}</div>
        {pane && (
          <aside aria-label={t(`missionSalon.tabs.${pane.view}`)} className="flex w-[min(560px,46%)] shrink-0 flex-col border-l border-shell-hairline bg-shell-main">
            <header className="flex h-12 shrink-0 items-center gap-2 pr-2 pl-5">
              <h2 className="min-w-0 flex-1 truncate text-row font-semibold text-[var(--strong-foreground)]">{t(`missionSalon.tabs.${pane.view}`)}</h2>
              <CloseButton onClick={() => open(null)} label={t('shell.panel.close')} />
            </header>
            <div className="min-h-0 flex-1 overflow-hidden">
              <BoardBody view={pane.view} mission={m} asking={asking} ctx={ctx} events={events} now={now} />
            </div>
          </aside>
        )}
      </div>
      <TicketSheet mission={m} ctx={ctx} now={now} sheet={sheet} onSheet={setSheet} />
    </div>
  )
}

/**
 * A ticket open over the salon, a large modal as the settings are (Shell.tsx): Échap, the × or a click on the veil
 * closes it; its content scrolls inside. An agent of its list opens in its place, « ← » back to the ticket.
 * « Répondre » and « Ça ne va pas… » close it and put you in the conversation's box.
 */
function TicketSheet({ mission: m, ctx, now, sheet, onSheet }: { mission: MissionView; ctx: Ctx; now: number; sheet: Sheet | null; onSheet: (s: Sheet | null) => void }): React.JSX.Element {
  // Drawn inside the shell, so its tokens hold.
  const [root, setRoot] = useState<HTMLElement | null>(null)
  const ticket = sheet ? m.tickets.find((x) => x.id === sheet.id) : undefined
  const order = boardOrder(m)
  const neighbour = (d: number): (() => void) | undefined => {
    if (!sheet) return undefined
    const to = order[order.findIndex((x) => x.id === sheet.id) + d]
    return to ? () => onSheet({ id: to.id, tab: sheet.tab, agent: null }) : undefined
  }
  const answer = (): void => {
    onSheet(null)
    requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('#mission-conversation textarea')?.focus())
  }
  return (
    <>
      <span ref={(el) => setRoot(el?.closest<HTMLElement>('.bureau') ?? null)} hidden />
      <DialogPrimitive.Root open={!!sheet} onOpenChange={(o) => !o && onSheet(null)}>
        <DialogPrimitive.Portal container={root}>
          <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-[rgb(0_0_0/0.6)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            // No ring on its first button when it opens: the sheet itself takes the focus, Échap still closes it.
            onOpenAutoFocus={(e) => (e.preventDefault(), (e.currentTarget as HTMLElement | null)?.focus())}
            onCloseAutoFocus={(e) => e.preventDefault()}
            className="fixed top-1/2 left-1/2 z-40 flex h-[min(860px,85%)] w-[min(1180px,92%)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-card border border-shell-hairline bg-shell-main shadow-shell outline-none duration-150 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
          >
            <DialogPrimitive.Title className="sr-only">{ticket?.title ?? t('shell.panel.ticket')}</DialogPrimitive.Title>
            {sheet && ticket ? (
              sheet.agent ? (
                <div className="flex h-full min-h-0 flex-col">
                  <button type="button" onClick={() => onSheet({ ...sheet, agent: null })} className="mx-4 mt-3 flex h-8 shrink-0 items-center gap-1.5 self-start rounded-control px-2 text-body text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
                    <ArrowLeft className="size-4" />
                    <span className="max-w-[60ch] truncate">{ticket.title}</span>
                  </button>
                  <div className="min-h-0 flex-1">
                    <AgentThread key={sheet.agent.id} chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={sheet.agent.id} known={{ type: sheet.agent.agent, task: sheet.agent.description, at: sheet.agent.started_at }} onClose={() => onSheet(null)} />
                  </div>
                </div>
              ) : (
                <TicketPanel
                  key={ticket.id}
                  mission={m}
                  ticket={ticket}
                  ctx={ctx}
                  now={now}
                  tab={sheet.tab}
                  onTab={(tab) => onSheet({ ...sheet, tab })}
                  onClose={() => onSheet(null)}
                  onAgent={(run) => onSheet({ ...sheet, agent: run })}
                  onAnswer={answer}
                  prev={neighbour(-1)}
                  next={neighbour(1)}
                />
              )
            ) : (
              <p className="px-6 py-5 text-body text-muted-foreground">{t('mission.ticketGone')}</p>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  )
}
