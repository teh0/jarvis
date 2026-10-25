import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { shortDate } from '../../../../shared/format'
import { nameOf, planFact, refreshCommand, resetIn, usePlan, type PlanReading, type PlanWindow } from '../../lib/plan'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'

/**
 * The AI's consumption in the bar (Theo, 2026-10-23: « rajouter dès maintenant la consommation IA »; 2026-10-25:
 * « il manque la batterie pour montrer l'état de consommation d'IA »): what is left of the week's Claude plan, read
 * every thirty seconds and when the account changes (`usePlan`), drawn by `AiGaugeView`.
 */
export function AiGauge(): React.JSX.Element {
  const reading = usePlan()
  return <AiGaugeView plan={reading?.windows ?? null} reading={reading} />
}

/** How much of the week is left, and the tone it is said in: amber under 20 %, red under 5 %. */
function remainingOf(plan: PlanWindow[] | null): { left: number | null; tone: 'ok' | 'attention' | 'danger' } {
  const week = plan?.find((x) => x.kind === 'weekly_all')
  if (!week) return { left: null, tone: 'ok' }
  const left = Math.max(0, Math.min(100, 100 - week.percent))
  return { left, tone: left < 5 ? 'danger' : left < 20 ? 'attention' : 'ok' }
}

/**
 * The gauge itself: a 28 × 10 px well with a 1 px rule, filled from the left with what is left of the week, grey,
 * amber under 20 %, red under 5 %; the share in mono beside it. Hovered, a card — its title names the plan (« forfait
 * Max ») — details every window of the plan — the five hours, the week, a model's own — with what is used and when it
 * starts over. With no plan known (no Claude login read yet), the well alone is drawn, dashed and faint, nothing beside
 * it (Theo, 2026-10-25: an empty well with « — » read as a bug), and the card says so. The account's token expired:
 * the dashed rule turns amber — said once, there — and the card says whose token, since when, and the command that
 * refreshes it, to copy. The endpoint refusing: the last windows stay, the card says it in grey. The bar's, and the
 * design system page's sample (`plan` alone).
 */
export function AiGaugeView({ plan, reading = null }: { plan: PlanWindow[] | null; reading?: PlanReading | null }): React.JSX.Element {
  const { left, tone } = remainingOf(plan)
  const ink = tone === 'danger' ? 'text-[var(--bureau-danger-texte)]' : tone === 'attention' ? 'text-[var(--bureau-attention-texte)]' : ''
  const expired = reading?.reason === 'expired'
  return (
    <HoverCard openDelay={300} closeDelay={80}>
      <HoverCardTrigger asChild>
        <span className={cn('flex h-7 shrink-0 cursor-default items-center gap-2 rounded-[var(--bureau-r-controle)] px-1.5 font-mono text-note whitespace-nowrap tabular-nums transition-colors duration-120 hover:bg-[var(--bureau-survol)] hover:text-[var(--bureau-encre)]', ink)} aria-label={t('bureau.aiTitle')}>
          <span className="bureau-jauge" data-ton={tone} data-vide={left === null ? (expired ? 'expire' : '') : undefined} aria-hidden>
            <i style={{ width: `${left ?? 0}%` }} />
          </span>
          {left !== null && t('bureau.aiShare', { percent: left })}
        </span>
      </HoverCardTrigger>
      <HoverCardContent side="top" align="end" sideOffset={8} className="w-80 p-0">
        <div className="border-b border-[var(--bureau-bord)] px-4 py-3 text-ui font-medium text-[var(--bureau-encre-forte)]">
          {t('bureau.aiTitle')}
          {reading && <span className="font-normal text-[var(--bureau-encre-douce)]"> · {planFact(reading, true)}</span>}
        </div>
        {expired ? (
          <Expired reading={reading} />
        ) : plan && plan.length > 0 ? (
          <div className="grid gap-3 p-4">
            {plan.map((w) => {
              const used = Math.max(0, Math.min(100, w.percent))
              const t2 = 100 - used < 5 ? 'danger' : 100 - used < 20 ? 'attention' : 'ok'
              return (
                <div key={`${w.kind}:${w.label}`} className="grid gap-1">
                  <span className="flex items-baseline gap-2 text-ui">
                    <b className="font-medium">{nameOf(w)}</b>
                    <span className="ml-auto font-mono text-note tabular-nums text-[var(--bureau-encre-douce)]">{t('footer.used', { percent: w.percent })}</span>
                  </span>
                  <span className="bureau-jauge block !w-full" data-ton={t2} aria-hidden>
                    <i style={{ width: `${100 - used}%` }} />
                  </span>
                  {w.resetsAt && <span className="font-mono text-note text-[var(--bureau-encre-douce)]">{t('bureau.aiReset', { reset: resetIn(w.resetsAt) })}</span>}
                </div>
              )
            })}
            {reading?.reason === 'error' && <p className="text-note text-[var(--bureau-encre-douce)]">{t('bureau.aiStale', { error: reading.error })}</p>}
          </div>
        ) : (
          <p className="px-4 py-3 text-ui text-[var(--bureau-encre-douce)]">{reading?.reason === 'error' ? t('bureau.aiStale', { error: reading.error }) : t('bureau.aiNone')}</p>
        )}
      </HoverCardContent>
    </HoverCard>
  )
}

/** The token expired: whose, since when, and the command that refreshes it — a mono line, copied on click. */
function Expired({ reading }: { reading: PlanReading }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  const command = refreshCommand(reading.configDir)
  const account = reading.label || t('bureau.aiThisMac')
  const copy = (): void => {
    void navigator.clipboard.writeText(command)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div className="grid gap-2.5 p-4">
      <p className="text-ui text-[var(--bureau-encre-douce)]">
        {reading.expiredAt ? t('bureau.aiExpired', { account, date: shortDate(reading.expiredAt) }) : t('bureau.aiExpiredNoDate', { account })}
      </p>
      <button
        type="button"
        onClick={copy}
        title={t('bureau.aiCopy')}
        className="flex h-7 min-w-0 items-center gap-2 rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)] bg-[var(--bureau-bloc)] px-2 text-left font-mono text-note text-[var(--bureau-encre)] transition-colors duration-120 hover:border-[var(--bureau-filet-fort)]"
      >
        <span className="min-w-0 flex-1 truncate select-text">{command}</span>
        <span className="shrink-0 text-[var(--bureau-encre-pale)]">{copied ? t('bureau.aiCopied') : t('bureau.aiCopy')}</span>
      </button>
    </div>
  )
}
