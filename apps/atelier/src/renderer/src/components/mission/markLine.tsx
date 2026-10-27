import { cn } from 'cn'
import { shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import type { FeedMark } from '@/components/conversation/blocks'
import type { MissionView } from '../../../../shared/entities'
import { foldSteps, missionMarks, type MissionMark, type StepMark } from './marks'
import { stepWord, ticketWord } from './parts'
import { StateDot } from '@/components/ui/state-dot'
import { Button } from '@/components/ui/button'

const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

/**
 * What the mission's tickets did, set in its conversation at their time (marks.ts): one quiet line each, as Discord's
 * system messages. A ticket written is already carded by the conversation (its mission_ticket call): only what came
 * after is told.
 */
export function missionFeedMarks(m: MissionView, projectName: string, onOpen: (id: string) => void): FeedMark[] {
  return foldSteps(missionMarks(m).filter((x) => x.kind !== 'created')).map((run) =>
    run.length === 1
      ? { id: run[0].id, at: run[0].at, node: <MarkLine mark={run[0]} projectName={projectName} onOpen={onOpen} /> }
      : { id: run[0].id, at: run[0].at, node: <StepsLine run={run as StepMark[]} projectName={projectName} onOpen={onOpen} /> },
  )
}

/** A ticket's steps launched one after the other, in one line: 'LAR-5 · plan → code → review · its title', the span of hours. */
function StepsLine({ run, projectName, onOpen }: { run: StepMark[]; projectName: string; onOpen: (id: string) => void }): React.JSX.Element {
  const ticket = run[0].ticket
  const from = HOUR.format(new Date(run[0].at))
  const to = HOUR.format(new Date(run[run.length - 1].at))
  return (
    <div className="flex min-h-6 items-center gap-3 pr-4 pl-[72px] text-small text-subtle">
      <StateDot state="neutral" className="-ml-[18px]" />
      <span className="min-w-0 truncate">
        <Button variant="link" size="inline" type="button" onClick={() => onOpen(ticket.id)} className="font-mono text-default hover:underline">
          {shortId(projectName, ticket.number)}
        </Button>
        {' · '}
        {run.map((x) => stepWord(x.step)).join(' → ')}
        <span className="text-default"> · {ticket.title}</span>
      </span>
      <span className="shrink-0 tabular-nums">{from === to ? from : `${from}–${to}`}</span>
    </div>
  )
}

/**
 * A moment of the mission in one line of meta ink, under the messages' column: a small dot (amber when it waits on
 * you, green when shipped), the words with the ticket's id a link to it, its title, the hour. `compact`, in the journal:
 * the hour first, the dot in an agent's face's place, no indent.
 */
export function MarkLine({ mark, projectName, onOpen, compact = false }: { mark: MissionMark; projectName: string; onOpen: (id: string) => void; compact?: boolean }): React.JSX.Element {
  const ticket = 'ticket' in mark ? mark.ticket : null
  const id = ticket ? shortId(projectName, ticket.number) : ''
  const words =
    mark.kind === 'go' ? t('missionChannel.mark.go')
    : mark.kind === 'done' ? t('missionChannel.mark.done')
    : mark.kind === 'step' ? t('missionChannel.mark.step', { id, step: stepWord(mark.step) })
    : mark.kind === 'waiting' && ticket ? t('missionChannel.mark.waiting', { id, what: ticketWord(ticket).toLowerCase() })
    : t(`missionChannel.mark.${mark.kind}`, { id })
  const dot = mark.kind === 'waiting' ? 'attention' : mark.kind === 'shipped' || mark.kind === 'done' ? 'success' : 'neutral'
  // The id inside the words, a link to the ticket.
  const [before, after] = id ? words.split(id) : [words, undefined]
  const hour = HOUR.format(new Date(mark.at))
  return (
    <div className={cn('flex min-h-6 items-center text-small text-subtle', compact ? 'gap-2 px-2' : 'gap-3 pr-4 pl-[72px]')}>
      {compact && <span className="w-10 shrink-0 text-faint tabular-nums">{hour}</span>}
      {compact ? <span className="grid size-5 shrink-0 place-items-center"><StateDot state={dot} /></span> : <StateDot state={dot} className="-ml-[18px]" />}
      <span className="min-w-0 truncate">
        {before}
        {ticket && after !== undefined && (
          <>
            <Button variant="link" size="inline" type="button" onClick={() => onOpen(ticket.id)} className="font-mono text-default hover:underline">
              {id}
            </Button>
            {after}
          </>
        )}
        {ticket && <span className="text-default"> · {ticket.title}</span>}
      </span>
      {!compact && <span className="shrink-0 tabular-nums">{hour}</span>}
    </div>
  )
}
