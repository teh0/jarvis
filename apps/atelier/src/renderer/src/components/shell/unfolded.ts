// The projects unfolded in the sidebar, several at once as Linear's teams (Theo, 2026-11-04: « quand je clique sur un
// projet, ça ferme l'autre projet ouvert »), remembered across launches, and the missions of each, read every two seconds.
import { useEffect, useRef, useState } from 'react'
import { same, usePoll } from '@/lib/poll'
import type { Mission } from '../../lib/missions'
import { keep, read } from '@/components/shell/place'

const UNFOLDED = 'jarvis.shell.unfolded'

export function useUnfolded(here: string | null): {
  isOpen: (project: string) => boolean
  fold: (project: string) => void
  unfold: (project: string) => void
  missionsOf: (project: string | null) => Mission[] | null
} {
  const [unfolded, setUnfolded] = useState<string[]>(() => read<string[]>(UNFOLDED, []))
  const set = (next: string[]): void => {
    setUnfolded(next)
    keep(UNFOLDED, next)
  }
  // The project put on screen unfolds; the others stay as they were.
  const unfold = (project: string): void => {
    if (!unfolded.includes(project)) set([...unfolded, project])
  }
  useEffect(() => {
    if (here) unfold(here)
  }, [here]) // eslint-disable-line react-hooks/exhaustive-deps

  const [missions, setMissions] = useState<Record<string, Mission[]>>({})
  const held = useRef(missions)
  const key = unfolded.join('\n')
  // A project's list the same as before keeps the shell as it was drawn, without handing React an update (lib/poll.ts).
  usePoll(
    (alive) =>
      unfolded.forEach(
        (p) =>
          void window.atelier.mission
            .list(p)
            .then((l) => {
              if (!alive() || same(held.current[p], l)) return
              held.current = { ...held.current, [p]: l }
              setMissions(held.current)
            })
            .catch(() => undefined),
      ),
    2000,
    [key],
  )

  return {
    isOpen: (project) => unfolded.includes(project),
    fold: (project) => set(unfolded.filter((p) => p !== project)),
    unfold,
    missionsOf: (project) => (project ? (missions[project] ?? null) : null),
  }
}
