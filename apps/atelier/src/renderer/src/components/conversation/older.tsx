// What lies beyond the view of a thread: the older groups not drawn yet and your last message, above; the present, below.
import { ArrowDown, ArrowUp } from '@/components/ui/icons'
import { t } from '../../../../shared/i18n'
import { Pressable } from '@/components/ui/pressable'

/**
 * How many groups of a thread are drawn at first, and added each time you scroll up to the oldest drawn, as ChatGPT's
 * and Claude's (Theo, 2026-11-13: « ça charge seulement les x derniers, et si on remonte ça recharge les autres »): a
 * long conversation held hundreds of groups, every one walked on each event while I write.
 */
export const PAGE = 40

/**
 * Where the drawn groups start: the last `limit`, and from the 'New' line when it is further up — the thread opens
 * on it. All of them with no limit.
 */
export function firstDrawn(groups: { unread: boolean }[], limit: number | undefined): number {
  if (!limit) return 0
  const cut = Math.max(0, groups.length - limit)
  const unread = groups.findIndex((g) => g.unread)
  return unread >= 0 ? Math.min(cut, unread) : cut
}

/** Above the oldest group drawn: the older ones come as you scroll up to it (thread.tsx); a click brings them too. */
export function Older({ onClick }: { onClick?: () => void }): React.JSX.Element {
  return (
    <div data-older className="flex justify-center pb-4">
      <Pressable onClick={onClick} className="rounded-control px-2.5 py-1 text-xs text-muted transition-colors duration-120 hover:bg-surface-high hover:text-default">
        {t('conversation.older')}
      </Pressable>
    </div>
  )
}

/** '↓ New messages' or 'Back to the present', over the box: you're up reading; a click goes back down. */
export function BackToPresent({ onClick, fresh }: { onClick: () => void; fresh: boolean }): React.JSX.Element {
  return (
    <div className="pointer-events-none relative z-30 flex justify-center">
      <Pressable
        onClick={onClick}
        className="group/back stream-in pointer-events-auto absolute -top-11 flex h-8 items-center gap-1.5 rounded-full border border-subtle bg-surface-higher px-3.5 text-sm font-medium text-default shadow-low transition-colors duration-200 hover:border-normal hover:text-strong focus-visible:border-strong focus-visible:outline-none"
      >
        {t(fresh ? 'conversation.newMessages' : 'conversation.toPresent')}
        <ArrowDown className="size-3.5 transition-transform duration-200 group-hover/back:translate-y-0.5 motion-reduce:transition-none" />
      </Pressable>
    </div>
  )
}

/**
 * Your last message, kept in sight at the top once the thread has scrolled past it (Theo, 2026-10-20): a band across the
 * top with its shadow, never a bubble (Theo, 2026-10-26: a bubble looks like a message in the feed); a click goes back.
 */
export function YouAbove({ text, onClick }: { text: string; onClick: () => void }): React.JSX.Element {
  return (
    <div className="sticky top-0 z-20 h-0">
      <Pressable
        onClick={onClick}
        title={t('chatView.toYourMessage')}
        className="group/above stream-in flex h-10 w-full items-center border-b border-muted bg-base-low text-left shadow-low transition-colors duration-200 hover:bg-surface-higher"
      >
        <span className="flex w-full min-w-0 items-center gap-2.5 px-4">
          <ArrowUp className="size-3.5 shrink-0 text-muted transition-transform duration-200 group-hover/above:-translate-y-0.5 motion-reduce:transition-none" />
          <span className="shrink-0 text-xs font-medium text-muted">{t('chatView.youSaid')}</span>
          <span className="min-w-0 truncate text-sm text-default">{text || t('chatView.anImage')}</span>
        </span>
      </Pressable>
    </div>
  )
}
