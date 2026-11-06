// A folder's git facts read when they move, never on a timer (main/gitWatch.ts).
import { useEffect, useRef } from 'react'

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
