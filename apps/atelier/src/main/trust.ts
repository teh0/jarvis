import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

/**
 * Mark a folder Jarvis owns as trusted by Claude Code, before a session starts
 * in it. Otherwise an interactive session opens on « Do you trust this
 * folder? » and waits there forever, with nothing on the screen to say so —
 * the creation session's folder is new each time.
 *
 * Only for folders Jarvis made: never a project's. The file is read and
 * rewritten in one go (temp file, then rename), and only this one key changes.
 */
export function trustFolder(folder: string, configPath = join(homedir(), '.claude.json')): void {
  let config: Record<string, unknown> = {}
  if (existsSync(configPath)) {
    try {
      config = JSON.parse(readFileSync(configPath, 'utf8'))
    } catch {
      return // an unreadable config is not ours to rewrite
    }
  }
  const projects = (config.projects ?? {}) as Record<string, Record<string, unknown>>
  if (projects[folder]?.hasTrustDialogAccepted === true) return
  projects[folder] = { ...(projects[folder] ?? {}), hasTrustDialogAccepted: true }
  config.projects = projects
  const tmp = `${configPath}.jarvis-${process.pid}`
  writeFileSync(tmp, JSON.stringify(config, null, 2), 'utf8')
  renameSync(tmp, configPath)
}
