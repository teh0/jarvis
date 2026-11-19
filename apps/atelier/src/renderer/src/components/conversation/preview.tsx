// A conversation drawn from sample items, for the sample mission channel.
import { useLayoutEffect, useRef } from 'react'
import { t } from '../../../../shared/i18n'
import { DropOverlay } from '@/components/ui/drop-overlay'
import type { Ask } from '../../../../shared/entities'
import type { ChatState } from '../../../../shared/chat'
import QuestionCard from '@/components/question/card'
import { COLUMN, type FeedMark, INDENT, type Ctx, useLinks } from '@/components/conversation/blocks'
import { WorkingLine } from '@/components/conversation/working'
import { Stream } from '@/components/conversation/stream'
import { BackToPresent } from '@/components/conversation/older'
import { Composer, Wizz } from '@/components/conversation/composer'
import { Waiting } from '@/components/conversation/waiting'

/**
 * The conversation on a state given to it, nothing live behind: a sample mission shows it. Its
 * question answers through `onReply`; its composer sends nowhere, unless `onSend` takes what is written and the
 * files joined (by its « + » or dropped on the pane), or answers the question waiting.
 */
export function ConversationPreview({
  s,
  ask = null,
  answered,
  cwd = '',
  header,
  footer,
  onReply,
  onSend,
  hover = false,
  unseen = false,
  atTop = false,
  marks = [],
  body,
}: {
  s: ChatState
  ask?: Ask | null
  /** answers already given in the round shown */
  answered?: Record<number, string>
  cwd?: string
  /** when the turn began, for the live line */
  since?: number | null
  header?: React.ReactNode
  footer?: React.ReactNode
  onReply?: (text: string) => void
  /** what is written, files joined (`withFiles`): the composer and a drop on the pane send it here */
  onSend?: (text: string) => void
  /** as under the pointer: the action row of each message shown */
  hover?: boolean
  /** the 'new messages' pill shown */
  unseen?: boolean
  /** opened at its top, not its end */
  atTop?: boolean
  /** what happened beside the words (FeedMark) */
  marks?: FeedMark[]
  /** in the stream's place, another drawing of the same conversation (the team view) */
  body?: React.ReactNode
}): React.JSX.Element {
  const links = useLinks(() => undefined)
  const ctx: Ctx = { cwd, links, chatKey: '', project: '' }
  const scroller = useRef<HTMLDivElement>(null)
  const attach = useRef<((files: File[]) => void) | null>(null)
  useLayoutEffect(() => {
    if (scroller.current && !atTop) scroller.current.scrollTop = scroller.current.scrollHeight
  }, [atTop])
  const pane = (
    <div data-thread className="relative flex h-full min-h-0 flex-col">
      {header}
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto">
        <div className={COLUMN} data-hover={hover ? '' : undefined}>
          {body ?? <Stream s={s} known={new Set(s.items.map((i) => i.id))} ctx={ctx} marks={marks} />}
          {ask && (
            <div className={INDENT}>
              <QuestionCard key={ask.qid} ask={ask} folderId="" onReply={onReply} answered={answered} window={false} />
            </div>
          )}
        </div>
      </div>
      {unseen && <BackToPresent fresh onClick={() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })} />}
      <WorkingLine s={s} cwd={cwd} hidden={!!ask} scroller={scroller} />
      <Waiting s={s} />
      <Composer
        draftKey="preview:"
        busy={s.busy}
        onSend={(text) => (ask ? onReply : onSend)?.(text)}
        onStop={() => undefined}
        asking={ask !== null}
        extra={<Wizz chatKey="" />}
        tools={footer}
        attach={onSend ? attach : undefined}
      />
    </div>
  )
  if (!onSend) return pane
  return (
    <DropOverlay onFiles={(files) => attach.current?.(files)} title={t('conversation.drop.title')} hint={t('conversation.drop.toAny')} note={t('conversation.drop.types')} className="h-full min-h-0">
      {pane}
    </DropOverlay>
  )
}
