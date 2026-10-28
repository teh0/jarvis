import { t } from '../../../../shared/i18n'
import { PLAN_ZONES, dialName, gaugesOf, planName, planVerdict, resetIn, type PlanReading, type PlanWindow } from '../../lib/plan'
import { Gauge } from '@/components/ui/gauge'
import { Pill } from '@/components/ui/pill'

/** The card's head: 'Consommation', the plan's name in a pill, and what I make of it in one line. */
export function PlanHead({ reading, windows }: { reading: PlanReading | null; windows: PlanWindow[] }): React.JSX.Element {
  const name = planName(reading?.plan ?? '')
  const verdict = planVerdict(windows)
  return (
    <div className="flex flex-col gap-1 px-4 pt-3.5 pb-2">
      <div className="flex items-center gap-2">
        <span className="heading-sm text-strong">{t('desktop.dial.title')}</span>
        {name && (
          <Pill size="sm" tone="active">
            {name}
          </Pill>
        )}
      </div>
      {verdict && <p className="text-sm text-muted">{verdict}</p>}
    </div>
  )
}

/** A share as the gauge reads it: the figure, its sign small beside it. */
function Share({ w, big = false }: { w: PlanWindow; big?: boolean }): React.JSX.Element {
  return (
    <span className="flex items-baseline gap-0.5 tabular-nums">
      <span className={big ? 'heading-xl text-strong' : 'heading-md text-strong'}>{Math.round(w.percent)}</span>
      <span className="text-xs text-muted">%</span>
    </span>
  )
}

/**
 * The plan in the logo's cells (Theo, 2026-10-28: the car's dials were too real, and the week should be the biggest):
 * the whole week on the big cell gauge — its share in its middle, its name and when it starts over under it —, the
 * session and a model's own week on small ones side by side, each with its name and its reset under it.
 */
export function PlanDials({ windows }: { windows: PlanWindow[] }): React.JSX.Element | null {
  const { main, others } = gaugesOf(windows)
  if (!main) return null
  return (
    <div className="flex flex-col pb-4">
      <div className="flex justify-center pt-2">
        <Gauge value={main.percent} zones={PLAN_ZONES} label={dialName(main)}>
          <Share w={main} big />
          <span className="text-sm font-medium text-default">{dialName(main)}</span>
          {main.resetsAt && <span className="text-xs text-muted">{t('desktop.dial.reset', { reset: resetIn(main.resetsAt) })}</span>}
        </Gauge>
      </div>
      {others.length > 0 && (
        <div className="mx-4 mt-3 flex justify-center gap-6 border-t border-subtle pt-3">
          {others.map((w) => (
            <div key={`${w.kind}:${w.label}`} className="flex flex-col items-center">
              <Gauge value={w.percent} zones={PLAN_ZONES} size="sm" label={dialName(w)}>
                <Share w={w} />
              </Gauge>
              <span className="text-xs font-medium text-default">{dialName(w)}</span>
              {w.resetsAt && <span className="text-xs text-muted">{t('desktop.dial.reset', { reset: resetIn(w.resetsAt) })}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
