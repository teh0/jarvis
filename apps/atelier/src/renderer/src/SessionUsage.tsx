import { useEffect, useState } from 'react'
import { formatTokens } from '../../shared/format'
import { t } from '../../shared/i18n'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'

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
export function DiscussionUsage({ session, plain = false }: { session: string; /** in a window's status bar: its own type, no code face */ plain?: boolean }): React.JSX.Element | null {
  const usage = useSessionUsage(session)
  const c = useContextWindow(session)
  if (!usage || usage.total <= 0) return null
  const fresh = (u: { input: number; cache: number; output: number }): number => u.input + u.cache + u.output
  // Simpler (Theo, 2026-10-20: « simplifier l'affichage de consommation ; pour le moment, enlève la
  // limite »): what it consumed and what it would have cost, one quiet line; the context gauge stays off.
  return (
    <div className={plain ? 'flex items-center gap-x-1.5 whitespace-nowrap tabular-nums' : 'flex min-h-7 items-center justify-end gap-x-2 font-mono text-micro whitespace-nowrap text-muted-foreground/70 tabular-nums'}>
      <HoverCard openDelay={200}>
        <HoverCardTrigger asChild>
          <span className="cursor-default underline decoration-border decoration-dotted underline-offset-4">{t('sessionUsage.tokens', { tokens: formatTokens(usage.total) })}</span>
        </HoverCardTrigger>
        <HoverCardContent align="end" className="w-[380px] p-0">
          <UsageBreakdown usage={usage} main={fresh(usage.main)} />
        </HoverCardContent>
      </HoverCard>
      {c && c.cost > 0 && <span title={t('sessionUsage.ifApi')}>· {dollars(c.cost)}</span>}
    </div>
  )
}

/**
 * Where the tokens went (Theo, 2026-10-23: « le détail de la consommation par agent et session principale, la
 * proportion »): the conversation itself, then each role its agents played, heaviest first, with its share and its
 * agents one by one. Cache reads aside, as in the total.
 */
function UsageBreakdown({ usage, main }: { usage: SessionUsage; main: number }): React.JSX.Element {
  const total = Math.max(1, usage.total)
  const roles = new Map<string, { tokens: number; agents: { description: string; tokens: number }[] }>()
  for (const a of usage.agents ?? []) {
    const r = roles.get(a.role || 'agent') ?? { tokens: 0, agents: [] }
    r.tokens += a.tokens
    r.agents.push({ description: a.description, tokens: a.tokens })
    roles.set(a.role || 'agent', r)
  }
  const rows = [...roles.entries()].sort((a, b) => b[1].tokens - a[1].tokens)
  const share = (n: number): string => `${Math.round((100 * n) / total)} %`
  const bar = (n: number): React.JSX.Element => (
    <span className="h-1.5 w-16 shrink-0 bg-foreground/[0.08]">
      <span className="block h-full bg-foreground/45" style={{ width: `${(100 * n) / total}%` }} />
    </span>
  )
  return (
    <div className="flex flex-col py-2 text-note">
      <span className="px-3 pb-2 font-sans text-ui font-medium text-foreground">{t('sessionUsage.breakdown')}</span>
      <div className="flex items-center gap-2.5 px-3 py-1">
        <span className="min-w-0 flex-1 truncate font-sans text-foreground">{t('sessionUsage.conversation')}</span>
        {bar(main)}
        <span className="w-12 text-right tabular-nums">{formatTokens(main)}</span>
        <span className="w-10 text-right tabular-nums">{share(main)}</span>
      </div>
      <div className="max-h-[320px] overflow-y-auto">
        {rows.map(([role, r]) => (
          <div key={role} className="flex flex-col py-1">
            <div className="flex items-center gap-2.5 px-3">
              <span className="min-w-0 flex-1 truncate text-foreground">{role}</span>
              {bar(r.tokens)}
              <span className="w-12 text-right tabular-nums">{formatTokens(r.tokens)}</span>
              <span className="w-10 text-right tabular-nums">{share(r.tokens)}</span>
            </div>
            {r.agents
              .sort((a, b) => b.tokens - a.tokens)
              .map((a, k) => (
                <div key={k} className="flex items-center gap-2.5 pr-3 pl-6 text-muted-foreground/80">
                  <span className="min-w-0 flex-1 truncate font-sans">{a.description || role}</span>
                  <span className="w-12 text-right tabular-nums">{formatTokens(a.tokens)}</span>
                  <span className="w-10 text-right tabular-nums">{share(a.tokens)}</span>
                </div>
              ))}
          </div>
        ))}
      </div>
      <span className="mt-1 border-t px-3 pt-2 font-sans text-muted-foreground">
        {t('sessionUsage.cacheAside', { cache: formatTokens(usage.main.cacheRead + usage.subagents.cacheRead) })}
      </span>
    </div>
  )
}

/** What the API would have billed: "1,74 $". */
export const dollars = (n: number): string =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
