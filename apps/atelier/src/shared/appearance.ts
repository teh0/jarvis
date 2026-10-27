/**
 * How Jarvis looks to the person (Réglages › Apparence, ticket 07 of « base solide »): a theme — Cendre (Discord's
 * Ash), Sombre, Onyx — and a density — compacte, normale, aérée. Kept in Jarvis's settings (main process), read
 * before the first paint, and shown as two classes on <html> (`theme-*`, `density-*`): tokens.css reassigns the
 * colour roles per theme, density.css the named spacing and the row heights per density. Never the layout.
 */
export const THEMES = ['ash', 'dark', 'onyx'] as const
export type ThemeId = (typeof THEMES)[number]
export const DENSITIES = ['compact', 'default', 'cozy'] as const
export type Density = (typeof DENSITIES)[number]
export type Appearance = { theme: ThemeId; density: Density }

export const DEFAULT_APPEARANCE: Appearance = { theme: 'ash', density: 'default' }

const known = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => (list.includes(v as T) ? (v as T) : fallback)

/** A change merged into what is kept; an unknown value leaves its part as it was. */
export function mergeAppearance(kept: Appearance, change: Partial<Appearance>): Appearance {
  return { theme: known(THEMES, change.theme, kept.theme), density: known(DENSITIES, change.density, kept.density) }
}

/** What the settings store keeps (JSON), read leniently: a missing or unknown part falls back to the default. */
export function appearanceOf(raw: string): Appearance {
  try {
    const v = JSON.parse(raw) as Partial<Appearance> | null
    return v && typeof v === 'object' ? mergeAppearance(DEFAULT_APPEARANCE, v) : DEFAULT_APPEARANCE
  } catch {
    return DEFAULT_APPEARANCE
  }
}

/** The root's classes: one theme, one density. */
export const appearanceClasses = (a: Appearance): string[] => [`theme-${a.theme}`, `density-${a.density}`]

/** Puts them on the root (<html>, so portals follow), taking off any other theme or density; other classes stay. */
export function applyAppearance(root: { classList: { add: (...t: string[]) => void; remove: (...t: string[]) => void } }, a: Appearance): void {
  root.classList.remove(...THEMES.map((x) => `theme-${x}`), ...DENSITIES.map((x) => `density-${x}`))
  root.classList.add(...appearanceClasses(a))
}
