import { useEffect, useState } from 'react'
import type { FigmaAccount, FigmaFile } from '../../../shared/figma'

/**
 * Figma as seen from the renderer. Calls go through the main process; an
 * atelier started before they existed doesn't have them yet (the renderer
 * reloads itself, the main process doesn't). Say so instead of crashing.
 */
export const isFigmaAvailable = (): boolean => typeof window.atelier.figmaFiles === 'function'

/** Figma accounts (ticket 18): same rule, their calls came later. */
export const areFigmaAccountsAvailable = (): boolean => typeof window.atelier.figmaAccounts === 'function'

export async function loadFigmaFiles(project: string): Promise<FigmaFile[]> {
  if (!isFigmaAvailable() || !project) return []
  try {
    return await window.atelier.figmaFiles(project)
  } catch {
    // The database hasn't run the migration yet.
    return []
  }
}

export async function loadFigmaAccounts(): Promise<FigmaAccount[]> {
  if (!areFigmaAccountsAvailable()) return []
  try {
    return await window.atelier.figmaAccounts()
  } catch {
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

/** The Figma accounts, read once per mount. */
export function useFigmaAccounts(): FigmaAccount[] {
  const [l, setL] = useState<FigmaAccount[]>([])
  useEffect(() => {
    let alive = true
    void loadFigmaAccounts().then((r) => alive && setL(r))
    return () => {
      alive = false
    }
  }, [])
  return l
}
