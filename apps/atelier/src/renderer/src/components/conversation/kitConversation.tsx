// The kit's conversation: every block the thread draws, with the real components, on the sample (kitSample.ts).
import { useState } from 'react'
import { t } from '../../../../shared/i18n'
import { SectionHeader } from '@/components/ui/section-header'
import { sampleMission } from '@/components/mission/missionSample'
import { Stream } from '@/components/conversation/stream'
import { COLUMN, INDENT, MissionOf, useLinks, type Ctx } from '@/components/conversation/blocks'
import { BackToPresent, Older } from '@/components/conversation/older'
import { kitConversation, KIT_CWD } from '@/components/conversation/kitSample'
import { McpAlertLine } from '@/components/conversation/mcpAlerts'
import { SecretForm } from '@/components/question/secretRequests'
import { LoginCard } from '@/components/question/mcpLoginRequests'

/**
 * The thread on the sample day, then what stands at its foot: each block as a conversation draws it, the cards reading
 * the four public PRs live (`gh pr view`), the tickets on the sample mission's map; at its foot a secret asked, a
 * sign-in asked, two servers in trouble.
 */
export function KitConversation(): React.JSX.Element {
  const [s] = useState(kitConversation)
  const [mission] = useState(() => sampleMission().mission)
  const links = useLinks(() => undefined)
  const ctx: Ctx = { cwd: KIT_CWD, links, chatKey: '', project: '' }
  const unread = s.items.find((i) => i.kind === 'ai')?.id ?? ''
  return (
    <>
      <SectionHeader>{t('kit.conversation')}</SectionHeader>
      <div data-kit-conversation className="relative max-w-3xl rounded-card border border-subtle bg-base-lower">
        <MissionOf.Provider value={mission}>
          <div className={COLUMN}>
            <Older />
            <Stream s={s} known={new Set(s.items.map((i) => i.id))} ctx={ctx} unread={unread} />
          </div>
        </MissionOf.Provider>
        <div className="h-16" />
        <BackToPresent fresh onClick={() => undefined} />
      </div>
      <SectionHeader>{t('kit.conversationEnd')}</SectionHeader>
      <div data-kit-conversation-end className={`flex max-w-3xl flex-col gap-3 rounded-card border border-subtle bg-base-lower py-4 ${INDENT}`}>
        <SecretForm request={{ name: 'STRIPE_SECRET_KEY', why: t('kit.chat.secretWhy'), inEnv: ['.env.local'], scope: 'project', project: KIT_CWD }} onAnswer={() => undefined} onFromEnv={() => undefined} />
        <LoginCard ask={{ id: 0, project: KIT_CWD, folder: '', session: '', name: 'linear', label: 'Linear', created_at: '' }} />
        <McpAlertLine alert={{ server: 'figma', cause: 'refused' }} project={KIT_CWD} chatKey="" onIgnore={() => undefined} />
        <McpAlertLine alert={{ server: 'sentry', cause: 'failed' }} project={KIT_CWD} chatKey="" onIgnore={() => undefined} />
      </div>
    </>
  )
}
