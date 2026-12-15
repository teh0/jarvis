import { useEffect, useRef, useState } from 'react'
import type { MissionView, RunRow } from '../../../../shared/entities'
import { t } from '../../../../shared/i18n'
import { ticketsAsking } from '../../../../shared/asks'
import { claimTickets } from './ticketClaims'
import { useNow } from '../../lib/useNow'
import { Dialog, DialogSheet } from '@/components/ui/dialog'
import { PanelToolButtons } from '@/components/shell/panelTools'
import { AwayButton } from '@/components/conversation/awayButton'
import { BoardBody, CloseButton, MissionHead, PANE_ORDER, PaneTabs, type PaneView, type MissionChannelProps } from './parts'
import { TicketList, ticketOrder } from './ticketList'
import { missionTicketTag } from '../../../../shared/missionNumber'
import { TicketPanel, ticketTab, type TicketTab } from './ticketPanel'
import type { Ctx } from '@/components/mission/types'
import { missionFeedMarks } from './markLine'
import { MissionJournal } from './journal'
import { MissionGallery, useGallery } from './gallery'
import { GalleryContext } from '@/components/content/keep'
import { useTeamView } from '@/components/conversation/teamNow'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { Shortcut } from '@/components/ui/kbd'
import { ArrowLeft, ArrowRight } from '@/components/ui/icons'
import { canStep, NO_HISTORY, step, stepOfKey, visit, type PaneHistory } from './paneHistory'
import { useShown } from '@/lib/shown'
import { focusMissionComposer } from './dashboard'

/** What the page's right panel holds: one of the mission's views. */
type Pane = { kind: 'view'; view: PaneView }

/**
 * The panel's view a key asks for, the one open being `now` (`MissionPage`): ⌘ or ⌃ and a digit, read from the key
 * itself (`code`), the view at that place — none when it is the one open —; ⌥⌘→, ⌥⌘←, ⌃Tab and ⌃⇧Tab the next or the
 * previous, round. `undefined` for any other key, left to whoever else wants it.
 */
export function paneOfKey(e: Pick<KeyboardEvent, 'code' | 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>, now: PaneView | null): PaneView | null | undefined {
  const n = Number(/^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1])
  if ((e.metaKey || e.ctrlKey) && !e.altKey && n >= 1 && n <= PANE_ORDER.length) return now === PANE_ORDER[n - 1] ? null : PANE_ORDER[n - 1]
  const step = e.ctrlKey && e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : e.metaKey && e.altKey && e.key === 'ArrowRight' ? 1 : e.metaKey && e.altKey && e.key === 'ArrowLeft' ? -1 : 0
  if (!step) return undefined
  const at = now ? PANE_ORDER.indexOf(now) : step < 0 ? 0 : -1
  return PANE_ORDER[(at + step + PANE_ORDER.length) % PANE_ORDER.length]
}
/**
 * A ticket open over the channel: on one of its tabs — the one its state calls for until you pick another (`null`) —,
 * or on one of its agents' threads.
 */
type Sheet = { id: string; tab: TicketTab | null; agent: RunRow | null }

/**
 * A mission's channel: its 48 px head — its state, the views it opens at the right, the tickets' count on theirs —;
 * under it the conversation, and beside it the right panel when a view is open in it (tickets, journal, files,
 * releases, note; Theo, 2026-10-27: the tickets as one of those blocks, no board). The shell's panel (a page, the device,
 * an agent's thread) comes beside it at the right: the conversation stays where it is and only narrows. A ticket opens
 * over it all, in a modal.
 */
export function MissionPage({ mission: m, projectName, asking, diff, ctx, events, onStopAll, conversation }: MissionChannelProps): React.JSX.Element {
  // The conversation as the team view (teamView.tsx), as this viewer last left it.
  const [teamView] = useTeamView()
  const [pane, setPane] = useState<Pane | null>(null)
  // The folder's tab its view opens on: its whole tree from « Fichiers » beside the git chip, what moved from the chip itself.
  const [folderTab, setFolderTab] = useState<'changes' | 'files'>('files')
  const [sheet, setSheet] = useState<Sheet | null>(null)
  // The views the panel went through, back and forward with its arrows (paneHistory.ts).
  const [history, setHistory] = useState<PaneHistory>(NO_HISTORY)
  useEffect(() => {
    setPane(null)
    setSheet(null)
    setHistory(NO_HISTORY)
  }, [m.id])
  const openTicket = (id: string, tab: TicketTab | null = null): void => setSheet({ id, tab, agent: null })
  // The shell's panel (a page, the device, an agent's thread) comes beside this one, at its right — neither closes the
  // other (Theo, 2026-11-02: « j'aurais aimé qu'il s'ajoute à droite »).
  const open = (p: Pane | null, tab: 'changes' | 'files' = 'files'): void => {
    if (p?.view === 'files') setFolderTab(tab)
    setPane(p)
    if (p) setHistory((h) => visit(h, p.view))
  }
  /** One view back (`-1`) or forward (`1`) in the panel's history. */
  const go = (by: -1 | 1): void => {
    const h = step(history, by)
    if (h === history) return
    setHistory(h)
    setPane({ kind: 'view', view: h.stack[h.at] })
  }
  const now = useNow(m.runs.some((r) => !r.ended_at))
  // Its gallery, read here for its pane and for its conversation, where a media is kept from (content/keep.tsx).
  const gallery = useGallery(m.id)

  // A ticket of this mission named anywhere opens here, in its modal (mission/ticketClaims.ts).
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

  const marks = missionFeedMarks(m, (id) => openTicket(id))
  const view = pane?.view ?? null

  // The panel's views from the keyboard (Theo, 2026-10-29): ⌘1, ⌘2… open them in the head's order — again closes, as
  // a click —, read from the key itself so a French keyboard needs no ⇧ for its digits (« pas pratique sur Mac »);
  // ⌥⌘→ and ⌥⌘← (or ⌃Tab and ⌃⇧Tab) step to the next and the previous; ⌘[ and ⌘] go back and forward in the panel's
  // history; not while a ticket or a dialog is open over the page.
  const onScreen = useShown()
  const keys = useRef({ view, sheet, open, go, onScreen })
  keys.current = { view, sheet, open, go, onScreen }
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const { view: now, sheet: over, open: show, go: move, onScreen: here } = keys.current
      // A mission kept behind another view (shell/keptViews.tsx) keeps still.
      if (!here || over || document.querySelector('[role=dialog]')) return
      const by = now ? stepOfKey(e) : undefined
      if (by) {
        e.preventDefault()
        return move(by)
      }
      const to = paneOfKey(e, now)
      if (to === undefined) return
      e.preventDefault()
      show(to && { kind: 'view', view: to })
    }
    // Caught on the way down: the composer's editor keeps the arrows it is given.
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  return (
    <div className="flex h-full min-h-0 flex-col bg-pane">
      <MissionHead
        mission={m}
        projectName={projectName}
        asking={asking}
        diff={diff}
        onStopAll={onStopAll}
        onReleases={() => open({ kind: 'view', view: 'releases' })}
        cwd={ctx.cwd}
        onFolder={() => open({ kind: 'view', view: 'files' }, 'changes')}
        onFiles={() => open({ kind: 'view', view: 'files' }, 'files')}
        onTicket={(id) => openTicket(id)}
        onAnswer={focusMissionComposer}
        right={
          <>
            <AwayButton chatKey={ctx.chatKey} name={m.title || projectName} />
            <PanelToolButtons />
            <PaneTabs
              current={view}
              onPick={(v) => open(view === v ? null : { kind: 'view', view: v })}
              tickets={m.tickets.filter((x) => x.status !== 'dropped').length}
              waiting={ticketsAsking(m).length}
            />
          </>
        }
      />
      <div className="flex min-h-0 flex-1">
        {/* Always here, in the same place: opening or closing a panel never draws it again. */}
        <div className="min-h-0 min-w-0 flex-1">
          <GalleryContext.Provider value={gallery.reach}>{conversation(marks, teamView)}</GalleryContext.Provider>
        </div>
        {pane && (
          <aside aria-label={t(`missionChannel.tabs.${pane.view}`)} className="flex w-[min(560px,46%)] shrink-0 flex-col border-l border-region bg-column">
            <header className="flex h-12 shrink-0 items-center gap-2 px-2">
              <span className="flex shrink-0 items-center">
                <HistoryArrow by={-1} disabled={!canStep(history, -1)} onClick={() => go(-1)} />
                <HistoryArrow by={1} disabled={!canStep(history, 1)} onClick={() => go(1)} />
              </span>
              <h2 className="min-w-0 flex-1 truncate heading-sm text-default">{t(`missionChannel.tabs.${pane.view}`)}</h2>
              <CloseButton onClick={() => open(null)} label={t('shell.panel.close')} />
            </header>
            <div className="min-h-0 flex-1 overflow-hidden">
              {pane.view === 'tickets' ?
                <TicketList mission={m} onOpen={(id, tab) => openTicket(id, tab)} />
              : pane.view === 'feed' ?
                <MissionJournal mission={m} ctx={ctx} now={now} onTicket={(id) => openTicket(id)} />
              : pane.view === 'gallery' ?
                <MissionGallery items={gallery.items} reach={gallery.reach} />
              : <BoardBody view={pane.view} mission={m} asking={asking} ctx={ctx} events={events} folderTab={folderTab} />}
            </div>
          </aside>
        )}
      </div>
      <MissionTicketSheet mission={m} ctx={ctx} now={now} sheet={sheet} onSheet={setSheet} />
    </div>
  )
}

/** The panel's back or forward arrow, its shortcut in its tooltip; faded when there is nowhere to go that way. */
function HistoryArrow({ by, disabled, onClick }: { by: -1 | 1; disabled: boolean; onClick: () => void }): React.JSX.Element {
  const label = t(by < 0 ? 'missionChannel.history.back' : 'missionChannel.history.forward')
  const Icon = by < 0 ? ArrowLeft : ArrowRight
  return (
    <Tooltip
      label={
        <span className="flex items-center gap-3">
          {label}
          <Shortcut keys={by < 0 ? '⌘[' : '⌘]'} />
        </span>
      }
    >
      <Button variant="quiet" size="icon-sm" type="button" className="disabled:opacity-30" disabled={disabled} onClick={onClick} aria-label={label}>
        <Icon />
      </Button>
    </Tooltip>
  )
}

/**
 * A ticket open over the channel, a large modal as the settings are (shell/shell.tsx): Escape, the × or a click on the veil
 * closes it; as tall as what it shows, from 560 px so its tabs don't make it jump, its content scrolling inside. It
 * opens on the tab its state calls for (`ticketTab`), the next and previous tickets too. 'Reply' and 'Something's
 * wrong…' close it and put you in the conversation's box.
 */
function MissionTicketSheet({ mission: m, ctx, now, sheet, onSheet }: { mission: MissionView; ctx: Ctx; now: number; sheet: Sheet | null; onSheet: (s: Sheet | null) => void }): React.JSX.Element {
  // Drawn inside the shell, so its tokens hold.
  const ticket = sheet ? m.tickets.find((x) => x.id === sheet.id) : undefined
  const order = ticketOrder(m)
  const neighbour = (d: number): { go: () => void; tag: string } | undefined => {
    if (!sheet) return undefined
    const to = order[order.findIndex((x) => x.id === sheet.id) + d]
    return to ? { go: () => onSheet({ id: to.id, tab: null, agent: null }), tag: missionTicketTag(m, to.id) } : undefined
  }
  const answer = (): void => {
    onSheet(null)
    requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('#mission-conversation textarea')?.focus())
  }
  return (
    <>
      <Dialog open={!!sheet} onOpenChange={(o) => !o && onSheet(null)}>
        <DialogSheet
          title={ticket?.title ?? t('shell.panel.ticket')}
          // No ring on its first button when it opens: the sheet itself takes the focus, Escape still closes it.
          onOpenAutoFocus={(e) => (e.preventDefault(), (e.currentTarget as HTMLElement | null)?.focus())}
          onCloseAutoFocus={(e) => e.preventDefault()}
          size="xl"
          className="flex-col"
        >
          {sheet && ticket ? (
            <TicketPanel
              key={ticket.id}
              mission={m}
              ticket={ticket}
              ctx={ctx}
              now={now}
              tab={sheet.tab ?? ticketTab(ticket)}
              onTab={(tab) => onSheet({ ...sheet, tab, agent: null })}
              agent={sheet.agent}
              onAgent={(agent) => onSheet({ ...sheet, agent })}
              onClose={() => onSheet(null)}
              onAnswer={answer}
              prev={neighbour(-1)}
              next={neighbour(1)}
            />
          ) : (
            <p className="px-6 py-5 text-sm text-muted">{t('mission.ticketGone')}</p>
          )}
        </DialogSheet>
      </Dialog>
    </>
  )
}
