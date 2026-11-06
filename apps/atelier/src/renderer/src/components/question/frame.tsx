// The pieces every question card shares: its frame, its head, the mark of an option.
import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Inline, splitContext, splitQuestion, type AskQuestion } from '@/components/question/ask'
import { Prose } from '@/components/content/prose'
import { Button } from '@/components/ui/button'
import { cardClass } from '@/components/ui/card'
import { Check, ChevronRight } from '@/components/ui/icons'

/** The question's frame in the stream: the kit's top card with a hairline, breathing to a faint amber while it waits. */
export function QuestionFrame({ waiting, children }: { waiting: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <section
      data-question
      className={cn(
        cardClass('top'),
        'mt-3 flex w-full max-w-thread min-w-0 flex-col gap-4 overflow-hidden border border-subtle p-4',
        // Waiting on you, it stands out in the conversation itself — no window over it (Theo, 2026-11-06: « la popup devient
        // intempestive, il suffit de plus mettre en valeur le bloc dans le chat ») —: the amber of what waits, on the raised ground.
        waiting && 'border-warning/50 bg-surface-high shadow-md',
      )}
    >
      {children}
    </section>
  )
}

/**
 * The question, why I ask, the rest behind 'Read the details' (Theo, 2026-10-26: the explanation used to be collapsed
 * and one could click to expand it): never a wall of text. In the window, the question in large type.
 */
export function Head({ q, size, muted = false }: { q: AskQuestion; size: 'window' | 'card' | 'answered'; muted?: boolean }): React.JSX.Element {
  const { question, context } = splitQuestion(q)
  const lead = q.lead?.trim() || splitContext(context).lead
  const rest = q.lead?.trim() ? context : splitContext(context).rest
  const [detail, setDetail] = useState(false)
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span
        className={cn(
          size === 'window' ? 'heading-lg' : 'heading-md',
          muted ? 'text-default' : 'text-default',
        )}
      >
        <Inline text={question} />
      </span>
      {lead && <Prose text={detail && rest ? `${lead}\n\n${rest}` : lead} className="text-sm text-subtle" />}
      {rest && (
        <Button variant="quiet" size="xs" type="button" onClick={() => setDetail((d) => !d)} className="-ml-1 w-fit gap-1 px-1.5 text-subtle has-[>svg]:px-1.5">
          <ChevronRight className={cn('size-3.5 transition-transform duration-120', detail && 'rotate-90')} />
          {detail ? t('questionDialog.lessDetail') : t('questionDialog.moreDetail')}
        </Button>
      )}
    </div>
  )
}

/** A round to pick: for one answer a dot inside once taken; for several, a check in a filled round. */
export function Mark({ multi = false, on }: { multi?: boolean; on: boolean }): React.JSX.Element {
  if (multi)
    return (
      <span
        aria-hidden
        className={cn(
          'mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full border transition-colors duration-120',
          on ? 'border-transparent bg-text-default text-bg-base-lowest' : 'border-active',
        )}
      >
        {on && <Check className="size-3" />}
      </span>
    )
  return (
    <span
      aria-hidden
      className={cn('mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full border transition-colors duration-120', on ? 'border-text-default' : 'border-active')}
    >
      {on && <span className="size-2 rounded-full bg-text-default" />}
    </span>
  )
}
