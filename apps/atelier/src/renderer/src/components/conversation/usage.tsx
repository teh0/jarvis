import { useEffect, useState } from 'react'
import { formatTokens } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { Donut } from '@/components/ui/donut'
import { Count } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { ChevronRight } from '@/components/ui/icons'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { AuthorAvatar, roleColor, roleName } from './members'
import { tokenShares, type TokenGroup } from './tokenShares'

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
 * Where the tokens went (Theo, 2026-10-23: the detail per agent and main session, as shares; 2026-10-28: the long flat
 * list was ugly): the total big beside a ring of shares in each member's colour, the conversation in grey — hovering a
 * slice or its row sets it apart and the kit's tooltip names it —, then each member as a row of the legend, heaviest
 * first, folded: unfolded, its runs. The three heaviest runs are called out when a role ran more than once. Cache reads
 * aside, as in the total.
 */
export function UsageBreakdown({ usage, main, cost = 0 }: { usage: SessionUsage; main: number; cost?: number }): React.JSX.Element {
  const [active, setActive] = useState<string | null>(null)
  const { groups, heaviest } = tokenShares(usage, main)
  const focus = groups.find((g) => g.key === active) ?? groups[0]
  return (
    <div className="flex flex-col text-default">
      <div className="flex items-center gap-5 px-4 pt-4 pb-3">
        <Donut
          size={128}
          active={active}
          onActive={setActive}
          data={groups.map((g) => ({ key: g.key, value: g.tokens, color: colorOf(g), label: `${groupName(g)} · ${formatTokens(g.tokens)} · ${percentOf(g.share)}` }))}
        >
          {focus && (
            <>
              <span className="flex items-baseline gap-0.5">
                <span className="font-display text-lg text-strong">{focus.share > 0 && focus.share < 1 ? '< 1' : Math.round(focus.share)}</span>
                <span className="text-xs text-muted">%</span>
              </span>
              <span className="max-w-24 truncate text-xs text-muted">{groupName(focus)}</span>
            </>
          )}
        </Donut>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xs text-muted">{t('sessionUsage.breakdown')}</span>
          <span className="flex items-baseline gap-1.5">
            <span className="heading-xl text-strong">{formatTokens(usage.total)}</span>
            <span className="text-sm text-muted">{t('sessionUsage.unit')}</span>
          </span>
          <span className="text-xs text-muted">{t('sessionUsage.cacheAside', { cache: formatTokens(usage.main.cacheRead + usage.subagents.cacheRead) })}</span>
          {cost > 0 && <span className="text-xs text-faint">{t('composer.cost', { cost: dollars(cost) })}</span>}
        </div>
      </div>
      <div className="flex max-h-64 flex-col overflow-y-auto px-2 pb-2">
        {groups.map((g) => (
          <ShareRow key={g.key} group={g} active={active === g.key} onActive={setActive} />
        ))}
      </div>
      {heaviest.length > 0 && (
        <div className="flex flex-col gap-1 border-t border-subtle px-4 pt-3 pb-3">
          <span className="text-xs font-medium text-muted">{t('sessionUsage.heaviest')}</span>
          {heaviest.map((r, k) => (
            <div key={k} className="flex h-7 items-center gap-2.5 text-sm">
              <span className="w-3 shrink-0 text-center font-display text-xs text-faint">{k + 1}</span>
              <AuthorAvatar author={{ kind: 'agent', role: r.role }} size={18} />
              <span className="min-w-0 flex-1 truncate">{r.title}</span>
              <span className="shrink-0 text-xs text-muted tabular-nums">{formatTokens(r.tokens)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** A member of the legend: its face, its name, its tokens and share; a role folds its runs under it. */
function ShareRow({ group, active, onActive }: { group: TokenGroup; active: boolean; onActive: (key: string | null) => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const face = group.role ? <AuthorAvatar author={{ kind: 'agent', role: group.role }} size={20} /> : <JarvisMark size={20} />
  const folds = group.runs.length > 0
  const inside = (
    <>
      {face}
      <span className="min-w-0 truncate font-medium">{groupName(group)}</span>
      {group.runs.length > 1 && <Count n={group.runs.length} />}
      <span className="ml-auto shrink-0 text-sm text-default tabular-nums">{formatTokens(group.tokens)}</span>
      <span className="w-10 shrink-0 text-right text-xs text-muted tabular-nums">{percentOf(group.share)}</span>
      <ChevronRight className={cn('size-3.5 shrink-0 text-faint transition-transform duration-120', open && 'rotate-90', !folds && 'invisible')} />
    </>
  )
  const look = cn('flex h-9 w-full items-center gap-2.5 rounded-control px-2 text-left text-sm transition-colors duration-120', folds && 'hover:bg-hover', active && 'bg-hover')
  const hover = { onPointerEnter: () => onActive(group.key), onPointerLeave: () => onActive(null) }
  const line = folds ? (
    <Pressable {...hover} className={look}>
      {inside}
    </Pressable>
  ) : (
    <div {...hover} className={look}>
      {inside}
    </div>
  )
  if (!folds) return line
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>{line}</CollapsibleTrigger>
      <CollapsibleContent>
        <div className="ml-4 flex flex-col border-l border-subtle py-1 pl-4">
          {group.runs.map((r, k) => (
            <div key={k} className="flex h-7 items-center gap-3 pr-8 text-sm text-muted">
              <span className="min-w-0 flex-1 truncate">{r.title}</span>
              <span className="shrink-0 text-xs tabular-nums">{formatTokens(r.tokens)}</span>
            </div>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

/** What the API would have billed: "1,74 $". */
const dollars = (n: number): string =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
