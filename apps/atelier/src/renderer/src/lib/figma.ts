import { useEffect, useState } from 'react'
import type { FichierFigma } from '../../../shared/outils'

/**
 * Figma vu du rendu. Les appels passent par le processus principal ; un atelier
 * lancé avant leur arrivée ne les a pas encore (le rendu se recharge seul, le
 * processus principal non). On le dit au lieu de planter.
 */
export const figmaDisponible = (): boolean => typeof window.atelier.fichiersFigma === 'function'

export async function fichiersFigma(projet: string): Promise<FichierFigma[]> {
  if (!figmaDisponible() || !projet) return []
  try {
    return await window.atelier.fichiersFigma(projet)
  } catch {
    // La base n'a pas encore passé la migration.
    return []
  }
}

/** Les fichiers Figma d'un projet, relus quand `cle` change. */
export function useFichiersFigma(projet: string, cle = 0): FichierFigma[] {
  const [l, setL] = useState<FichierFigma[]>([])
  useEffect(() => {
    let vivant = true
    void fichiersFigma(projet).then((r) => vivant && setL(r))
    return () => {
      vivant = false
    }
  }, [projet, cle])
  return l
}
