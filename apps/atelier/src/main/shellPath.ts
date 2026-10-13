import { execFileSync } from 'node:child_process'

/**
 * Jarvis.app opened from the Finder gets the system's bare PATH
 * (/usr/bin:/bin…): no `claude`, `git`, `gh`, `pnpm`. It takes the PATH of the
 * person's login shell instead, the one their terminal has.
 */
export function adoptLoginPath(): void {
  if (process.platform !== 'darwin') return
  try {
    const shell = process.env.SHELL || '/bin/zsh'
    const out = execFileSync(shell, ['-ilc', 'printf "__PATH__%s__PATH__" "$PATH"'], { encoding: 'utf8', timeout: 8000 })
    const found = /__PATH__(.*?)__PATH__/.exec(out)?.[1]
    if (found) process.env.PATH = found
  } catch {
    // The shell didn't answer: the bare PATH stays, and the sessions say what they can't find.
  }
}
