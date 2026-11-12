// Whether the person acted in a view: a message sent, a card answered (shell/tabs.ts — its preview tab is kept then).
import { createContext, useContext } from 'react'

/** What a view calls when the person acts in it; nothing outside the shell. */
export const Acted = createContext<() => void>(() => undefined)
export const useActed = (): (() => void) => useContext(Acted)
