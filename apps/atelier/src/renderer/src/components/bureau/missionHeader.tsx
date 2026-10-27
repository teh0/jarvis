import { useState } from 'react'
import { cn } from 'cn'
import type { MissionView, TicketRow } from '../../../../shared/entities'
import { prefixOf } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

/** A mission's status, from what Jarvis sees: free to talk, an agent at work, waiting on you, failed, done. */
export type Statut = 'disponible' | 'actif' | 'attention' | 'danger' | 'termine'

/** What a mission's window can show beside its conversation: one view at a time. */
export type Activity = 'tickets' | 'releases' | 'note' | 'feed' | 'files'

/** A mission's status from what Jarvis sees: a question or a test waiting, an agent at work, done, or free to talk. */
export function missionStatut(m: MissionView, asking: boolean): Statut {
  if (asking || m.tickets.some((x) => x.status === 'waiting')) return 'attention'
  if (m.status === 'done') return 'termine'
  if (m.runs.some((r) => !r.ended_at) || m.tickets.some((x) => x.status === 'running')) return 'actif'
  return 'disponible'
}

/**
 * The one word that says where the mission stands (langage.md, « États : un vocabulaire fermé », read at the
 * mission's level): « T'attend » when something waits on you — the only amber —, else « Terminée », « Au travail »,
 * « En pause » or « En discussion », from its status.
 */
export function missionState(m: MissionView, asking: boolean): { word: string; attention: boolean } {
  const statut = missionStatut(m, asking)
  if (statut === 'attention') return { word: t('mission.state.waiting'), attention: true }
  if (statut === 'termine') return { word: t('mission.state.done'), attention: false }
  if (statut === 'actif' || m.status === 'running') return { word: t('mission.state.running'), attention: false }
  return { word: t(m.status === 'paused' ? 'mission.state.paused' : 'mission.state.discussion'), attention: false }
}

/** A mission's identifier: the project's prefix and its number, « APP-M1 »; without a number, « Mission ». */
export function missionId(projectName: string, number: number | null | undefined): string {
  return number ? `${prefixOf(projectName)}-M${number}` : t('mission.id')
}

/**
 * The mission’s progress at a glance: one 6 px cell per ticket kept, in the ticket’s order, in its state’s colour —
 * shipped green, at work blue, waiting on you amber, to come unlit; the dropped ones left out —, then « 2/5 livrés ».
 * Nothing before the first ticket.
 */
export function ProgressStrip({ tickets }: { tickets: TicketRow[] }): React.JSX.Element | null {
  if (tickets.length === 0) return null
  const sorted = [...tickets].sort((a, b) => (a.position ?? a.number ?? 0) - (b.position ?? b.number ?? 0))
  const kept = sorted.filter((x) => x.status !== 'dropped')
  const shipped = kept.filter((x) => x.status === 'shipped').length
  return (
    <span className="flex min-w-0 shrink items-center gap-2" title={t('bureau.shipped', { shipped, total: kept.length })}>
      {/* A cell per ticket kept: the dropped ones are not part of the count, nor of the strip (twenty dropped made it
          spill out of a mission's card). */}
      <span className="flex min-w-0 shrink items-center gap-0.5 overflow-hidden" aria-hidden>
        {kept.map((x) => (
          <i
            key={x.id}
            className={cn(
              'block size-1.5 rounded-full transition-colors duration-120', // a dot per ticket, round since 2026-10-27
              x.status === 'shipped' && 'bg-[var(--state-success)]',
              x.status === 'running' && 'bg-[var(--state-active)]',
              x.status === 'waiting' && 'bg-[var(--state-attention)]',
              (x.status === 'upcoming' || !x.status) && 'bg-[var(--bureau-jauge-vide)]',
            )}
          />
        ))}
      </span>
      <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums">{t('mission.shipped', { shipped, total: kept.length })}</span>
    </span>
  )
}

/**
 * The full stop (Theo, 2026-10-24: « on est d'accord qu'il n'y a aucun moyen de stopper la conversation totale ? »):
 * the brain, its agents and their commands, all at once — asked once more before it happens.
 */
export function StopAll({ onStop }: { onStop: () => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" size="xs" className="text-[var(--bureau-ink-muted)]" title={t('mission.stopAll.why')} onClick={() => setOpen(true)}>
        {t('mission.stopAll.button')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent heading={t('mission.stopAll.bar')} className="w-[400px]" bodyClassName="gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <DialogTitle className="text-body font-medium text-[var(--strong-foreground)]">{t('mission.stopAll.title')}</DialogTitle>
            <DialogDescription className="text-small leading-snug text-[var(--bureau-ink-muted)]">{t('mission.stopAll.body')}</DialogDescription>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" size="xs" autoFocus onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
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
