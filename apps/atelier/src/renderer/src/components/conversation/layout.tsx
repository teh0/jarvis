// The thread's layout: a classic AI chat's — your words in a bubble on the right, mine across a centred column, no
// faces —, always (Theo, 2026-12-14: « je veux la nouvelle tout le temps »); the team view keeps Discord's.
import { createContext, useContext } from 'react'

/** Whether the thread is drawn in the classic layout, for its lines and its box (stream.tsx, composer.tsx). */
export const Classic = createContext(false)
export const useClassic = (): boolean => useContext(Classic)
