import { useEffect, useState } from 'react'
import { formatTokens } from '../../shared/format'
import { t } from '../../shared/i18n'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { cn } from 'cn'
import { PaneTitle } from './MissionDashboard'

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
 * A discussion's spend, in its window's status bar (Theo, 2026-10-19): the tokens it consumed, subagents included,
 * and what the API would have billed — the same numbers as a ticket's, in the same words.
 */
export function DiscussionUsage({ session }: { session: string }): React.JSX.Element | null {
  const usage = useSessionUsage(session)
  const c = useContextWindow(session)
  if (!usage || usage.total <= 0) return null
  const fresh = (u: { input: number; cache: number; output: number }): number => u.input + u.cache + u.output
  // Simpler (Theo, 2026-10-20: « simplifier l'affichage de consommation ; pour le moment, enlève la
  // limite »): what it consumed and what it would have cost, one quiet line; the context gauge stays off.
  return (
    <div className="flex items-center gap-x-1.5 whitespace-nowrap tabular-nums">
      <HoverCard openDelay={200}>
        <HoverCardTrigger asChild>
          <span className="cursor-default underline decoration-border decoration-dotted underline-offset-4">{t('sessionUsage.tokens', { tokens: formatTokens(usage.total) })}</span>
        </HoverCardTrigger>
        <HoverCardContent align="end" className="w-[400px] overflow-hidden p-0">
          <UsageBreakdown usage={usage} main={fresh(usage.main)} />
        </HoverCardContent>
      </HoverCard>
      {c && c.cost > 0 && <span title={t('sessionUsage.ifApi')}>· {dollars(c.cost)}</span>}
    </div>
  )
}

/**
 * Where the tokens went (Theo, 2026-10-23: « le détail de la consommation par agent et session principale, la
 * proportion »), as horizontal bars rather than a table: a small title, one row of 28 px for the conversation and one
 * for each role its agents played, heaviest first — its name at the left on 120 px, a 6 px bar of its share in the one
 * active hue on a well, its tokens and its share in mono at the right —, the agents of a role in grey rows under it
 * with a thinner bar, the total under a rule. Cache reads aside, as in the total.
 */
export function UsageBreakdown({ usage, main }: { usage: SessionUsage; main: number }): React.JSX.Element {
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
  const Row = ({ name, tokens, sub = false }: { name: string; tokens: number; sub?: boolean }): React.JSX.Element => (
    <div className={cn('flex items-center gap-3 px-4', sub ? 'h-6' : 'h-7')} title={`${name} · ${formatTokens(tokens)} · ${share(tokens)}`}>
      <span className={cn('w-[120px] shrink-0 truncate', sub ? 'pl-3 text-small text-[var(--bureau-ink-muted)]' : 'text-body text-[var(--reading-foreground)]')}>{name}</span>
      <span className={cn('min-w-0 flex-1 overflow-hidden rounded-[var(--bureau-r-item)] bg-[var(--bureau-creux)]', sub ? 'h-1' : 'h-1.5')} aria-hidden>
        <i className={cn('block h-full rounded-[var(--bureau-r-item)] bg-[var(--state-active)]', sub && 'opacity-60')} style={{ width: `${Math.min(100, (100 * tokens) / total)}%` }} />
      </span>
      <span className="w-12 shrink-0 text-right font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums">{formatTokens(tokens)}</span>
      <span className="w-9 shrink-0 text-right font-mono text-small text-[var(--bureau-ink-faint)] tabular-nums">{share(tokens)}</span>
    </div>
  )
  return (
    <div className="flex flex-col py-2 text-[var(--bureau-ink)]">
      <PaneTitle>{t('sessionUsage.breakdown')}</PaneTitle>
      <Row name={t('sessionUsage.conversation')} tokens={main} />
      {rows.map(([role, r]) => (
        <div key={role} className="flex flex-col">
          <Row name={role} tokens={r.tokens} />
          {[...r.agents]
            .sort((a, b) => b.tokens - a.tokens)
            .map((a, i) => (
              <Row key={i} name={a.description || role} tokens={a.tokens} sub />
            ))}
        </div>
      ))}
      <div className="mx-4 mt-2 flex flex-col gap-0.5 border-t border-[var(--bureau-filet)] pt-2.5">
        <div className="flex items-center gap-2 text-body font-medium text-[var(--strong-foreground)]">
          <span className="flex-1">{t('sessionUsage.total')}</span>
          <span className="font-mono text-small tabular-nums">{formatTokens(usage.total)}</span>
        </div>
        <span className="text-small text-[var(--bureau-ink-muted)]">
          {t('sessionUsage.cacheAside', { cache: formatTokens(usage.main.cacheRead + usage.subagents.cacheRead) })}
        </span>
      </div>
    </div>
  )
}

/** What the API would have billed: "1,74 $". */
export const dollars = (n: number): string =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
