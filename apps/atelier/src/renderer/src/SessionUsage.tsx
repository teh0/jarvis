import { useEffect, useState } from 'react'
import { formatTokens } from '../../shared/format'
import { t } from '../../shared/i18n'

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

/**
 * A discussion's spend, one line under its composer (Theo, 2026-10-19): the tokens it consumed,
 * subagents included, and what the API would have billed — the same numbers as a ticket's, in the
 * same words.
 */
export function DiscussionUsage({ session }: { session: string }): React.JSX.Element | null {
  const usage = useSessionUsage(session)
  const c = useContextWindow(session)
  if (!usage || usage.total <= 0) return null
  const fresh = (u: { input: number; cache: number; output: number }): number => u.input + u.cache + u.output
  // Simpler (Theo, 2026-10-20: « simplifier l'affichage de consommation ; pour le moment, enlève la
  // limite »): what it consumed and what it would have cost, one quiet line; the context gauge stays off.
  return (
    <div className="flex min-h-7 items-center justify-end gap-x-2 font-mono text-micro whitespace-nowrap text-muted-foreground/70 tabular-nums">
      <span
        title={t('sessionUsage.tokensTitle', {
          main: formatTokens(fresh(usage.main)),
          sub: formatTokens(fresh(usage.subagents)),
          cache: formatTokens(usage.main.cacheRead + usage.subagents.cacheRead),
        })}
      >
        {t('sessionUsage.tokens', { tokens: formatTokens(usage.total) })}
      </span>
      {c && c.cost > 0 && <span title={t('sessionUsage.ifApi')}>· {dollars(c.cost)}</span>}
    </div>
  )
}

/** What the API would have billed: "1,74 $". */
export const dollars = (n: number): string =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
