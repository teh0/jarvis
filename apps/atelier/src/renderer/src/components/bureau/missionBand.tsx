import { useState } from 'react'
import { cn } from 'cn'
import type { MissionView } from '../../../../shared/entities'
import { plainText, shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Og } from './og'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { MissionPicture, type Statut } from './missionPicture'
import { MissionIcon } from './missionIcon'

/** A mission's status from what Jarvis sees: a question or a test waiting, an agent at work, done, or free to talk. */
export function missionStatut(m: MissionView, asking: boolean): Statut {
  if (asking || m.tickets.some((x) => x.status === 'waiting')) return 'attention'
  if (m.status === 'done') return 'termine'
  if (m.runs.some((r) => !r.ended_at) || m.tickets.some((x) => x.status === 'running')) return 'actif'
  return 'disponible'
}

/** Its personal message: what it does now — the question, the step at work, else the first line of its brief. */
function personalMessage(m: MissionView, statut: Statut, projectName: string): string {
  const waiting = m.tickets.find((x) => x.status === 'waiting')
  // Its state in a few words: what to do is said once, on the ticket's card (one focal point).
  if (waiting) return t(`mission.action.title.${waiting.wait_kind || 'question'}` as Parameters<typeof t>[0], { id: shortId(projectName, waiting.number) })
  if (statut === 'attention') return t('missions.now.asks')
  const run = m.runs.filter((r) => !r.ended_at && !r.parent).at(-1)
  if (run) {
    const x = m.tickets.find((y) => y.id === run.ticket)
    return `♪ ${x ? `${shortId(projectName, x.number)} · ` : ''}${run.description || run.agent}`
  }
  const first = (m.brief ?? '').split(/\n\s*\n/).find((p) => p.trim() && !/^\s*(?:[-*+]|\d+[.)]|#)/.test(p))
  return plainText(first ?? m.goal ?? '')
}

/**
 * The top of a mission's conversation window, Messenger's « scene » (2009): the mission's picture in its status frame,
 * its name and its status in words, its personal message — what it does now —, and on the right where it stands (its
 * tickets shipped, its branch) with the Flux at hand.
 */
export function MissionBand({
  mission: m,
  projectName,
  project,
  asking,
  onStopAll,
}: {
  mission: MissionView
  projectName: string
  /** the project's folder: its logo is the mission's picture (Theo, 2026-10-24: « le carré, c'est assez abstrait ») */
  project: string
  asking: boolean
  /** « Tout arrêter »: its brain and all its agents stop, once confirmed */
  onStopAll?: () => void
}): React.JSX.Element {
  const statut = missionStatut(m, asking)
  const kept = m.tickets.filter((x) => x.status !== 'dropped')
  return (
    <div className="bureau-bandeau grid shrink-0 grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2">
      <MissionIcon project={project} name={projectName} statut={statut} size={44} />
      <span className="min-w-0">
        <span className="flex min-w-0 items-baseline gap-1.5">
          <b className="truncate text-[14px] font-semibold">{m.title || t('mission.untitled')}</b>
          <span className="shrink-0 text-[12px] text-[var(--bureau-encre-pale)]">({t(`messenger.statut.${statut}`)})</span>
        </span>
        <span className={cn('block truncate text-[12px] italic', statut === 'attention' ? 'text-[var(--bureau-attention)]' : 'text-[var(--bureau-encre-douce)]')}>
          {personalMessage(m, statut, projectName)}
        </span>
      </span>
      <span className="flex items-center gap-3">
        <span className="hidden flex-col items-end text-[11px] leading-tight text-[var(--bureau-encre-douce)] @[560px]:flex">
          <span>{t('bureau.shipped', { shipped: kept.filter((x) => x.status === 'shipped').length, total: kept.length })}</span>
        </span>
        {onStopAll && <StopAll onStop={onStopAll} />}
      </span>
    </div>
  )
}

/**
 * The full stop (Theo, 2026-10-24: « on est d'accord qu'il n'y a aucun moyen de stopper la conversation totale ? »):
 * the brain, its agents and their commands, all at once — asked once more, as XP asks before ending a program.
 */
function StopAll({ onStop }: { onStop: () => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="gel" size="sm" className="h-7 gap-1.5 text-[12px]" title={t('mission.stopAll.why')} onClick={() => setOpen(true)}>
        <Og name="control-stop-square" size={14} />
        {t('mission.stopAll.button')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent bar={t('mission.stopAll.bar')} barIcon={<Og name="control-stop-square" size={16} />} className="w-[400px]" bodyClassName="gap-3 p-4">
          <div className="flex items-start gap-3">
            <Og name="exclamation" size={32} />
            <div className="flex min-w-0 flex-col gap-1.5">
              <DialogTitle className="text-[13px] font-semibold">{t('mission.stopAll.title')}</DialogTitle>
              <DialogDescription className="text-[12px] leading-snug text-[var(--bureau-encre)]">{t('mission.stopAll.body')}</DialogDescription>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              className="h-6 min-w-[75px] text-[12px]"
              onClick={() => {
                setOpen(false)
                onStop()
              }}
            >
              {t('mission.stopAll.confirm')}
            </Button>
            <Button variant="gel" autoFocus className="h-6 min-w-[75px] text-[12px]" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** What a mission's window can show beside its conversation: Messenger's activities (2009), one at a time. */
export type Activity = 'tickets' | 'releases' | 'note' | 'feed' | 'files'

/**
 * A discussion's window top, as Messenger's scene for a contact (langage.md, « Le bureau »): Jarvis's picture, « Jarvis »
 * and its status, its personal message — the conversation's title once it has one, else what it asks you —; on the
 * right, the gesture of the moment: make it a mission.
 */
export function JarvisBand({ message, busy, onMakeMission }: { message: string; busy: boolean; onMakeMission?: () => void }): React.JSX.Element {
  return (
    <div className="bureau-bandeau grid shrink-0 grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2">
      <MissionPicture logo statut={busy ? 'actif' : 'disponible'} size={48} />
      <span className="min-w-0">
        <span className="flex min-w-0 items-baseline gap-1.5">
          <b className="truncate text-[14px] font-semibold">Jarvis</b>
          <span className="shrink-0 text-[12px] text-[var(--bureau-encre-pale)]">({t(busy ? 'messenger.statut.actif' : 'messenger.statut.disponible')})</span>
        </span>
        <span className="block truncate text-[12px] text-[var(--bureau-encre-douce)] italic">{message}</span>
      </span>
      {onMakeMission && (
        <Button variant="gel" size="sm" className="h-7 gap-1.5 text-[12px]" onClick={onMakeMission}>
          <Og name="balloon--plus" size={14} />
          {t('mission.makeItButton')}
        </Button>
      )}
    </div>
  )
}
