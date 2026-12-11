// The agents at work, just above the box: wherever their rows lie up the thread, they are in sight at its foot.
import { useEffect, useRef, useState } from 'react'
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
 * An agent whose row is in sight up the thread is not repeated here (Theo, 2026-12-09: the same line twice, « encore une
 * belle confusion »): the band holds only those out of sight.
 */
export function AgentsAtWork({ s, ctx }: { s: ChatState; ctx: Ctx }): React.JSX.Element {
  const band = useRef<HTMLDivElement>(null)
  const inSight = useRowsInSight(workingAgents(s).map((a) => a.call.id), band)
  const working = workingAgents(s).filter((a) => !inSight.has(a.call.id))
  // Closing, the last rows stay while the height folds: they don't vanish before it.
  const last = useRef<AgentItem[]>([])
  if (working.length > 0) last.current = working
  const shown = working.length > 0 ? working : last.current
  const more = shown.length - AT_WORK_SHOWN
  return (
    <div
      ref={band}
      data-agents-at-work={working.length > 0 ? '' : undefined}
      aria-label={t('conversation.atWork.label')}
      role="region"
      className={cn('grid shrink-0 transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none', working.length > 0 ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}
    >
      <div className="min-h-0 overflow-hidden">
        <div className={cn('flex flex-col border-t border-subtle pt-1 pb-1.5', INDENT)} inert={working.length === 0}>
          {shown.slice(0, AT_WORK_SHOWN).map((a) => (
            <AgentLine key={a.id} item={a} ctx={ctx} compact />
          ))}
          {more > 0 && <p className="flex h-6 items-center text-xs text-muted">{t('conversation.atWork.more', { count: more })}</p>}
        </div>
      </div>
    </div>
  )
}

/** Which of these agents' rows in the thread (`data-live`, AgentLine) are on screen now: watched as the thread scrolls. */
function useRowsInSight(ids: string[], band: React.RefObject<HTMLElement | null>): Set<string> {
  const [seen, setSeen] = useState<Set<string>>(() => new Set())
  const key = ids.join('\n')
  useEffect(() => {
    if (!key || typeof IntersectionObserver === 'undefined') return setSeen((x) => (x.size ? new Set() : x))
    const shown = new Set<string>()
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = (e.target as HTMLElement).dataset.live ?? ''
        if (e.isIntersecting) shown.add(id)
        else shown.delete(id)
      }
      setSeen(new Set(shown))
    })
    for (const id of key.split('\n'))
      for (const el of document.querySelectorAll<HTMLElement>(`[data-live="${CSS.escape(id)}"]`)) if (!band.current?.contains(el)) io.observe(el)
    return () => io.disconnect()
  }, [key, band])
  return seen
}
