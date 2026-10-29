import { useEffect, useState } from 'react'
import { formatTokens } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { ShareBar } from '@/components/ui/progress'
import { Tooltip } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { AuthorAvatar, authorColor, roleColor, roleName, type Author } from './members'
import { foldShares, tokenShares, type TokenGroup } from './tokenShares'

/**
 * A session's context window, numbers first.
 *
 * It decides when the session gets summarized — so when it forgets what it has
 * read. It used to take a quarter of the screen with a ring; a number and a
 * thin bar say the same thing in the tab bar (Zed, Copilot: "97 k / 200 k"),
 * and the detail comes on click.
 */

export type ContextWindow = {
  windowSize: number
  baseline: number
  conversation: number
  free: number
  model: string
  cost: number
}

/** A session's window, re-read every four seconds: it moves from one turn to the next. */
export function useContextWindow(session: string): ContextWindow | null {
  const [c, setC] = useState<ContextWindow | null>(null)
  useEffect(() => {
    if (!session) {
      setC(null)
      return
    }
    let alive = true
    const read = (): void => {
      void window.atelier.context(session).then((r) => {
        if (alive) setC(r)
      })
    }
    read()
    const t = setInterval(read, 4000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [session])
  return c
}

export type SessionUsage = NonNullable<Awaited<ReturnType<Window['atelier']['usage']>>>

/**
 * What a session has consumed in total, subagents included — not to be
 * confused with what its window holds right now. Re-read every ten seconds:
 * it's a running total, not something to read by the second.
 */
export function useSessionUsage(session: string): SessionUsage | null {
  const [c, setC] = useState<SessionUsage | null>(null)
  useEffect(() => {
    if (!session) {
      setC(null)
      return
    }
    let alive = true
    const read = (): void => {
      void window.atelier.usage(session).then((r) => {
        if (alive) setC(r)
      })
    }
    read()
    const t = setInterval(read, 10_000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [session])
  return c
}

/** A share as it reads: '41 %', '< 1 %' for a crumb. */
const percentOf = (share: number): string => (share > 0 && share < 1 ? '< 1 %' : `${Math.round(share)} %`)

/** A group's colour: its role's, the conversation's a neutral grey. */
const colorOf = (g: TokenGroup): string => (g.role ? roleColor(g.role) : 'var(--text-muted)')

/** Who a group is, to show its face: the conversation is mine, an agent's tokens its role's. */
const authorOf = (g: TokenGroup): Author => (g.role ? { kind: 'agent', role: g.role } : { kind: 'jarvis' })

/** A group's name: Jarvis for the conversation's own (Theo, 2026-10-29: « nomme Jarvis à la place de conversation »), or its role in French. */
const groupName = (g: TokenGroup): string => (g.role ? roleName(g.role) : t('conversation.jarvis'))

/**
 * Where the tokens went (Theo, 2026-10-23: the detail per agent and main session, as shares; 2026-10-28: a ring, a
 * legend and the heaviest runs were « too much », a dev tool's): the total and the cache read on one line, the shares
 * on one slim bar in each member's colour (Jarvis's grey), the kit's tooltip naming each, then the four
 * heaviest as a little leaderboard (Theo, 2026-10-29: « maintenant qu'on a un visage pour chaque tâche… un pas de plus
 * vers un polishing gamifié ») — each member's face, its name in its colour over a line of its share against the
 * heaviest's, growing in when the card opens, its tokens and its share — and « + n autres » unfolding the rest in place. Cache reads aside, as in the total; what the API would have billed in the total's tooltip.
 */
export function UsageBreakdown({ usage, main, cost = 0 }: { usage: SessionUsage; main: number; cost?: number }): React.JSX.Element {
  const [all, setAll] = useState(false)
  const groups = tokenShares(usage, main)
  const { shown, rest } = foldShares(groups)
  const total = (
    <span className="flex min-w-0 items-baseline gap-2">
      <span className="heading-md text-strong tabular-nums">{t('sessionUsage.total', { tokens: formatTokens(usage.total) })}</span>
      <span className="truncate text-xs text-muted">{t('sessionUsage.cacheAside', { cache: formatTokens(usage.main.cacheRead + usage.subagents.cacheRead) })}</span>
    </span>
  )
  return (
    <div className="flex flex-col gap-3 px-4 pt-3 pb-2 text-default">
      {cost > 0 ? <Tooltip label={t('composer.cost', { cost: dollars(cost) })} side="top">{total}</Tooltip> : total}
      <ShareBar shares={groups.map((g) => ({ key: g.key, value: g.tokens, color: colorOf(g), label: `${groupName(g)} · ${formatTokens(g.tokens)} · ${percentOf(g.share)}` }))} />
      <div className="-mx-1 flex flex-col">
        {(all ? groups : shown).map((g, k) => (
          <UsageRow key={g.key} group={g} of={groups[0]?.tokens ?? 0} delay={k} />
        ))}
        {rest.length > 0 && (
          <Button variant="quiet" size="xs" type="button" onClick={() => setAll(!all)} className="mt-0.5 self-start">
            {all ? t('sessionUsage.less') : t('sessionUsage.more', { count: rest.length })}
          </Button>
        )}
      </div>
    </div>
  )
}

/**
 * One member in the leaderboard: its face, its name in its colour, under it a line of its tokens against the
 * heaviest's that grows in on mount (one after the other, at once without motion), then its tokens and its share.
 */
function UsageRow({ group: g, of, delay }: { group: TokenGroup; of: number; delay: number }): React.JSX.Element {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const author = authorOf(g)
  return (
    <div className="flex h-10 items-center gap-2.5 px-1 text-sm">
      <AuthorAvatar author={author} size={24} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate font-medium" style={{ color: authorColor(author) }}>
          {groupName(g)}
        </span>
        <span aria-hidden className="block h-1 overflow-hidden rounded-full bg-text-strong/8">
          <span
            className="block h-full rounded-full transition-[width] duration-600 ease-out motion-reduce:transition-none"
            style={{ width: shown && of > 0 ? `${(g.tokens / of) * 100}%` : 0, backgroundColor: colorOf(g), transitionDelay: `${delay * 80}ms` }}
          />
        </span>
      </span>
      <span className="shrink-0 text-muted tabular-nums">{formatTokens(g.tokens)}</span>
      <span className="w-10 shrink-0 text-right text-xs text-faint tabular-nums">{percentOf(g.share)}</span>
    </div>
  )
}

/** What the API would have billed: "1,74 $". */
const dollars = (n: number): string =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
