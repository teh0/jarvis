/**
 * What holds a worktree: a mission (still going, or done), a project's setup under way, or nothing — a leftover.
 * Only a leftover, or a done mission's, can be deleted from the list: a live one is deleted with its mission.
 */
export type WorktreeUse =
  | { kind: 'mission'; number: number | null; title: string; status: string; project: string }
  | { kind: 'setup'; project: string }
  | { kind: 'none' }

/** One worktree as Réglages › Dossiers lists it. `unpushed` is null when its repository has no remote. */
export type WorktreeFacts = {
  path: string
  project: string
  folder: string
  branch: string
  size: number
  changed: number
  unpushed: number | null
  /** false when its `.git` points to a repository entry that is gone: git can't say what it holds any more */
  linked: boolean
  modifiedAt: string
  use: WorktreeUse
  /** the declared project it belongs to, for its square and its name; absent when Jarvis no longer knows it */
  owner?: { path: string; name: string }
}

/** Whether the list lets one delete it: nothing holds it, or its mission is over. */
export const deletable = (w: WorktreeFacts): boolean => w.use.kind === 'none' || (w.use.kind === 'mission' && w.use.status === 'done')

/** What « Delete the leftovers » takes: deletable, nothing that was never committed, and git still knows it. */
export const leftovers = (list: WorktreeFacts[]): WorktreeFacts[] => list.filter((w) => w.use.kind === 'none' && w.changed === 0 && w.linked)

/** A project's worktrees on the list: its owner when Jarvis knows it, their total size, the biggest first. */
export type WorktreeGroup = { key: string; name: string; owner?: { path: string; name: string }; size: number; worktrees: WorktreeFacts[] }

/** The worktrees by project, the heaviest project first, each one's worktrees the heaviest first. */
export function byProject(list: WorktreeFacts[]): WorktreeGroup[] {
  const groups = new Map<string, WorktreeGroup>()
  for (const w of list) {
    const key = w.owner?.path ?? w.project
    const g = groups.get(key) ?? { key, name: w.owner?.name ?? w.project, owner: w.owner, size: 0, worktrees: [] }
    g.size += w.size
    g.worktrees.push(w)
    groups.set(key, g)
  }
  return [...groups.values()].map((g) => ({ ...g, worktrees: [...g.worktrees].sort((a, b) => b.size - a.size) })).sort((a, b) => b.size - a.size)
}
