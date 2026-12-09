// The agents at work, just above the box: wherever their rows lie up the thread, they are in sight at its foot.
import { useRef } from 'react'
import { cn } from 'cn'
import type { ChatState } from '../../../../shared/chat'
import { t } from '../../../../shared/i18n'
import { INDENT, type Ctx } from '@/components/conversation/blocks'
import { AgentLine } from '@/components/conversation/agents'
import { workingAgents, type AgentItem } from '@/components/conversation/teamModel'

/** Rows shown at most; the others said in one « +N agents ». */
export const AT_WORK_SHOWN = 3

/**
 * The subagents at work, at the thread's foot (Theo, 2026-12-04: « les agents en cours ne semblent pas être affichés…
 * réserver un encart en bas du chat, un peu comme sur Claude Code »): an agent sent in the background sits far up the
 * thread. Each one as its row in the thread (AgentLine: its face, its role, its task, what it does, how long; a click
 * opens its thread), three at most and « +2 agents ». Never Jarvis itself — its own line is at the end of its message.
 * It opens and closes by its height, the box sliding, never jumping (at once under reduced motion); nothing at rest.
 */
export function AgentsAtWork({ s, ctx }: { s: ChatState; ctx: Ctx }): React.JSX.Element {
  const working = workingAgents(s)
  // Closing, the last rows stay while the height folds: they don't vanish before it.
  const last = useRef<AgentItem[]>([])
  if (working.length > 0) last.current = working
  const shown = working.length > 0 ? working : last.current
  const more = shown.length - AT_WORK_SHOWN
  return (
    <div
      data-agents-at-work={working.length > 0 ? '' : undefined}
      aria-label={t('conversation.atWork.label')}
      role="region"
      className={cn('grid shrink-0 transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none', working.length > 0 ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}
    >
      <div className="min-h-0 overflow-hidden">
        <div className={cn('flex flex-col border-t border-subtle pt-1 pb-1.5', INDENT)} inert={working.length === 0}>
          {shown.slice(0, AT_WORK_SHOWN).map((a) => (
            <AgentLine key={a.id} item={a} ctx={ctx} />
          ))}
          {more > 0 && <p className="flex h-6 items-center text-xs text-muted">{t('conversation.atWork.more', { count: more })}</p>}
        </div>
      </div>
    </div>
  )
}
