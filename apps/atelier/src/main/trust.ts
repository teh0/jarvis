import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

/**
 * Mark a folder Jarvis owns as trusted by Claude Code, before a session starts
 * in it. Otherwise an interactive session opens on "Do you trust this
 * folder?" and waits there forever, with nothing on the screen to say so.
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

/**
 * A Claude Code config ready for an interactive session that nobody watches (main/away.ts): its first-run questions
 * answered — the theme — and its folders trusted: the one it starts in, those it's given (`--add-dir`). A Jarvis account's config was only ever used
 * by the SDK, which asks none of them: its terminal opened on the theme picker and waited there (2026-12-15). The
 * warning on skipped permissions isn't kept here: the terminal's own answer to it is (main/away.ts, `askedAtStart`). Only
 * for a folder a chat already runs in with these rights. Nothing else changes; an unreadable config is left alone.
 */
export function readyForTerminal(folders: string[], configPath: string): void {
  let config: Record<string, unknown> = {}
  if (existsSync(configPath)) {
    try {
      config = JSON.parse(readFileSync(configPath, 'utf8'))
    } catch {
      return
    }
  }
  const projects = (config.projects ?? {}) as Record<string, Record<string, unknown>>
  const ready = config.hasCompletedOnboarding === true && !!config.theme && folders.every((f) => projects[f]?.hasTrustDialogAccepted === true)
  if (ready) return
  for (const f of folders) projects[f] = { ...(projects[f] ?? {}), hasTrustDialogAccepted: true }
  config = { ...config, hasCompletedOnboarding: true, theme: config.theme || 'dark', projects }
  const tmp = `${configPath}.jarvis-${process.pid}`
  writeFileSync(tmp, JSON.stringify(config, null, 2), 'utf8')
  renameSync(tmp, configPath)
}
