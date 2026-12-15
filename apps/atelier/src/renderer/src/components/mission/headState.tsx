import { useState } from 'react'
import { cn } from 'cn'
import type { MissionView } from '../../../../shared/entities'
import { ticketsAsking } from '../../../../shared/asks'
import { missionTicketTag } from '../../../../shared/missionNumber'
import { t, type MessageKey } from '../../../../shared/i18n'
import { ArrowRight } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { ProgressRing } from '@/components/ui/progress'
import { StateDot, type DotState } from '@/components/ui/state-dot'
import { missionState, missionStatus } from './header'

/** What a ticket waiting on you asks, as the verb that does it: your test, your yes, your answer. */
const VERB: Record<string, MessageKey> = { test: 'overview.go.demo', release: 'overview.go.release', question: 'overview.go.question' }

/**
 * Where the mission stands, in its head (Theo, 2026-11-18: what waits on you first and prominent): its tickets shipped
 * in a ring sliding on to its new share when one ships, then its state in a word beside one dot — amber only when
 * something waits on you, the one colour of the head. Waiting, the verb that answers comes with it, the first ticket's
 * tag and title on it: a click opens that ticket where it is answered (`onTicket`), or, for the brain's own question,
 * the conversation's box (`onAnswer`). It slides in when it arrives while you look.
 */
export function HeadState({ mission: m, asking, onTicket, onAnswer }: { mission: MissionView; asking: boolean; onTicket: (id: string) => void; onAnswer: () => void }): React.JSX.Element {
  const kept = m.tickets.filter((x) => x.status !== 'dropped')
  const shipped = kept.filter((x) => x.status === 'shipped').length
  const state = missionState(m, asking)
  const status = missionStatus(m, asking)
  const dot: DotState = status === 'attention' ? 'attention' : status === 'active' || m.status === 'running' ? 'active' : status === 'done' ? 'success' : 'neutral'
  const first = ticketsAsking(m)[0]
  // Already there when the page opened: no slide; arriving later, it slides in.
  const [seen] = useState(state.attention)
  return (
    <span className="flex min-w-0 shrink items-center gap-3 overflow-hidden">
      {kept.length > 0 && (
        <span className="flex shrink-0 items-center gap-1.5" title={t('shell.recap.mission.progress', { shipped, total: kept.length })}>
          <ProgressRing value={shipped} total={kept.length} tone={shipped === kept.length ? 'success' : 'default'} className="[&_.ring-share]:duration-700" />
          <span className="font-mono text-xs text-muted tabular-nums @max-3xl:hidden">{t('mission.shipped', { shipped, total: kept.length })}</span>
        </span>
      )}
      <span key={state.word} className="anim-fade flex shrink-0 items-center gap-1.5 text-sm @min-4xl:min-w-0 @min-4xl:shrink">
        <StateDot state={dot} size="md" />
        <span className="min-w-0 truncate font-medium text-default @max-4xl:hidden">{state.word}</span>
      </span>
      {state.attention && (first || asking) && (
        <Button
          variant="secondary"
          size="sm"
          type="button"
          onClick={() => (first ? onTicket(first.id) : onAnswer())}
          className={cn('group/call min-w-0 shrink justify-start gap-2 overflow-hidden', !seen && 'anim-arrive')}
        >
          {first ? (
            <>
              <span className="shrink-0">{t(VERB[first.wait_kind || 'question'] ?? 'overview.go.question')}</span>
              <span className="shrink-0 font-mono text-xs font-normal text-muted">{missionTicketTag(m, first.id)}</span>
              <span className="min-w-0 truncate font-normal text-muted">{first.title}</span>
            </>
          ) : (
            <span className="shrink-0">{t('overview.go.question')}</span>
          )}
          <ArrowRight className="size-3.5 shrink-0 transition-transform duration-200 group-hover/call:translate-x-0.5" aria-hidden />
        </Button>
      )}
    </span>
  )
}
