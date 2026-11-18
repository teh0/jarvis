/**
 * A project's default branch on the Mac against its remote (Theo, 2026-11-18: the setup's PR merged on GitHub, his
 * clone's `main` ten commits behind, Jarvis still said « à appliquer »): how far behind it is, whether it can be brought
 * up to date — only ever a fast-forward, on a clean tree, on that very branch — and, for a setup, whether its PR is merged.
 * Read by the main process (main/mainSync.ts); the decisions here are pure.
 */
export type MainSync = {
  /** the default branch, as the remote names it */
  base: string
  /** the project has a remote at all */
  remote: boolean
  /** the branch checked out on the Mac */
  current: string
  /** commits on the remote's default branch the Mac's lacks */
  behind: number
  /** commits on the Mac's default branch the remote lacks */
  ahead: number
  /** nothing tracked is changed on the Mac (an untracked file blocks nothing: git refuses itself if one is in the way) */
  clean: boolean
  /** the setup's branch: merged into the remote's default branch, the pull request's link when one is known; null without one */
  setup: { merged: boolean; url: string } | null
}

/** Why the default branch can't be brought up to date now; '' when it can. */
export type UpdateRefusal = '' | 'noRemote' | 'branch' | 'dirty' | 'diverged' | 'upToDate'

/**
 * Whether « Mettre à jour main » may run: never on another branch, never over changes in progress, never when the Mac
 * has commits of its own on it (that would be a merge) — and nothing to do when nothing is behind.
 */
export function updateRefusal(s: MainSync): UpdateRefusal {
  if (!s.remote) return 'noRemote'
  if (s.current !== s.base) return 'branch'
  if (!s.clean) return 'dirty'
  if (s.behind === 0) return 'upToDate'
  if (s.ahead > 0) return 'diverged'
  return ''
}

/** Where a setup over stands (`setupStage`). */
export type SetupStage = 'local' | 'open' | 'merge' | 'update'

/**
 * Where a setup over stands, for the sidebar's word: a project with no remote yet, to put on GitHub or keep on the Mac
 * (`local`); its PR still to open (`open`), opened and not merged yet (`merge`), merged on GitHub but not on the Mac
 * yet (`update`).
 */
export function setupStage(s: MainSync | null): SetupStage {
  if (s && !s.remote) return 'local'
  if (s?.setup?.merged) return 'update'
  return s?.setup?.url ? 'merge' : 'open'
}
