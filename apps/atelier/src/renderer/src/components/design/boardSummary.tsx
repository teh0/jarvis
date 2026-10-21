import { GitPullRequest } from '@/components/design/icons'
import { StateIcon, type StateName } from '@/components/design/state'
import type { BoardSummary } from '../../../../shared/board'
import { t } from '../../../../shared/i18n'

/** In the order you act on them: what waits on you, what was cut off, what works, what waits to be checked, then to ship. */
const ORDER: { key: keyof BoardSummary; state: StateName; dot: string; label: (n: number) => string }[] = [
  { key: 'waitingOnYou', state: 'waitingOnYou', dot: 'bg-etat-attention', label: (n) => t('boardSummary.waitingOnYou', { count: n }) },
  { key: 'interrupted', state: 'error', dot: 'bg-etat-danger', label: (n) => t('boardSummary.interrupted', { count: n }) },
  { key: 'inProgress', state: 'inProgress', dot: 'bg-etat-actif', label: (n) => t('boardSummary.inProgress', { count: n }) },
  { key: 'toReview', state: 'toReview', dot: 'bg-etat-succes', label: (n) => t('boardSummary.toReview', { count: n }) },
  // Not a state: the board's « À livrer » icon, the PR's — a second green square read as « à vérifier » (Theo, 2026-10-21).
  { key: 'toShip', state: 'done', dot: 'bg-trait', label: (n) => t('boardSummary.toShip', { count: n }) },
]

/**
 * The board at a glance, beside « Tickets » in the rail: one state icon and its count per state
 * that has tickets, in the state's colour — it's there to be noticed. Nothing when the board is quiet.
 */
export function BoardSummaryBadge({ s, small = false }: { s: BoardSummary | null; /** a 6 px square in place of the icon: beside a name in a menu */ small?: boolean }): React.JSX.Element | null {
  const shown = s ? ORDER.filter((o) => s[o.key] > 0) : []
  if (shown.length === 0) return null
  return (
    <>
      {shown.map((o) => (
        <span key={o.key} className="inline-flex items-center gap-1 font-mono text-note font-normal text-muted-foreground" title={o.label(s![o.key])}>
          {small ? (
            <span className={`size-1.5 ${o.dot}`} aria-hidden />
          ) : o.key === 'toShip' ? (
            <GitPullRequest className="size-3 text-trait" aria-hidden />
          ) : (
            <StateIcon state={o.state} size={12} />
          )}
          {s![o.key]}
        </span>
      ))}
    </>
  )
}
