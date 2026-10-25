import { useEffect, useState } from 'react'
import { t } from '../../../shared/i18n'
import type { PlanReading, PlanWindow } from '../../../shared/types'

export type { PlanReading, PlanWindow }

/**
 * The Claude plan as the main process last read it (main/planUsage.ts): read every thirty seconds, and at once when
 * the account changes in Réglages (`plan:changed`). Null before the first answer.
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

/** « Max », « Pro », « Team », « Enterprise »: the plan's name as it is written; '' when unknown. */
export function planName(plan: string): string {
  return plan ? plan.charAt(0).toUpperCase() + plan.slice(1) : ''
}

/** « forfait Max », or « forfait inconnu » when `always`: the fact beside the model, the gauge's title. */
export function planFact(reading: PlanReading | null, always = false): string {
  const name = planName(reading?.plan ?? '')
  if (name) return t('footer.plan', { name })
  return always ? t('footer.planUnknown') : ''
}

/** The command that refreshes an account's login, to copy: Claude Code on that account, once. */
export function refreshCommand(configDir: string): string {
  return configDir ? `CLAUDE_CONFIG_DIR=${configDir.replace(/^\/Users\/[^/]+/, '~')} claude` : 'claude'
}

/** A window's name, as people say it: « Session », « Semaine », or the model it counts (« Fable »). */
export function nameOf(w: PlanWindow): string {
  if (w.kind === 'session') return t('footer.session')
  if (w.kind === 'weekly_all') return t('footer.week')
  return w.label
}

/** « 16 min », « 2 j 3 h »: what's left before a window resets. */
export function resetIn(iso: string | null): string {
  if (!iso) return ''
  const min = Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 60_000))
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} h ${String(min % 60).padStart(2, '0')}`
  return `${Math.floor(h / 24)} j ${h % 24} h`
}
