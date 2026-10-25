import { execFileSync } from 'node:child_process'

/**
 * Whether a commit exists in a repository: a builder's hand-back names its commit, and the plan's « Committed »
 * box is ticked on that fact, checked here when the folder holds the repository the builder worked in.
 */
export function commitKnown(folder: string, hash: string): boolean {
  if (!folder || !/^[0-9a-f]{7,40}$/i.test(hash)) return false
  try {
    execFileSync('git', ['-C', folder, 'cat-file', '-e', `${hash}^{commit}`], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
