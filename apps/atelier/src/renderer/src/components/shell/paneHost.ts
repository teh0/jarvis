import { createContext } from 'react'
import type { Place } from '@/components/shell/place'

/** The view a piece of the screen is drawn in when several are side by side: a question's window covers it, not the window. */
export const PaneHost = createContext<HTMLElement | null>(null)

/** The views on screen, side by side or the one alone: a page knows what stands beside it (the MCP page, its discussion). */
export const ShownViews = createContext<Place[]>([])
