import { useState } from 'react'
import { t } from '../../../../shared/i18n'
import { ConversationPreview, type FeedMark } from '../../ChatThread'
import { sampleMission } from '@/components/design/missionSample'
import { sampleConversation } from '@/components/design/conversationSample'
import { MissionPageA } from './pageA'
import { MissionSalonB } from './salonB'
import { SHOW_SWITCHER, useMissionVariant, VariantSwitcher } from './variant'
import type { MissionSalonProps } from './parts'

/** A mission's salon in the version chosen, the switcher over it while both are compared. */
export function MissionSalon(props: MissionSalonProps): React.JSX.Element {
  const [variant, setVariant] = useMissionVariant()
  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {variant === 'a' ? <MissionPageA {...props} /> : <MissionSalonB {...props} />}
      {SHOW_SWITCHER && <VariantSwitcher value={variant} onChange={setVariant} />}
    </div>
  )
}

/**
 * The System page's mission (missionSample.ts: five tickets, one in each state, agents at work) in the salon, for the
 * comparison without a real session (Theo, 2026-10-27: « dans ta démo il faudrait mettre plusieurs tickets »). Its
 * conversation is the sample's, its box sends nowhere.
 */
export function MissionSampleSalon(): React.JSX.Element {
  const [sample] = useState(sampleMission)
  const [talk] = useState(sampleConversation)
  return (
    <MissionSalon
      mission={sample.mission}
      projectName={sample.ctx.projectName}
      asking={false}
      diff={{ plus: 124, minus: 9 }}
      ctx={{ ...sample.ctx, say: () => undefined }}
      events={sample.events}
      conversation={(marks: FeedMark[] = []) => (
        <div id="mission-conversation" className="relative h-full min-h-0" aria-label={t('missionSalon.sample')}>
          <ConversationPreview s={talk.working} since={talk.since} cwd={talk.cwd} marks={marks} />
        </div>
      )}
    />
  )
}
