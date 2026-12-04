// The live line at the end of my message: Discord's « is typing », in the thread, never a band of its own.
import { formatDuration } from '../../../../shared/format'
import { useNow } from '@/lib/useNow'
import { TypingDots } from '@/components/conversation/agents'
import type { Live } from '@/components/conversation/liveModel'

/** Since when, ticking each second: '' under a second or when unknown. */
export function useSince(since: number, on = true): string {
  const now = useNow(on && since > 0)
  return since > 0 && now - since >= 1000 ? formatDuration(now - since) : ''
}

/**
 * A quiet line in my message's body (Theo, 2026-12-04: « juste afficher Jarvis en train d'écrire dans la conv avec les
 * infos en description »): the typing dots, the sentence, what it waits on, how long — muted, no face of its own: it sits
 * under my last words, or opens my message's head when you spoke last.
 */
export function LiveLine({ live }: { live: Live }): React.JSX.Element {
  const elapsed = useSince(live.since)
  return (
    <p data-live-line className="flex h-7 min-w-0 items-center gap-2 text-sm text-muted" role="status">
      <TypingDots className="scale-80 text-faint" />
      <span className="min-w-0 truncate">
        {[live.said, live.detail, elapsed].filter(Boolean).join(' · ')}
      </span>
    </p>
  )
}
