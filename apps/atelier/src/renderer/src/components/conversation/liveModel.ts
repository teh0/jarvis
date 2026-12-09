// What the live line at the end of my message says, read from the conversation's state: pure, so it is tested without a
// screen (live.tsx draws it).
import type { ChatState } from '../../../../shared/chat'
import { capitalize } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import type { Block } from './blocks'
import { agentWorking } from './agentModel'
import { callsOf } from './turnModel'

/** The line: its sentence, a detail after it (what runs in the background), since when (ms since the epoch, 0: unknown). */
export type Live = { kind: 'thinking' | 'background'; said: string; detail: string; since: number }

/**
 * What the thread does not already show of the work going on (Theo, 2026-12-04: Jarvis's face in a band under its own
 * message « fait doublon »): the turn at work says it itself (« Je travaille » and the action going on, turnWork.tsx), the
 * words being written show, an agent's row has its dots. Only two cases remain: nothing shows yet — « Je réfléchis »,
 * since your words —, or my turn is over and I wait on what I left running in the background. `voice`: a subagent's
 * thread, in its name, never its background. Null: nothing to say.
 */
export function liveOf(s: ChatState, blocks: readonly Block[], voice = ''): Live | null {
  if (!s.busy) {
    const n = voice ? 0 : s.background.length
    if (n === 0) return null
    return {
      kind: 'background',
      said: n === 1 ? t('conversation.working.background') : t('conversation.working.backgroundMany', { count: n }),
      detail: n === 1 ? s.background[0].description : '',
      since: Math.min(...s.background.map((b) => b.since)),
    }
  }
  // An action going on says itself on its line; between two, nothing shows I'm still at it but this line.
  const acting = blocks.some((b) => b.kind === 'work' && b.live && callsOf(b.items).some((c) => c.status === 'running'))
  if (s.streaming || acting || [...s.agents.values()].some(agentWorking)) return null
  const asked = s.items.findLast((x) => x.kind === 'you')?.at
  return { kind: 'thinking', said: voice ? capitalize(t('conversation.typing.one', { names: voice })) : t('conversation.working.thinking'), detail: '', since: asked ? Date.parse(asked) : 0 }
}
