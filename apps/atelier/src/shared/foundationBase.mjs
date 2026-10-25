import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The branch a project's tickets start from and their PRs target: the `base:` line of `.jarvis/jarvis.yaml`
 * (« tickets start from dev and their PRs target it; main only receives releases »). Read here by the MCP server,
 * which makes a mission's folder at the go, and through the foundation's full parse by the main process
 * (main/foundation.ts): one line, two readers, the same answer. Missing: '' and the repo's default branch is used.
 */
export function baseBranchOf(repo) {
  const file = join(repo, '.jarvis', 'jarvis.yaml')
  if (!existsSync(file)) return ''
  try {
    return /^base:\s*([^\s#]+)/m.exec(readFileSync(file, 'utf8'))?.[1].replace(/^['"]|['"]$/g, '') ?? ''
  } catch {
    return ''
  }
}
