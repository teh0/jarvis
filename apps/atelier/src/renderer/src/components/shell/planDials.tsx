import { t } from '../../../../shared/i18n'
import { PLAN_ZONES, dialName, dialsOf, planName, planVerdict, resetIn, type PlanReading, type PlanWindow } from '../../lib/plan'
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

/** A share as the dial reads it: the figure in square letters, its sign small beside it. */
function Share({ w, big = false }: { w: PlanWindow; big?: boolean }): React.JSX.Element {
  return (
    <span className="flex items-baseline gap-0.5">
      <span className={big ? 'font-display heading-xl text-strong' : 'font-display text-sm text-strong'}>{Math.round(w.percent)}</span>
      <span className={big ? 'text-sm text-muted' : 'text-xs text-muted'}>%</span>
    </span>
  )
}

/**
 * The plan as a car's dashboard (Theo, 2026-10-28: « une jauge comme le panneau de vitesse »): the fullest window on
 * the big dial — its share big under the hub, its name and when it starts over under it —, the others on small dials
 * side by side, each with its name and its reset.
 */
export function PlanDials({ windows }: { windows: PlanWindow[] }): React.JSX.Element | null {
  const { main, others } = dialsOf(windows)
  if (!main) return null
  return (
    <div className="flex flex-col pb-4">
      <div className="flex flex-col items-center pt-3">
        <Gauge value={main.percent} zones={PLAN_ZONES} label={dialName(main)}>
          <Share w={main} big />
        </Gauge>
        <span className="mt-1 text-sm font-medium text-default">{dialName(main)}</span>
        {main.resetsAt && <span className="text-xs text-muted">{t('desktop.dial.reset', { reset: resetIn(main.resetsAt) })}</span>}
      </div>
      {others.length > 0 && (
        <div className="mx-4 mt-4 flex flex-wrap justify-center gap-x-6 gap-y-4 border-t border-subtle pt-4">
          {others.map((w) => (
            <div key={`${w.kind}:${w.label}`} className="flex flex-col items-center">
              <Gauge value={w.percent} zones={PLAN_ZONES} size="sm" label={dialName(w)}>
                <Share w={w} />
              </Gauge>
              <span className="text-sm font-medium text-default">{dialName(w)}</span>
              {w.resetsAt && <span className="text-xs text-muted">{t('desktop.dial.reset', { reset: resetIn(w.resetsAt) })}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
