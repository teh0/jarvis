import { cn } from 'cn'
import type { MissionView } from '../../../../shared/entities'
import { shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { MissionPicture, type Cell, type Statut } from './missionPicture'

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
  if (waiting) return `${shortId(projectName, waiting.number)} · ${waiting.wait_text || t('missions.now.asks')}`
  if (statut === 'attention') return t('missions.now.asks')
  const run = m.runs.filter((r) => !r.ended_at && !r.parent).at(-1)
  if (run) {
    const x = m.tickets.find((y) => y.id === run.ticket)
    return `♪ ${x ? `${shortId(projectName, x.number)} · ` : ''}${run.description || run.agent}`
  }
  const first = (m.brief ?? '').split(/\n\s*\n/).find((p) => p.trim() && !/^\s*(?:[-*+]|\d+[.)]|#)/.test(p))
  return (first ?? m.goal ?? '').replace(/\s+/g, ' ').trim()
}

/**
 * The top of a mission's conversation window, Messenger's « scene » (2009): the mission's picture in its status frame,
 * its name and its status in words, its personal message — what it does now —, and on the right where it stands (its
 * tickets shipped, its branch) with the Flux at hand.
 */
export function MissionBand({
  mission: m,
  projectName,
  asking,
  fluxOpen,
  onFlux,
}: {
  mission: MissionView
  projectName: string
  asking: boolean
  fluxOpen: boolean
  onFlux: () => void
}): React.JSX.Element {
  const statut = missionStatut(m, asking)
  const kept = m.tickets.filter((x) => x.status !== 'dropped')
  const cells: Cell[] = kept.map((x) => (x.status === 'shipped' ? 'livre' : x.status === 'running' ? 'actif' : x.status === 'waiting' ? 'attention' : 'avenir'))
  return (
    <div className="bureau-bandeau grid shrink-0 grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2">
      <MissionPicture statut={statut} cells={cells} size={48} />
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
        <span className="hidden flex-col items-end text-[11px] leading-tight text-[var(--bureau-encre-douce)] @[640px]:flex">
          <span>{t('bureau.shipped', { shipped: kept.filter((x) => x.status === 'shipped').length, total: kept.length })}</span>
          {m.branch && <span className="font-mono">{m.branch}</span>}
        </span>
        <Button variant="gel" size="xs" className="h-[22px] px-2 text-[11px]" aria-pressed={fluxOpen} onClick={onFlux}>
          {fluxOpen ? t('bureau.fluxHide') : t('bureau.fluxShow')}
        </Button>
      </span>
    </div>
  )
}
