// What lies beyond the view of a thread: the older groups not drawn yet, above; the present, below.
import { ArrowDown } from '@/components/ui/icons'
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
        className="stream-in pointer-events-auto absolute -top-11 flex h-8 items-center gap-1.5 rounded-full bg-surface-higher px-3.5 text-sm font-medium text-default shadow-low transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--bg-surface-higher),var(--text-strong)_6%)]"
      >
        {t(fresh ? 'conversation.newMessages' : 'conversation.toPresent')}
        <ArrowDown className="size-3.5" />
      </Pressable>
    </div>
  )
}
