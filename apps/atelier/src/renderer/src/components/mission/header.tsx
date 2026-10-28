import { useState } from 'react'
import type { MissionView, TicketRow } from '../../../../shared/entities'
import { prefixOf } from '../../../../shared/format'
import { asksUser, ticketsAsking } from '../../../../shared/asks'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { StateDot } from '@/components/ui/state-dot'

/** A mission's status, from what Jarvis sees: free to talk, an agent at work, waiting on you, failed, done. */
export type MissionStatus = 'idle' | 'active' | 'attention' | 'danger' | 'done'

/** What a mission's window can show beside its conversation: one view at a time. */
export type Activity = 'tickets' | 'releases' | 'note' | 'feed' | 'files'

/** A mission's status from what Jarvis sees: a question or a test waiting, an agent at work, done, or free to talk. */
export function missionStatus(m: MissionView, asking: boolean): MissionStatus {
  if (asking || ticketsAsking(m).length > 0) return 'attention'
  if (m.status === 'done') return 'done'
  if (m.runs.some((r) => !r.ended_at) || m.tickets.some((x) => x.status === 'running')) return 'active'
  return 'idle'
}

/**
 * The one word that says where the mission stands (langage.md, 'States: a closed vocabulary', read at the
 * mission's level): 'waiting on you' when something waits on you — the only amber —, else 'done', 'at work',
 * 'paused' or 'in discussion', from its status.
 */
export function missionState(m: MissionView, asking: boolean): { word: string; attention: boolean } {
  const status = missionStatus(m, asking)
  if (status === 'attention') return { word: t('mission.state.waiting'), attention: true }
  if (status === 'done') return { word: t('mission.state.done'), attention: false }
  if (status === 'active' || m.status === 'running') return { word: t('mission.state.running'), attention: false }
  return { word: t(m.status === 'paused' ? 'mission.state.paused' : 'mission.state.discussion'), attention: false }
}

/** A mission's identifier: the project's prefix and its number, 'APP-M1'; without a number, 'Mission'. */
export function missionId(projectName: string, number: number | null | undefined): string {
  return number ? `${prefixOf(projectName)}-M${number}` : t('mission.id')
}

/**
 * The mission’s progress at a glance: one 6 px cell per ticket kept, in the ticket’s order, in its state’s colour —
 * shipped green, at work blue, asking you amber, ready or waiting on no one grey, to come unlit; the dropped ones left
 * out —, then '2/5 shipped'. Nothing before the first ticket.
 */
export function ProgressStrip({ tickets, gates }: { tickets: TicketRow[]; gates: number | undefined }): React.JSX.Element | null {
  if (tickets.length === 0) return null
  const sorted = [...tickets].sort((a, b) => (a.position ?? a.number ?? 0) - (b.position ?? b.number ?? 0))
  const kept = sorted.filter((x) => x.status !== 'dropped')
  const shipped = kept.filter((x) => x.status === 'shipped').length
  return (
    <span className="flex min-w-0 shrink items-center gap-2" title={t('desktop.shipped', { shipped, total: kept.length })}>
      {/* A cell per ticket kept: the dropped ones are not part of the count, nor of the strip (twenty dropped made it
          spill out of a mission's card). */}
      <span className="flex min-w-0 shrink items-center gap-0.5 overflow-hidden" aria-hidden>
        {kept.map((x) => (
          // A dot per ticket.
          <StateDot key={x.id} state={x.status === 'shipped' ? 'success' : x.status === 'ready' ? 'neutral' : x.status === 'running' ? 'active' : asksUser(x, gates) ? 'attention' : x.status === 'waiting' ? 'neutral' : 'idle'} />
        ))}
      </span>
      <span className="shrink-0 font-mono text-xs text-muted tabular-nums">{t('mission.shipped', { shipped, total: kept.length })}</span>
    </span>
  )
}

/**
 * The full stop (Theo, 2026-10-24: there was no way to stop the whole conversation):
 * the brain, its agents and their commands, all at once — asked once more before it happens.
 */
export function StopAll({ onStop }: { onStop: () => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="quiet" size="xs" title={t('mission.stopAll.why')} onClick={() => setOpen(true)}>
        {t('mission.stopAll.button')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent heading={t('mission.stopAll.bar')} className="w-[400px]" bodyClassName="gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <DialogTitle className="text-sm font-medium text-default">{t('mission.stopAll.title')}</DialogTitle>
            <DialogDescription className="text-xs leading-snug text-muted">{t('mission.stopAll.body')}</DialogDescription>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" size="xs" autoFocus onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              size="xs"
              onClick={() => {
                setOpen(false)
                onStop()
              }}
            >
              {t('mission.stopAll.confirm')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
