import { useEffect, useState } from 'react'

type LoadedIcon = { source: 'image' | 'repo'; url: string } | null

/**
 * Icons already read, by project. A page shows dozens of them (one per card):
 * the repo is read only once.
 */
const loaded = new Map<string, Promise<LoadedIcon>>()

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

export function useProjectIcon(project: string): LoadedIcon {
  const [icon, setIcon] = useState<LoadedIcon>(null)
  useEffect(() => {
    let alive = true
    void readIcon(project).then((i) => alive && setIcon(i))
    return () => {
      alive = false
    }
  }, [project])
  return icon
}
