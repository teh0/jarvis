import { useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { ChevronDown } from '@/components/design/icons'

/**
 * Two proposals of a mission's salon, side by side until one wins (Theo, 2026-10-27: « deux propositions pour
 * décider »): A, the mission's page made clean — the conversation and its board beside it —; B, the mission as a salon —
 * the conversation full width, its tickets as threads in the right panel. The choice is remembered; the pill that
 * switches only exists in development.
 */
export type MissionVariant = 'a' | 'b'
const KEY = 'jarvis.mission.variant'
const VARIANTS: MissionVariant[] = ['a', 'b']

const readVariant = (): MissionVariant => {
  try {
    return localStorage.getItem(KEY) === 'b' ? 'b' : 'a'
  } catch {
    return 'a'
  }
}

export function useMissionVariant(): [MissionVariant, (v: MissionVariant) => void] {
  const [v, setV] = useState<MissionVariant>(readVariant)
  const set = (next: MissionVariant): void => {
    setV(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      /* private window: not remembered */
    }
  }
  return [v, set]
}

/** Whether the switcher shows: never in a built Jarvis. */
export const SHOW_SWITCHER = !import.meta.env.PROD

/**
 * The prototype's switcher, floating at the bottom of the salon above its box: dashed, in the planner's violet, so it
 * is never read as part of the design. ‹ › or ← → when nothing is being typed.
 */
export function VariantSwitcher({ value, onChange }: { value: MissionVariant; onChange: (v: MissionVariant) => void }): React.JSX.Element {
  const step = (d: number): void => onChange(VARIANTS[(VARIANTS.indexOf(value) + d + VARIANTS.length) % VARIANTS.length])
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
      const el = document.activeElement
      if (el instanceof HTMLElement && (el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role=dialog], [role=menu]') || el.isContentEditable)) return
      e.preventDefault()
      step(e.key === 'ArrowLeft' ? -1 : 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const arrow = 'grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--viz-7)_30%,transparent)]'
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[104px] z-40 flex justify-center">
      <div
        role="group"
        aria-label={t('missionSalon.variant.label')}
        className="pointer-events-auto flex h-9 items-center gap-1 rounded-full border border-dashed px-1 font-mono text-small shadow-shell backdrop-blur"
        style={{ borderColor: 'color-mix(in oklab, var(--viz-7) 70%, white)', background: 'color-mix(in oklab, var(--viz-7) 22%, var(--shell-rail))', color: 'color-mix(in oklab, var(--viz-7), white 70%)' }}
      >
        <button type="button" className={arrow} onClick={() => step(-1)} title={t('missionSalon.variant.prev')} aria-label={t('missionSalon.variant.prev')}>
          <ChevronDown className="size-4 rotate-90" />
        </button>
        <span className="px-1.5 whitespace-nowrap">{t(value === 'a' ? 'missionSalon.variant.a' : 'missionSalon.variant.b')}</span>
        <span className="opacity-70">{VARIANTS.indexOf(value) + 1}/{VARIANTS.length}</span>
        <button type="button" className={arrow} onClick={() => step(1)} title={t('missionSalon.variant.next')} aria-label={t('missionSalon.variant.next')}>
          <ChevronDown className="size-4 -rotate-90" />
        </button>
      </div>
    </div>
  )
}
