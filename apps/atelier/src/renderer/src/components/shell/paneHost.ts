import { createContext } from 'react'

/** The view a piece of the screen is drawn in when several are side by side: a question's window covers it, not the window. */
export const PaneHost = createContext<HTMLElement | null>(null)
