// Where the Design page should look when something outside it asks (a question's « Voir sur le canevas »): a
// deliverable, its section, the frames to mark.
import { useEffect, useState } from 'react'

/** A place on a project's Design page; `n` tells two asks for the same place apart. */
export type DesignFocus = { project: string; deliverable: string; section?: string; frames: string[]; n: number }

/** How long an ask waits for its Design page to show (opened beside just now, it mounts after). */
const FRESH_MS = 5_000

let last: DesignFocus | null = null
const listeners = new Set<(f: DesignFocus) => void>()

/** Asks the project's Design page to show this place; a page already open goes there, one opening finds it. */
export function focusDesign(f: Omit<DesignFocus, 'n'>): void {
  last = { ...f, n: Date.now() }
  for (const l of listeners) l(last)
}

/** The place the project's Design page was last asked to show, while fresh, then each new ask. */
export function useDesignFocus(project: string): DesignFocus | null {
  const [focus, setFocus] = useState<DesignFocus | null>(() => (last && last.project === project && Date.now() - last.n < FRESH_MS ? last : null))
  useEffect(() => {
    const on = (f: DesignFocus): void => {
      if (f.project === project) setFocus(f)
    }
    listeners.add(on)
    return () => void listeners.delete(on)
  }, [project])
  return focus
}
