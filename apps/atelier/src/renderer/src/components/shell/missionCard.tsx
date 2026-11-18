// A project's missions under way as living cards (Theo, 2026-11-18, the scenes' pass carried to the work pages: « la vie
// vient du mouvement, pas des couleurs »): each its ring of tickets shipped filling itself, its title, what it is on now,
// its state in a word beside one dot — amber only when it waits on you —, how many shipped and its age.
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { ArrowRight } from '@/components/ui/icons'
import { LiveCard } from '@/components/ui/scene'
import { ProgressRing } from '@/components/ui/progress'
import { StateDot, type DotState } from '@/components/ui/state-dot'
import { RelativeTime } from '@/components/ui/misc'
import { missionNow, shippedOf, type Group, type Mission } from '@/lib/missions'
import '@/components/ui/shimmer.css'

/** A state's dot: amber waiting on you — the one colour —, blue at work, grey otherwise. */
const DOT: Record<Group, DotState> = { waiting: 'attention', working: 'active', discussion: 'neutral', paused: 'neutral', done: 'success' }

/**
 * One mission under way, a living card: under the pointer or the keyboard's focus its light, its rim, its lift and the
 * arrow; its ring fills itself as it comes and slides on to its new share when a ticket ships. What it is on now shimmers
 * while I work on it. A click opens it.
 */
export function MissionCard({ mission: m, group, onClick }: { mission: Mission; group: Group; onClick: () => void }): React.JSX.Element {
  const { shipped, total } = shippedOf(m)
  const now = missionNow(m, group)
  return (
    <LiveCard onClick={onClick} data-group={group} className="flex h-full w-full min-w-0 flex-col gap-3 p-4">
      <span className="flex min-w-0 items-start gap-3">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="line-clamp-2 heading-sm text-strong">{m.title || t('shell.untitled')}</span>
          {now && <span className={cn('line-clamp-2 text-sm', group === 'working' ? 'shimmer-text' : 'text-muted')}>{now}</span>}
        </span>
        {total > 0 && (
          <ProgressRing appear value={shipped} total={total} size={32} label={t('shell.recap.mission.progress', { shipped, total })} className="[&_.ring-share]:duration-700" />
        )}
      </span>
      <span className="mt-auto flex min-w-0 items-center gap-2 text-sm">
        <StateDot state={DOT[group]} size="md" />
        <span className="font-medium text-default">{t(`missions.state.${group}`)}</span>
        {total > 0 && <span className="font-mono text-xs text-muted tabular-nums">{t('shell.recap.mission.shipped', { shipped, total })}</span>}
        <span className="min-w-0 flex-1" />
        <RelativeTime date={m.updated_at} className="shrink-0 text-xs text-faint" />
        <ArrowRight className="scene-go size-3.5 shrink-0 text-default" aria-hidden />
      </span>
    </LiveCard>
  )
}
