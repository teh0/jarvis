import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { shortDate } from '../../../../shared/format'
import { planZone, refreshCommand, type PlanReading, type PlanWindow } from '../../lib/plan'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { Meter } from '@/components/ui/gauge'
import type { ZoneTone } from '@/components/ui/arc'
import { Pressable } from '@/components/ui/pressable'
import { PlanDials, PlanHead } from './planDials'
import { useCopied } from '../../lib/useCopied'
import { openSettings } from '@/components/settings/window'
import { ChevronRight } from '@/components/ui/icons'

/** How much of the week is left, in the tone of the plan's zones (the card's gauges too): amber under 20 %, red under 5 %. */
function remainingOf(plan: PlanWindow[] | null): { left: number | null; tone: ZoneTone } {
  const week = plan?.find((x) => x.kind === 'weekly_all')
  if (!week) return { left: null, tone: 'calm' }
  return { left: Math.max(0, Math.min(100, 100 - week.percent)), tone: planZone(week.percent) }
}

/**
 * The AI's consumption in the user bar (Theo, 2026-10-23: show the AI's consumption right away; 2026-10-25: a battery
 * must show the state of AI consumption): what is left of the week's Claude plan as a fine line
 * (2026-10-29, echoing the card's gauges), cyan, amber under 20 %, red under 5 % (the plan's zones), the share in mono
 * beside it. Hovered, a card of
 * gauges (Theo, 2026-10-28: the three flat bars were ugly, then the car's dials too real): the plan's gauges (planDials.tsx) — what it used and when it
 * starts over. With no plan known (no Claude login read yet), the empty track alone is drawn, nothing beside
 * it (Theo, 2026-10-25: an empty well with '—' read as a bug), and the card says so. The account's token expired:
 * the track turns amber — said once, there — and the card says whose token, since when, and the command that
 * refreshes it, to copy. The endpoint refusing: the last windows stay, the card says it in grey. The reading is the bar's (`usePlan`).
 */
export function AiGauge({ reading }: { reading: PlanReading | null }): React.JSX.Element {
  const plan = reading?.windows ?? null
  const { left, tone } = remainingOf(plan)
  const ink = tone === 'danger' ? 'text-danger-text' : tone === 'warning' ? 'text-warning-text' : ''
  const expired = reading?.reason === 'expired'
  return (
    <HoverCard openDelay={300} closeDelay={80}>
      <HoverCardTrigger asChild>
        {/* Reachable from the keyboard: focused, the card opens as on hovering; clicked, the Claude accounts (Theo,
            2026-11-09: « un raccourci depuis le widget de la consommation »), to switch or reconnect one. */}
        <Pressable
          onClick={() => openSettings('claude')}
          aria-label={left !== null ? `${t('desktop.aiTitle')} · ${t('desktop.aiShare', { percent: left })}` : t('desktop.aiTitle')}
          className={cn('flex h-7 shrink-0 items-center gap-2 rounded-md px-1.5 font-mono text-xs whitespace-nowrap tabular-nums outline-none transition-colors duration-120 hover:bg-hover hover:text-default focus-visible:ring-2 focus-visible:ring-focus/50', ink)}
        >
          <Meter value={left ?? 0} tone={tone} expired={expired} />
          {left !== null && t('desktop.aiShare', { percent: left })}
        </Pressable>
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
        <Pressable
          onClick={() => openSettings('claude')}
          className="flex h-9 w-full items-center gap-1 border-t border-subtle px-4 text-left text-sm text-subtle transition-colors duration-120 hover:bg-hover hover:text-default"
        >
          <span className="flex-1">{t('desktop.aiAccounts')}</span>
          <ChevronRight className="size-3.5" aria-hidden />
        </Pressable>
      </HoverCardContent>
    </HoverCard>
  )
}

/** The token expired: whose, since when, and the command that refreshes it — a mono line, copied on click. */
function Expired({ reading }: { reading: PlanReading }): React.JSX.Element {
  const [copied, copy] = useCopied()
  const command = refreshCommand(reading.configDir)
  const account = reading.label || t('desktop.aiThisMac')
  return (
    <div className="grid gap-2.5 px-4 pt-1 pb-4">
      <p className="text-sm text-muted">
        {reading.expiredAt ? t('desktop.aiExpired', { account, date: shortDate(reading.expiredAt) }) : t('desktop.aiExpiredNoDate', { account })}
      </p>
      <Pressable
        onClick={() => copy(command)}
        title={t('desktop.aiCopy')}
        className="flex h-7 min-w-0 items-center gap-2 rounded-md border border-subtle bg-surface-highest px-2 text-left font-mono text-xs text-default transition-colors duration-120 hover:border-strong"
      >
        <span className="min-w-0 flex-1 truncate select-text">{command}</span>
        <span className="shrink-0 text-faint">{copied ? t('desktop.aiCopied') : t('desktop.aiCopy')}</span>
      </Pressable>
    </div>
  )
}
