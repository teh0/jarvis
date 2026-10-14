import { StateIcon, type StateName } from '@/components/design/state'
import type { BoardSummary } from '../../../../shared/board'
import { t } from '../../../../shared/i18n'

/** In the order you act on them: what waits on you, what was cut off, what works, what waits to be checked. */
const ORDER: { key: keyof BoardSummary; state: StateName; label: (n: number) => string }[] = [
  { key: 'waitingOnYou', state: 'waitingOnYou', label: (n) => t('boardSummary.waitingOnYou', { count: n }) },
  { key: 'interrupted', state: 'error', label: (n) => t('boardSummary.interrupted', { count: n }) },
  { key: 'inProgress', state: 'inProgress', label: (n) => t('boardSummary.inProgress', { count: n }) },
  { key: 'toReview', state: 'toReview', label: (n) => t('boardSummary.toReview', { count: n }) },
]

/**
 * The board at a glance, beside « Tickets » in the rail: one state icon and its count per state
 * that has tickets, in the state's colour — it's there to be noticed. Nothing when the board is quiet.
 */
export function BoardSummaryBadge({ s }: { s: BoardSummary | null }): React.JSX.Element | null {
  const shown = s ? ORDER.filter((o) => s[o.key] > 0) : []
  if (shown.length === 0) return null
  return (
    <>
      {shown.map((o) => (
        <span key={o.key} className="inline-flex items-center gap-1 font-mono text-note font-normal text-muted-foreground" title={o.label(s![o.key])}>
          <StateIcon state={o.state} size={12} />
          {s![o.key]}
        </span>
      ))}
    </>
  )
}
