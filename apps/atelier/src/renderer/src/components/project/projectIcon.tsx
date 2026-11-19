import { useEffect, useState } from 'react'
import type { ProjectIcon } from '../../../../shared/projectIcon'

type LoadedIcon = ProjectIcon | null

/**
 * Icons already read, by project. A page shows dozens of them (one per card):
 * the repo is read only once, until the icon is changed (`forgetProjectIcon`).
 */
const loaded = new Map<string, Promise<LoadedIcon>>()
const listeners = new Set<(project: string) => void>()

function readIcon(project: string): Promise<LoadedIcon> {
  let p = loaded.get(project)
  if (!p) {
    // An atelier started before this function doesn't have the call yet: the initial is enough.
    p = window.atelier.projectIcon
      ? window.atelier.projectIcon(project).catch(() => null)
      : Promise.resolve(null)
    loaded.set(project, p)
  }
  return p
}

/** The icon changed (an image, a path): every square of the project reads it again. */
export function forgetProjectIcon(project: string): void {
  loaded.delete(project)
  for (const l of listeners) l(project)
}

export function useProjectIcon(project: string): LoadedIcon {
  const [icon, setIcon] = useState<LoadedIcon>(null)
  const [round, setRound] = useState(0)
  useEffect(() => {
    const l = (p: string): void => {
      if (p === project) setRound((r) => r + 1)
    }
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  }, [project])
  useEffect(() => {
    let alive = true
    void readIcon(project).then((i) => alive && setIcon(i))
    return () => {
      alive = false
    }
  }, [project, round])
  return icon
}
