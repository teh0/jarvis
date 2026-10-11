import { useEffect, useState } from 'react'
import type { FigmaFile } from '../../../shared/outils'

/**
 * Figma vu du rendu. Les appels passent par le processus principal ; un atelier
 * lancé avant leur arrivée ne les a pas encore (le rendu se recharge seul, le
 * processus principal non). On le dit au lieu de planter.
 */
export const isFigmaAvailable = (): boolean => typeof window.atelier.figmaFiles === 'function'

export async function loadFigmaFiles(project: string): Promise<FigmaFile[]> {
  if (!isFigmaAvailable() || !project) return []
  try {
    return await window.atelier.figmaFiles(project)
  } catch {
    // La base n'a pas encore passé la migration.
    return []
  }
}

/** Les fichiers Figma d'un projet, relus quand `cle` change. */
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
