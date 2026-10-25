import { useState } from 'react'
import { cn } from 'cn'
import type { MissionView } from '../../../../shared/entities'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Facts } from '@/components/design/misc'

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

/**
 * The top of a mission's window (langage.md, « Jarvis OS »: a state said once, the facts beside the affirmations):
 * its title in the strong ink, its state in one word at the right — amber only when it waits on you —, then under
 * them the facts in mono grey: the branch, the worktree, how many tickets shipped, the count of the diff read from
 * git. No picture, no message, no second state anywhere in the window.
 */
export function MissionHeader({
  mission: m,
  asking,
  diff = null,
  onStopAll,
}: {
  mission: MissionView
  asking: boolean
  /** the branch's diff, read from git by the host; null before it is known */
  diff?: { plus: number; minus: number } | null
  /** « Tout arrêter »: its brain and all its agents stop, once confirmed */
  onStopAll?: () => void
}): React.JSX.Element {
  const state = missionState(m, asking)
  const kept = m.tickets.filter((x) => x.status !== 'dropped')
  // The worktree, short: its last two folders.
  const worktree = m.folder ? `…/${m.folder.split('/').filter(Boolean).slice(-2).join('/')}` : ''
  return (
    <header className="flex shrink-0 flex-col gap-0.5 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-4 pt-2 pb-2">
      <span className="flex min-w-0 items-center gap-3">
        <b className="min-w-0 flex-1 truncate text-ui font-medium text-[var(--texte-fort)]">{m.title || t('mission.untitled')}</b>
        <span className={cn('shrink-0 font-mono text-note', state.attention ? 'text-etat-attention-texte' : 'text-[var(--bureau-encre-douce)]')}>{state.word}</span>
        {onStopAll && <StopAll onStop={onStopAll} />}
      </span>
      <Facts items={[m.branch, worktree, kept.length > 0 && t('bureau.shipped', { shipped: kept.filter((x) => x.status === 'shipped').length, total: kept.length })]} diff={diff} />
    </header>
  )
}

/**
 * The full stop (Theo, 2026-10-24: « on est d'accord qu'il n'y a aucun moyen de stopper la conversation totale ? »):
 * the brain, its agents and their commands, all at once — asked once more before it happens.
 */
function StopAll({ onStop }: { onStop: () => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" size="xs" className="text-[var(--bureau-encre-douce)]" title={t('mission.stopAll.why')} onClick={() => setOpen(true)}>
        {t('mission.stopAll.button')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent bar={t('mission.stopAll.bar')} className="w-[400px]" bodyClassName="gap-3 p-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <DialogTitle className="text-ui font-medium text-[var(--texte-fort)]">{t('mission.stopAll.title')}</DialogTitle>
            <DialogDescription className="text-note leading-snug text-[var(--bureau-encre-douce)]">{t('mission.stopAll.body')}</DialogDescription>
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
