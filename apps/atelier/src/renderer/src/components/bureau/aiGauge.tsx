import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { nameOf, resetIn, type PlanWindow } from '../../lib/plan'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'

/**
 * The AI's consumption in the bar (Theo, 2026-10-23: « rajouter dès maintenant la consommation IA »; 2026-10-25:
 * « il manque la batterie pour montrer l'état de consommation d'IA »): what is left of the week's Claude plan, read
 * every thirty seconds and drawn by `AiGaugeView`.
 */
export function AiGauge(): React.JSX.Element {
  const [plan, setPlan] = useState<PlanWindow[] | null>(null)
  useEffect(() => {
    if (typeof window.atelier.footer !== 'function') return
    const read = (): void => void window.atelier.footer().then((d) => setPlan(d.plan)).catch(() => undefined)
    read()
    const timer = setInterval(read, 30_000)
    return () => clearInterval(timer)
  }, [])
  return <AiGaugeView plan={plan} />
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
 * amber under 20 %, red under 5 %; the share in mono beside it. Hovered, a card details every window of the plan —
 * the five hours, the week, a model's own — with what is used and when it starts over. With no plan known (no Claude
 * login read yet, or a stale one), the well alone is drawn, dashed and faint, nothing beside it (Theo, 2026-10-25: an
 * empty well with « — » read as a bug), and the card says so. The bar's, and the design system page's sample.
 */
export function AiGaugeView({ plan }: { plan: PlanWindow[] | null }): React.JSX.Element {
  const { left, tone } = remainingOf(plan)
  const ink = tone === 'danger' ? 'text-[var(--bureau-danger-texte)]' : tone === 'attention' ? 'text-[var(--bureau-attention-texte)]' : ''
  return (
    <HoverCard openDelay={300} closeDelay={80}>
      <HoverCardTrigger asChild>
        <span className={cn('flex h-6 cursor-default items-center gap-1.5 px-1 font-mono text-note tabular-nums hover:bg-[var(--bureau-survol)] hover:text-[var(--bureau-encre)]', ink)} aria-label={t('bureau.aiTitle')}>
          <span className="bureau-jauge" data-ton={tone} data-vide={left === null ? '' : undefined} aria-hidden>
            <i style={{ width: `${left ?? 0}%` }} />
          </span>
          {left !== null && t('bureau.aiShare', { percent: left })}
        </span>
      </HoverCardTrigger>
      <HoverCardContent side="top" align="end" sideOffset={8} className="w-72 p-0">
        <div className="border-b border-[var(--bureau-bord)] px-3 py-2 text-ui font-medium text-[var(--bureau-encre-forte)]">{t('bureau.aiTitle')}</div>
        {plan && plan.length > 0 ? (
          <div className="grid gap-2.5 p-3">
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
          </div>
        ) : (
          <p className="px-3 py-2.5 text-ui text-[var(--bureau-encre-douce)]">{t('bureau.aiNone')}</p>
        )}
      </HoverCardContent>
    </HoverCard>
  )
}
