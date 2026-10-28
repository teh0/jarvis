import { useEffect, useState } from 'react'
import { t } from '../../../shared/i18n'
import { capitalize } from '../../../shared/format'
import type { PlanReading, PlanWindow } from '../../../shared/types'
import { zoneAt, type Zone, type ZoneTone } from '@/components/ui/arc'

export type { PlanReading, PlanWindow }

/**
 * The Claude plan as the main process last read it (main/planUsage.ts): read every thirty seconds, and at once when
 * the account changes in Settings (`plan:changed`). Null before the first answer.
 */
export function usePlan(): PlanReading | null {
  const [reading, setReading] = useState<PlanReading | null>(null)
  useEffect(() => {
    if (typeof window.atelier.plan !== 'function') return
    let alive = true
    const read = (): void => void window.atelier.plan().then((r) => alive && setReading(r)).catch(() => undefined)
    read()
    const timer = setInterval(read, 30_000)
    const off = typeof window.atelier.onPlanChanged === 'function' ? window.atelier.onPlanChanged(read) : () => undefined
    return () => {
      alive = false
      clearInterval(timer)
      off()
    }
  }, [])
  return reading
}

/** 'Max', 'Pro', 'Team', 'Enterprise': the plan's name as it is written; '' when unknown. */
export function planName(plan: string): string {
  return capitalize(plan)
}

/** The command that refreshes an account's login, to copy: Claude Code on that account, once. */
export function refreshCommand(configDir: string): string {
  return configDir ? `CLAUDE_CONFIG_DIR=${configDir.replace(/^\/Users\/[^/]+/, '~')} claude` : 'claude'
}

/** A window's name, as people say it: 'Session', 'Week', or the model it counts ('Fable'). */
export function nameOf(w: PlanWindow): string {
  if (w.kind === 'session') return t('footer.session')
  if (w.kind === 'weekly_all') return t('footer.week')
  return w.label
}

/** '16 min', '2 j 3 h' (j for days): what's left before a window resets. */
export function resetIn(iso: string | null): string {
  if (!iso) return ''
  const min = Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 60_000))
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} h ${String(min % 60).padStart(2, '0')}`
  return `${Math.floor(h / 24)} j ${h % 24} h`
}

/** The plan's zones as a gauge draws them, from what a window used: calm up to 80 %, amber up to 95 %, then red. */
export const PLAN_ZONES: Zone[] = [
  { to: 80, tone: 'calm' },
  { to: 95, tone: 'warning' },
  { to: 100, tone: 'danger' },
]

/** A window's tone, from what it used: the same for the bar's gauge and the card's. */
export const planZone = (percent: number): ZoneTone => zoneAt(percent, PLAN_ZONES)

/**
 * The windows as gauges (Theo, 2026-10-28: « j'aurais mis en plus gros la conso hebdomadaire »): the whole week leads,
 * the session and a model's own week beside it, in that order; without a week, the fullest leads.
 */
export function gaugesOf(windows: PlanWindow[]): { main: PlanWindow | null; others: PlanWindow[] } {
  if (windows.length === 0) return { main: null, others: [] }
  const main = windows.find((x) => x.kind === 'weekly_all') ?? fullest(windows)
  const rank = (x: PlanWindow): number => (x.kind === 'session' ? 0 : 1)
  return { main, others: windows.filter((x) => x !== main).sort((a, b) => rank(a) - rank(b)) }
}

const fullest = (windows: PlanWindow[]): PlanWindow => windows.reduce((a, b) => (b.percent > a.percent ? b : a))

/** A dial's label: 'Session', 'Semaine', or a model's own week ('Fable · semaine'). */
export function dialName(w: PlanWindow): string {
  return w.kind === 'session' || w.kind === 'weekly_all' ? nameOf(w) : t('desktop.dial.scoped', { name: w.label })
}

/** A window inside a sentence: 'la session', 'la semaine', 'la semaine Fable'. */
function theWindow(w: PlanWindow): string {
  if (w.kind === 'session') return t('desktop.dial.the.session')
  if (w.kind === 'weekly_all') return t('desktop.dial.the.week')
  return t('desktop.dial.the.scoped', { name: w.label })
}

/**
 * What I say of the plan, in one line and in my voice: where the margin is and what is nearly full ('J'ai de la marge
 * pour la session, mais la semaine Fable est presque pleine.'); '' without a window.
 */
export function planVerdict(windows: PlanWindow[]): string {
  if (windows.length === 0) return ''
  const main = fullest(windows)
  const percent = Math.round(main.percent)
  const critical = theWindow(main)
  const zone = planZone(main.percent)
  if (main.percent >= 100 && main.resetsAt) return capitalize(t('desktop.dial.verdict.full', { critical, reset: resetIn(main.resetsAt) }))
  if (zone === 'calm') return t('desktop.dial.verdict.calm', { critical, percent })
  const calm = windows.filter((x) => planZone(x.percent) === 'calm').sort((a, b) => a.percent - b.percent)[0]
  if (calm) return t(zone === 'danger' ? 'desktop.dial.verdict.marginDanger' : 'desktop.dial.verdict.marginWarning', { calm: theWindow(calm), critical, percent })
  return t(zone === 'danger' ? 'desktop.dial.verdict.tightDanger' : 'desktop.dial.verdict.tightWarning', { critical, percent })
}
