import { execFile, execFileSync } from 'node:child_process'
import type { ToolCheck, ToolName } from '../shared/onboarding.js'

/** The commands that install each tool, with Homebrew. */
const INSTALL: Record<ToolName, string> = {
  claude: 'brew install --cask claude-code',
  gh: 'brew install gh',
  git: 'brew install git',
  node: 'brew install node',
}

/** Where a command lives on the PATH Jarvis has (main/shellPath.ts), '' when it isn't there. */
export function which(name: string): string {
  try {
    return execFileSync('/usr/bin/which', [name], { encoding: 'utf8', env: process.env }).trim()
  } catch {
    return ''
  }
}

/** The version a tool prints ('gh version 2.63.0 (2024-11-27)', 'v22.11.0', '2.1.3 (Claude Code)'), null if none. */
export function versionOf(output: string): string | null {
  return /\d+\.\d+(?:\.\d+)?/.exec(output.split('\n')[0] ?? '')?.[0] ?? null
}

const versionAt = (path: string): Promise<string | null> =>
  new Promise((resolve) =>
    execFile(path, ['--version'], { encoding: 'utf8', timeout: 5000, env: process.env }, (e, stdout) => resolve(e ? null : versionOf(stdout))),
  )

/** The tools a session needs, read on this Mac: Claude Code, GitHub's CLI, git, Node. */
export async function checkTools(): Promise<ToolCheck[]> {
  return Promise.all(
    (Object.keys(INSTALL) as ToolName[]).map(async (name) => {
      const path = which(name) || null
      return { name, path, version: path ? await versionAt(path) : null, install: INSTALL[name] }
    }),
  )
}
