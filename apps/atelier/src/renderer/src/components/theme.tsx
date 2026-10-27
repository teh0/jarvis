import { createContext, useContext, useState } from 'react'
import { DEFAULT_APPEARANCE, applyAppearance, mergeAppearance, type Appearance } from '../../../shared/appearance'

/**
 * The theme and the density (Settings › Appearance), the one place that puts them on <html>: kept in Jarvis's settings,
 * read before the first paint (main.tsx), changed at once without reloading. Portals live under <html>, so they follow.
 */
export function readAppearance(): Appearance {
  try {
    return window.atelier.appearanceNow()
  } catch {
    return DEFAULT_APPEARANCE
  }
}

/** On <html>: the colour roles and the spacing switch with its classes. */
export const showAppearance = (a: Appearance): void => applyAppearance(document.documentElement, a)

type AppearanceState = { appearance: Appearance; change: (c: Partial<Appearance>) => void }
const AppearanceContext = createContext<AppearanceState>({ appearance: DEFAULT_APPEARANCE, change: () => {} })

export function AppearanceProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [appearance, setAppearance] = useState<Appearance>(readAppearance)
  const change = (c: Partial<Appearance>): void => {
    const next = mergeAppearance(appearance, c)
    showAppearance(next)
    setAppearance(next)
    void window.atelier.setAppearance(next)
  }
  return <AppearanceContext.Provider value={{ appearance, change }}>{children}</AppearanceContext.Provider>
}

export const useAppearance = (): AppearanceState => useContext(AppearanceContext)
