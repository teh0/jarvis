import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { formatTokens } from '../../shared/format'
import { t } from '../../shared/i18n'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Progress } from '@/components/ui/progress'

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

/**
 * `contexte 97 k / 200 k` and a 2 px bar ("49 %" in a narrow bar). Past three
 * quarters, compaction is near: the number turns amber, the only time the
 * gauge should draw the eye.
 */
export function ContextGauge({ c }: { c: ContextWindow | null }): React.JSX.Element | null {
  if (!c || c.windowSize <= 0) return null
  const used = c.baseline + c.conversation
  const ratio = used / c.windowSize
  const percent = Math.round(ratio * 100)
  const nearFull = ratio > 0.75
  const rows = [
    { label: t('sessionUsage.baseline'), n: c.baseline, hint: t('sessionUsage.baselineHint') },
    { label: t('sessionUsage.conversation'), n: c.conversation, hint: t('sessionUsage.conversationHint') },
    { label: t('sessionUsage.free'), n: c.free, hint: t('sessionUsage.freeHint') },
  ]
  return (
    <Popover>
      <PopoverTrigger
        className="flex h-7 shrink-0 flex-col justify-center gap-[3px] whitespace-nowrap rounded-md px-2 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-accent"
        title={t('sessionUsage.gaugeTitle', { percent })}
      >
        <span
          className={cn(
            'font-mono text-note leading-none tabular-nums',
            nearFull ? 'text-etat-attention-texte' : 'text-muted-foreground',
          )}
        >
          {/* In a narrow bar (container query), "49 %" alone. */}
          <span className="@max-[820px]:hidden">
            {t('sessionUsage.gauge', { used: formatTokens(used), size: formatTokens(c.windowSize) })}
          </span>
          <span className="hidden @max-[820px]:inline">{percent} %</span>
        </span>
        <Progress value={percent} tone={nearFull ? 'attention' : 'neutral'} />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        <div className="flex items-baseline justify-between border-b px-3 py-2">
          <span className="text-ui font-medium">{t('sessionUsage.context')}</span>
          <span className="font-mono text-note text-muted-foreground">{c.model}</span>
        </div>
        <dl className="flex flex-col px-3 py-1.5">
          {rows.map((l) => (
            <div key={l.label} className="flex h-7 items-center gap-2" title={l.hint}>
              <dt className="flex-1 text-note text-muted-foreground">{l.label}</dt>
              <dd className="font-mono text-note tabular-nums">{formatTokens(l.n)}</dd>
              <dd className="w-10 text-right font-mono text-note tabular-nums text-muted-foreground">
                {Math.round((l.n / c.windowSize) * 100)} %
              </dd>
            </div>
          ))}
        </dl>
        {/* Our sessions go through the subscription: nobody pays this cost.
            It's a measure of WEIGHT, the only one that compares two sessions. */}
        {c.cost > 0 && (
          <div className="flex h-8 items-center justify-between border-t px-3">
            <span className="text-note text-muted-foreground">{t('sessionUsage.ifApi')}</span>
            <span className="font-mono text-note tabular-nums">{dollars(c.cost)}</span>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
