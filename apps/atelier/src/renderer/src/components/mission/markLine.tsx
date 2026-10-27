import { shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import type { FeedMark } from '../../ChatThread'
import type { MissionView } from '../../../../shared/entities'
import { foldSteps, missionMarks, type MissionMark, type StepMark } from './marks'
import { stepWord, ticketWord } from './parts'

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

/** A ticket's steps launched one after the other, in one line: « LAR-5 · plan → code → relecture · its title », the span of hours. */
function StepsLine({ run, projectName, onOpen }: { run: StepMark[]; projectName: string; onOpen: (id: string) => void }): React.JSX.Element {
  const ticket = run[0].ticket
  const from = HOUR.format(new Date(run[0].at))
  const to = HOUR.format(new Date(run[run.length - 1].at))
  return (
    <div className="flex min-h-6 items-center gap-3 pr-4 pl-[72px] text-small text-[var(--shell-card-meta)]">
      <i aria-hidden className="-ml-[18px] block size-1.5 shrink-0 rounded-full" style={{ background: 'var(--shell-card-line-strong)' }} />
      <span className="min-w-0 truncate">
        <button type="button" onClick={() => onOpen(ticket.id)} className="font-mono text-[var(--reading-foreground)] hover:underline">
          {shortId(projectName, ticket.number)}
        </button>
        {' · '}
        {run.map((x) => stepWord(x.step)).join(' → ')}
        <span className="text-[var(--reading-foreground)]"> · {ticket.title}</span>
      </span>
      <span className="shrink-0 tabular-nums">{from === to ? from : `${from}–${to}`}</span>
    </div>
  )
}

/**
 * A moment of the mission in one line of meta ink, under the messages' column: a small dot (amber when it waits on
 * you, green when shipped), the words with the ticket's id a link to it, its title, the hour.
 */
function MarkLine({ mark, projectName, onOpen }: { mark: MissionMark; projectName: string; onOpen: (id: string) => void }): React.JSX.Element {
  const ticket = 'ticket' in mark ? mark.ticket : null
  const id = ticket ? shortId(projectName, ticket.number) : ''
  const words =
    mark.kind === 'go' ? t('missionSalon.mark.go')
    : mark.kind === 'done' ? t('missionSalon.mark.done')
    : mark.kind === 'step' ? t('missionSalon.mark.step', { id, step: stepWord(mark.step) })
    : mark.kind === 'waiting' && ticket ? t('missionSalon.mark.waiting', { id, what: ticketWord(ticket).toLowerCase() })
    : t(`missionSalon.mark.${mark.kind}`, { id })
  const dot = mark.kind === 'waiting' ? 'var(--state-attention)' : mark.kind === 'shipped' || mark.kind === 'done' ? 'var(--state-success)' : 'var(--shell-card-line-strong)'
  // The id inside the words, a link to the ticket.
  const [before, after] = id ? words.split(id) : [words, undefined]
  return (
    <div className="flex min-h-6 items-center gap-3 pr-4 pl-[72px] text-small text-[var(--shell-card-meta)]">
      <i aria-hidden className="-ml-[18px] block size-1.5 shrink-0 rounded-full" style={{ background: dot }} />
      <span className="min-w-0 truncate">
        {before}
        {ticket && after !== undefined && (
          <>
            <button type="button" onClick={() => onOpen(ticket.id)} className="font-mono text-[var(--reading-foreground)] hover:underline">
              {id}
            </button>
            {after}
          </>
        )}
        {ticket && <span className="text-[var(--reading-foreground)]"> · {ticket.title}</span>}
      </span>
      <span className="shrink-0 tabular-nums">{HOUR.format(new Date(mark.at))}</span>
    </div>
  )
}
