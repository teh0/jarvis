import { useEffect, useState } from 'react'
import type { FigmaFile } from '../../../shared/outils'

/**
 * Figma as seen from the renderer. Calls go through the main process; an
 * atelier started before they existed doesn't have them yet (the renderer
 * reloads itself, the main process doesn't). Say so instead of crashing.
 */
export const isFigmaAvailable = (): boolean => typeof window.atelier.figmaFiles === 'function'

export async function loadFigmaFiles(project: string): Promise<FigmaFile[]> {
  if (!isFigmaAvailable() || !project) return []
  try {
    return await window.atelier.figmaFiles(project)
  } catch {
    // The database hasn't run the migration yet.
    return []
  }
}

/** A project's Figma files, read again when `reloadKey` changes. */
export function useFigmaFiles(project: string, reloadKey = 0): FigmaFile[] {
  const [l, setL] = useState<FigmaFile[]>([])
  useEffect(() => {
    let alive = true
    void loadFigmaFiles(project).then((r) => alive && setL(r))
    return () => {
      alive = false
    }
  }, [project, reloadKey])
  return l
}
