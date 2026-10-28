import { useState } from 'react'
import { t } from '../../../../shared/i18n'
import { ConversationPreview } from '@/components/conversation/preview'
import type { FeedMark } from '@/components/conversation/blocks'
import { sampleMission } from '@/components/mission/missionSample'
import { sampleConversation } from '@/components/mission/conversationSample'
import { MissionPage } from './page'
import { TeamPreview } from './teamViewPrototype'
import type { MissionChannelProps } from './parts'

/** A mission's channel: its page (page.tsx), the version Theo chose on 2026-10-27. */
export function MissionChannel(props: MissionChannelProps): React.JSX.Element {
  return <MissionPage {...props} />
}

/** Whether the sample mission is listed in a project's column: never in a built Jarvis. */
export const SHOW_SAMPLE = !import.meta.env.PROD

/**
 * The sample mission (missionSample.ts: five tickets, one in each state, agents at work) in the channel, to see
 * every state of a ticket without a real session (Theo, 2026-10-27: the demo needs several tickets). Its
 * conversation is the sample's (conversationSample.ts, the same day run for run), its box sends nowhere; in development,
 * its head switches it to the team view (prototype).
 */
export function MissionSampleChannel(): React.JSX.Element {
  const [sample] = useState(sampleMission)
  const [talk] = useState(() => sampleConversation(sample.mission))
  const cwd = sample.ctx.cwd
  return (
    <MissionChannel
      mission={sample.mission}
      projectName={sample.ctx.projectName}
      asking
      diff={{ plus: 124, minus: 9 }}
      ctx={{ ...sample.ctx, say: () => undefined, releases: sample.releases }}
      events={sample.events}
      conversation={(marks: FeedMark[] = []) => (
        <div id="mission-conversation" className="relative h-full min-h-0" aria-label={t('missionChannel.sample')}>
          <ConversationPreview s={talk.s} ask={talk.ask} cwd={cwd} marks={marks} />
        </div>
      )}
      team={() => (
        <div id="mission-conversation" className="relative h-full min-h-0" aria-label={t('missionChannel.sample')}>
          <TeamPreview s={talk.s} mission={sample.mission} ask={talk.ask} asking cwd={cwd} />
        </div>
      )}
    />
  )
}
