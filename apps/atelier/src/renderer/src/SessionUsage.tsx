import { useEffect, useState } from 'react'
import { formatTokens } from '../../shared/format'
import { t } from '../../shared/i18n'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { Og } from '@/components/bureau/og'
import { Pie3D, PIE_COLOURS } from '@/components/bureau/pie'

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
        <HoverCardContent align="end" className="bureau-tokens light w-[400px] overflow-hidden rounded-[4px] border-[#7f9db9] bg-[#f6f9fd] p-0 font-[var(--bureau-ui)] shadow-[2px_3px_8px_rgb(0_0_0/0.3)]">
          <UsageBreakdown usage={usage} main={fresh(usage.main)} />
        </HoverCardContent>
      </HoverCard>
      {c && c.cost > 0 && <span title={t('sessionUsage.ifApi')}>· {dollars(c.cost)}</span>}
    </div>
  )
}

/**
 * Where the tokens went (Theo, 2026-10-23: « le détail de la consommation par agent et session principale, la
 * proportion »; 2026-10-24: « il y a moyen de se faire plaisir sur ce panneau »), as a disk's « Propriétés » in XP
 * (docs/design/references-xp.md): the pie, a slice for the conversation and one for each role its agents played,
 * heaviest first; the list beside it, each with its colour square, its tokens and its share, the agents of a role under
 * it; the total under a rule. Cache reads aside, as in the total.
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
  const shares = [main, ...rows.map(([, r]) => r.tokens)]
  const swatch = (k: number): React.JSX.Element => (
    <span className="size-3 shrink-0 border border-black/40" style={{ background: PIE_COLOURS[k % PIE_COLOURS.length] }} />
  )
  return (
    <div className="flex flex-col text-[12px] text-[var(--bureau-encre)]">
      <span className="bureau-bandeau flex items-center gap-2 px-3 py-2 font-semibold">
        <Og name="chart" size={16} />
        {t('sessionUsage.breakdown')}
      </span>
      <div className="flex items-start gap-3 px-3 pt-3 pb-2">
        <Pie3D values={shares} width={120} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2">
            {swatch(0)}
            <span className="min-w-0 flex-1 truncate">{t('sessionUsage.conversation')}</span>
            <span className="tabular-nums">{formatTokens(main)}</span>
            <span className="w-9 text-right text-[var(--bureau-encre-douce)] tabular-nums">{share(main)}</span>
          </div>
          {rows.map(([role], k) => (
            <div key={role} className="flex items-center gap-2">
              {swatch(k + 1)}
              <span className="min-w-0 flex-1 truncate">{role}</span>
              <span className="tabular-nums">{formatTokens(rows[k][1].tokens)}</span>
              <span className="w-9 text-right text-[var(--bureau-encre-douce)] tabular-nums">{share(rows[k][1].tokens)}</span>
            </div>
          ))}
        </div>
      </div>
      {rows.some(([, r]) => r.agents.length > 0) && (
        <div className="mx-3 mb-2 max-h-[200px] overflow-y-auto border border-[#7f9db9] bg-white px-2 py-1.5">
          {rows.map(([role, r], k) => (
            <div key={role} className="flex flex-col py-0.5">
              <span className="flex items-center gap-1.5 font-semibold">
                {swatch(k + 1)}
                {role}
              </span>
              {r.agents
                .sort((a, b) => b.tokens - a.tokens)
                .map((a, i) => (
                  <div key={i} className="flex items-center gap-2 pl-[18px] text-[var(--bureau-encre-douce)]">
                    <span className="min-w-0 flex-1 truncate">{a.description || role}</span>
                    <span className="tabular-nums">{formatTokens(a.tokens)}</span>
                    <span className="w-9 text-right tabular-nums">{share(a.tokens)}</span>
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}
      <div className="mx-3 border-t border-[#c5d2de] pt-2 pb-2.5">
        <div className="flex items-center gap-2 font-semibold">
          <span className="flex-1">{t('sessionUsage.total')}</span>
          <span className="tabular-nums">{formatTokens(usage.total)}</span>
        </div>
        <span className="text-[11.5px] text-[var(--bureau-encre-douce)]">
          {t('sessionUsage.cacheAside', { cache: formatTokens(usage.main.cacheRead + usage.subagents.cacheRead) })}
        </span>
      </div>
    </div>
  )
}

/** What the API would have billed: "1,74 $". */
export const dollars = (n: number): string =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
