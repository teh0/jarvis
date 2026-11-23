// A conversation's sign drawn (sign.ts): one piece for its tab in the bar at the window's foot and its row in the sidebar.
import { cn } from 'cn'
import { ProgressRing } from '@/components/ui/progress'
import { StateDot } from '@/components/ui/state-dot'
import { CheckCircleFill } from '@/components/ui/icons'
import { TONE_TEXT } from '@/components/mission/parts'
import type { Place } from '@/components/shell/place'
import type { Views } from '@/components/shell/placeView'
import { homeMissionFacts, missionFacts, signOf, signWords, type MissionFacts, type Sign } from '@/components/shell/sign'

/** A conversation's mission, if it is one: its project's missions when read, else Home's, every project's. */
export function missionOfPlace(p: Place, v: Views): MissionFacts | undefined {
  if (p.kind !== 'channel') return undefined
  const own = (v.missionsOf(p.project) ?? []).find((m) => m.session === p.session)
  if (own) return missionFacts(own)
  const home = v.home?.missions.find((m) => m.session === p.session)
  return home && homeMissionFacts(home)
}

/** A place's sign, from what the lists say of its conversation; nothing for a page that is not one. */
export function placeSign(p: Place, v: Views, { waiting, unseen }: { waiting: boolean; unseen: boolean }): { sign: Sign; mission?: MissionFacts } {
  const mission = missionOfPlace(p, v)
  const working = p.kind === 'channel' && v.talks.some((d) => d.session === p.session && d.state === 'working')
  return { sign: signOf({ waiting, working, unseen, mission }), mission }
}

/**
 * The sign as a 16 px mark, in the place of the icon it stands for: at work a thin accent ring turning slowly; a new
 * answer the accent dot; a mission at work its ring of tickets shipped, turning; at rest the same ring frozen in grey;
 * done the green check. Nothing for what waits on you (each place has its own: the tab's red dot, the row's count) nor
 * for a quiet conversation: its icon stays.
 */
export function SignMark({ sign, className }: { sign: Sign; className?: string }): React.JSX.Element | null {
  const label = signWords(sign)
  switch (sign.kind) {
    case 'working':
      return <ProgressRing value={0} total={0} tone="active" turning label={label} className={className} />
    case 'unseen':
      return (
        <span role="img" aria-label={label} data-sign="unseen" className={cn('grid size-4 shrink-0 place-items-center', className)}>
          <StateDot state="active" size="md" />
        </span>
      )
    case 'mission':
      if (sign.group === 'done') return <CheckCircleFill role="img" aria-label={label} data-sign="done" className={cn('size-4 shrink-0', TONE_TEXT.success, className)} />
      return <ProgressRing value={sign.shipped} total={sign.total} tone={sign.group === 'working' ? 'active' : 'default'} turning={sign.group === 'working'} label={label} className={className} />
    default:
      return null
  }
}

/** A mission's tickets shipped out of all, after its name (« 3/5 »), when it has some. */
export const missionCount = (m: MissionFacts | undefined): string => (m && m.total > 0 ? `${m.shipped}/${m.total}` : '')
