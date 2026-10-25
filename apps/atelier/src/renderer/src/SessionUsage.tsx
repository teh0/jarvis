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
 * proportion »), as the bureau's lists: a small title, one row for the conversation and one for each role its agents
 * played, heaviest first — its name, its tokens and its share in mono, a thin bar of that share under the words —, the
 * agents of a role in grey rows under it, the total under a rule. Cache reads aside, as in the total.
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
    <div className={cn('flex flex-col gap-1 px-4', sub ? 'py-0.5' : 'py-1')}>
      <span className="flex items-center gap-3">
        <span className={cn('min-w-0 flex-1 truncate', sub ? 'pl-4 text-note text-[var(--bureau-encre-douce)]' : 'text-ui text-[var(--texte-lecture)]')}>{name}</span>
        <span className="font-mono text-note text-[var(--bureau-encre-douce)] tabular-nums">{formatTokens(tokens)}</span>
        <span className="w-9 text-right font-mono text-note text-[var(--bureau-encre-pale)] tabular-nums">{share(tokens)}</span>
      </span>
      {!sub && (
        <span className="bureau-jauge !h-1 !w-full !border-0" aria-hidden>
          <i style={{ width: `${Math.min(100, (100 * tokens) / total)}%` }} />
        </span>
      )}
    </div>
  )
  return (
    <div className="flex flex-col py-1 text-[var(--bureau-encre)]">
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
      <div className="mx-4 mt-1.5 flex flex-col gap-0.5 border-t border-[var(--bureau-filet)] pt-2">
        <div className="flex items-center gap-2 text-ui text-[var(--texte-fort)]">
          <span className="flex-1">{t('sessionUsage.total')}</span>
          <span className="font-mono text-note tabular-nums">{formatTokens(usage.total)}</span>
        </div>
        <span className="text-note text-[var(--bureau-encre-douce)]">
          {t('sessionUsage.cacheAside', { cache: formatTokens(usage.main.cacheRead + usage.subagents.cacheRead) })}
        </span>
      </div>
    </div>
  )
}

/** What the API would have billed: "1,74 $". */
export const dollars = (n: number): string =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
