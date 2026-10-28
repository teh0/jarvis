import { useEffect, useState } from 'react'
import { formatTokens } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { ShareBar, ShareSwatch } from '@/components/ui/progress'
import { Tooltip } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { roleColor, roleName } from './members'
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

/** A group's name: 'La conversation', or its role in French. */
const groupName = (g: TokenGroup): string => (g.role ? roleName(g.role) : t('sessionUsage.conversation'))

/**
 * Where the tokens went (Theo, 2026-10-23: the detail per agent and main session, as shares; 2026-10-28: a ring, a
 * legend and the heaviest runs were « too much », a dev tool's): the total and the cache read on one line, the shares
 * on one slim bar in each member's colour (the conversation grey), the kit's tooltip naming each, then the four
 * heaviest as tight rows — a dot of its colour, its name, its tokens, its share — and « + n autres » unfolding the rest
 * in place. Cache reads aside, as in the total; what the API would have billed in the total's tooltip.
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
        {(all ? groups : shown).map((g) => (
          <div key={g.key} className="flex h-7 items-center gap-2.5 px-1 text-sm">
            <ShareSwatch color={colorOf(g)} />
            <span className="min-w-0 flex-1 truncate">{groupName(g)}</span>
            <span className="shrink-0 text-muted tabular-nums">{formatTokens(g.tokens)}</span>
            <span className="w-10 shrink-0 text-right text-xs text-faint tabular-nums">{percentOf(g.share)}</span>
          </div>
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

/** What the API would have billed: "1,74 $". */
const dollars = (n: number): string =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
