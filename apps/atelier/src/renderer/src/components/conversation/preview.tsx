// A conversation drawn from sample items, for the sample mission channel.
import { useLayoutEffect, useRef } from 'react'
import type { Ask } from '../../../../shared/entities'
import type { ChatState } from '../../../../shared/chat'
import QuestionCard from '@/components/question/card'
import { COLUMN, type FeedMark, INDENT, type Ctx, useLinks } from '@/components/conversation/blocks'
import { TypingLine } from '@/components/conversation/agents'
import { BackToPresent, Stream } from '@/components/conversation/stream'
import { Composer, Wizz } from '@/components/conversation/composer'

/**
 * The conversation on a state given to it, nothing live behind: a sample mission shows it. Its
 * composer sends nowhere, its question answers through `onReply`.
 */
export function ConversationPreview({
  s,
  ask = null,
  answered,
  cwd = '',
  header,
  footer,
  onReply,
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
  /** as under the pointer: the action row of each message shown */
  hover?: boolean
  /** the 'new messages' pill shown */
  unseen?: boolean
  /** opened at its top, not its end */
  atTop?: boolean
  /** what happened beside the words (FeedMark) */
  marks?: FeedMark[]
  /** in the stream's place, another drawing of the same conversation (the team view, a prototype) */
  body?: React.ReactNode
}): React.JSX.Element {
  const links = useLinks(() => undefined)
  const ctx: Ctx = { cwd, links, chatKey: '', project: '' }
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (scroller.current && !atTop) scroller.current.scrollTop = scroller.current.scrollHeight
  }, [atTop])
  return (
    <div data-thread className="relative flex h-full min-h-0 flex-col">
      {header}
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto">
        <div className={COLUMN} data-hover={hover ? '' : undefined}>
          {body ?? <Stream s={s} known={new Set(s.items.map((i) => i.id))} ctx={ctx} marks={marks} />}
          {ask && (
            <div className={INDENT}>
              <QuestionCard key={ask.qid} ask={ask} folderId="" onReply={onReply} answered={answered} from="Basta" window={false} />
            </div>
          )}
        </div>
      </div>
      {unseen && <BackToPresent fresh onClick={() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })} />}
      <TypingLine s={s} hidden={!!ask} />
      <Composer draftKey="preview:" busy={s.busy} onSend={() => undefined} onStop={() => undefined} asking={ask !== null} extra={<Wizz chatKey="" />} tools={footer} />
    </div>
  )
}
