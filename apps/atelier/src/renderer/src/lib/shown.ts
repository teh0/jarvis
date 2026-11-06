// Whether a view is the one on screen, or one kept alive behind it (shell/keptViews.tsx).
import { createContext, useContext } from 'react'

/** A view kept behind the one on screen keeps still: no keys heard, no focus taken. */
export const Shown = createContext(true)
export const useShown = (): boolean => useContext(Shown)
