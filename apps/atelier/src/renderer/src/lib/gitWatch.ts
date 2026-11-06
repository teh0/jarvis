// A folder's git facts read when they move, never on a timer (main/gitWatch.ts).
import { useEffect, useRef, useState } from 'react'
import type { RepoState } from '../../../shared/types'

/** Told each time the folder's git state moves, inside an effect that reads more than the folder; the returned function lets go. */
export function onGitChange(cwd: string, changed: () => void): () => void {
  const git = window.atelier.git
  if (!cwd || !git) return () => undefined
  void git.watch(cwd)
  const off = git.onChanged((c) => c === cwd && changed())
  return () => {
    off()
    void git.unwatch(cwd)
  }
}

/**
 * `read` once, then each time the folder's git state moves — a session's edit or commit, the person's own in their
 * editor, a branch changed —: what used to be asked every few seconds is asked when there is something new.
 */
export function useGitWatch(cwd: string, read: () => void): void {
  const latest = useRef(read)
  latest.current = read
  useEffect(() => {
    if (!cwd) return
    latest.current()
    return onGitChange(cwd, () => latest.current())
  }, [cwd])
}

/** A folder's git — its branch, its distance to its remote, what lies uncommitted — read again when it moves; null until known. */
export function useRepoState(cwd: string): RepoState | null {
  const [s, setS] = useState<RepoState | null>(null)
  useEffect(() => setS(null), [cwd])
  useGitWatch(cwd, () => void window.atelier.git?.state(cwd).then(setS).catch(() => undefined))
  return s
}
