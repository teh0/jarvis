import { t } from '../../../shared/i18n'

/** The Claude plan's windows, as the main process reads them: the session's five hours, the week, a model's own week. */
export type PlanWindow = Awaited<ReturnType<Window['atelier']['footer']>>['plan'][number]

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
