// The kit's line above the box: the conversation at work, played by the chat's own reducer, in a thread that scrolls.
import { useState } from 'react'
import { chatOf, type ChatRecord, type ChatState } from '../../../../shared/chat'
import { t } from '../../../../shared/i18n'
import { SectionHeader } from '@/components/ui/section-header'
import { Tabs } from '@/components/ui/tabs'
import { ConversationPreview } from '@/components/conversation/preview'
import { KIT_CWD } from '@/components/conversation/kitSample'

type State = 'agent' | 'agents' | 'read' | 'thinking'
const STATES: State[] = ['agent', 'agents', 'read', 'thinking']

/**
 * A turn at work, from records in a session's shape: your words, my answer, then what runs — one agent sent 41 s ago,
 * three agents, a file being read, or nothing yet (a thought). No session behind it: nothing ever finishes.
 */
function atWork(state: State): ChatState {
  const now = Date.now()
  const ago = (s: number): string => new Date(now - s * 1000).toISOString()
  let n = 0
  const uuid = (): string => `kit-work-${++n}`
  const call = (id: string, name: string, input: Record<string, unknown>, at: string): ChatRecord => ({ type: 'assistant', uuid: uuid(), timestamp: at, message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } })
  const agent = (id: string, type: string, task: string, seconds: number): ChatRecord => call(id, 'Agent', { subagent_type: type, description: task, prompt: '' }, ago(seconds))
  const records: ChatRecord[] = [
    { type: 'user', uuid: uuid(), timestamp: ago(140), message: { role: 'user', content: t('kit.chat.you') } },
    { type: 'assistant', uuid: uuid(), timestamp: ago(130), message: { role: 'assistant', content: [{ type: 'text', text: t('kit.chat.prose') }] } },
    ...(state === 'agent' ? [agent('w1', 'jarvis:investigator', t('kit.chat.mapTask'), 41)] : []),
    ...(state === 'agents' ? [agent('w1', 'jarvis:implementer', t('kit.chat.screensTask'), 95), agent('w2', 'general-purpose', t('kit.chat.testsTask'), 80), agent('w3', 'general-purpose', t('kit.chat.iconsTask'), 62)] : []),
    ...(state === 'read' ? [call('w1', 'Read', { file_path: `${KIT_CWD}/src/payments/checkout.ts` }, ago(4))] : []),
  ]
  return { ...chatOf(records), busy: true }
}

/** The line above the box on each state, in a short thread: its rows in view, it says nothing of them; scrolled up, it reminds of them. */
export function KitWorking(): React.JSX.Element {
  const [state, setState] = useState<State>('agent')
  const [s, setS] = useState(() => atWork('agent'))
  const choose = (next: State): void => {
    setState(next)
    setS(atWork(next))
  }
  return (
    <>
      <SectionHeader>{t('kit.working')}</SectionHeader>
      <Tabs tabs={STATES.map((id) => ({ id, name: t(`kit.workingStates.${id}`) }))} value={state} onChange={choose} label={t('kit.working')} role="radio" />
      <div data-kit-working className="h-115 max-w-3xl overflow-hidden rounded-card border border-subtle bg-base-lower">
        <ConversationPreview key={state} s={s} cwd={KIT_CWD} />
      </div>
    </>
  )
}
