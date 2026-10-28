import type { TrailEvent } from '../../../../shared/trail'
import type { MissionView } from '../../../../shared/entities'
import type { Activity } from '@/components/mission/header'
import MissionReleases from './releases'
import type { Ctx } from '@/components/mission/types'
import { AgentsLive } from '@/components/mission/agentsLive'
import { LiveFiles } from '@/components/mission/liveFiles'
import { NoteTimeline } from '@/components/mission/notes'

/**
 * The mission's box, to write what doesn't go: the one on screen (the shell has a single mission channel at a time).
 */
export function focusMissionComposer(): void {
  document.querySelector<HTMLTextAreaElement>('#mission-conversation textarea')?.focus()
}

/**
 * One of a mission's views, beside its conversation in its window (MissionExplorer): its releases, its internal note
 * (the decisions and what the tickets taught), the feed of its agents at work, the files they write.
 */
export function MissionDashboard({
  mission: m,
  view,
  asking = false,
  ctx,
  agentFocus = null,
  events = [],
}: {
  mission: MissionView
  view: Exclude<Activity, 'tickets'>
  asking?: boolean
  ctx: Ctx
  /** an agent asked for from the conversation: the 'Live' view comes forward on it */
  agentFocus?: { id: string; n: number } | null
  /** the hooks' trail of the mission's conversation: its live feed */
  events?: TrailEvent[]
}): React.JSX.Element {
  return (
    <div className="h-full min-h-0">
      {view === 'note' ? (
        <div className="h-full overflow-y-auto">
          <NoteTimeline mission={m} projectName={ctx.projectName} />
        </div>
      ) : view === 'releases' ? (
        <div className="h-full overflow-y-auto">
          <MissionReleases mission={m} ctx={ctx} asking={asking} />
        </div>
      ) : view === 'feed' ? (
        <AgentsLive mission={m} ctx={ctx} events={events} focus={agentFocus} />
      ) : (
        <LiveFiles mission={m} events={events} cwd={ctx.cwd} />
      )}
    </div>
  )
}
