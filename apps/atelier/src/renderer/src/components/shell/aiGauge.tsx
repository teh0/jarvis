import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { shortDate } from '../../../../shared/format'
import { planZone, refreshCommand, usePlan, type PlanReading, type PlanWindow } from '../../lib/plan'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { Progress, type ProgressTone } from '@/components/ui/progress'
import type { ZoneTone } from '@/components/ui/arc'
import { Pressable } from '@/components/ui/pressable'
import { PlanDials, PlanHead } from './planDials'

const TONE: Record<ZoneTone, ProgressTone> = { calm: 'default', warning: 'attention', danger: 'danger' }

/**
 * The AI's consumption in the bar (Theo, 2026-10-23: show the AI's consumption right away; 2026-10-25:
 * a battery must show the state of AI consumption): what is left of the week's Claude plan, read
 * every thirty seconds and when the account changes (`usePlan`), drawn by `AiGaugeView`.
 */
export function AiGauge(): React.JSX.Element {
  const reading = usePlan()
  return <AiGaugeView plan={reading?.windows ?? null} reading={reading} />
}

/** How much of the week is left, in the tone of the plan's zones (the card's gauges too): amber under 20 %, red under 5 %. */
function remainingOf(plan: PlanWindow[] | null): { left: number | null; tone: ZoneTone } {
  const week = plan?.find((x) => x.kind === 'weekly_all')
  if (!week) return { left: null, tone: 'calm' }
  return { left: Math.max(0, Math.min(100, 100 - week.percent)), tone: planZone(week.percent) }
}

/**
 * The gauge itself: a 28 × 10 px well with a 1 px rule, filled from the left with what is left of the week, grey,
 * amber under 20 %, red under 5 % (the plan's zones, as the card's); the share in mono beside it. Hovered, a card of
 * gauges in the logo's cells (Theo, 2026-10-28: the three flat bars were ugly, then the car's dials too real): the plan's gauges (planDials.tsx) — what it used and when it
 * starts over. With no plan known (no Claude login read yet), the well alone is drawn, dashed and faint, nothing beside
 * it (Theo, 2026-10-25: an empty well with '—' read as a bug), and the card says so. The account's token expired:
 * the dashed rule turns amber — said once, there — and the card says whose token, since when, and the command that
 * refreshes it, to copy. The endpoint refusing: the last windows stay, the card says it in grey. The bar's.
 */
export function AiGaugeView({ plan, reading = null }: { plan: PlanWindow[] | null; reading?: PlanReading | null }): React.JSX.Element {
  const { left, tone } = remainingOf(plan)
  const ink = tone === 'danger' ? 'text-danger-text' : tone === 'warning' ? 'text-warning-text' : ''
  const expired = reading?.reason === 'expired'
  return (
    <HoverCard openDelay={300} closeDelay={80}>
      <HoverCardTrigger asChild>
        <span className={cn('flex h-7 shrink-0 cursor-default items-center gap-2 rounded-md px-1.5 font-mono text-xs whitespace-nowrap tabular-nums transition-colors duration-120 hover:bg-hover hover:text-default', ink)} aria-label={t('desktop.aiTitle')}>
          <Progress value={left ?? 0} tone={TONE[tone]} track={left === null ? (expired ? 'expired' : 'empty') : 'normal'} className="w-10" />
          {left !== null && t('desktop.aiShare', { percent: left })}
        </span>
      </HoverCardTrigger>
      <HoverCardContent side="top" align="end" sideOffset={8} className="w-80 p-0">
        <PlanHead reading={reading} windows={expired ? [] : (plan ?? [])} />
        {expired ? (
          <Expired reading={reading} />
        ) : plan && plan.length > 0 ? (
          <>
            <PlanDials windows={plan} />
            {reading?.reason === 'error' && <p className="px-4 pb-3 text-xs text-muted">{t('desktop.aiStale', { error: reading.error })}</p>}
          </>
        ) : (
          <p className="px-4 pb-3 text-sm text-muted">{reading?.reason === 'error' ? t('desktop.aiStale', { error: reading.error }) : t('desktop.aiNone')}</p>
        )}
      </HoverCardContent>
    </HoverCard>
  )
}

/** The token expired: whose, since when, and the command that refreshes it — a mono line, copied on click. */
function Expired({ reading }: { reading: PlanReading }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  const command = refreshCommand(reading.configDir)
  const account = reading.label || t('desktop.aiThisMac')
  const copy = (): void => {
    void navigator.clipboard.writeText(command)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div className="grid gap-2.5 px-4 pt-1 pb-4">
      <p className="text-sm text-muted">
        {reading.expiredAt ? t('desktop.aiExpired', { account, date: shortDate(reading.expiredAt) }) : t('desktop.aiExpiredNoDate', { account })}
      </p>
      <Pressable
        onClick={copy}
        title={t('desktop.aiCopy')}
        className="flex h-7 min-w-0 items-center gap-2 rounded-md border border-subtle bg-surface-highest px-2 text-left font-mono text-xs text-default transition-colors duration-120 hover:border-strong"
      >
        <span className="min-w-0 flex-1 truncate select-text">{command}</span>
        <span className="shrink-0 text-faint">{copied ? t('desktop.aiCopied') : t('desktop.aiCopy')}</span>
      </Pressable>
    </div>
  )
}
