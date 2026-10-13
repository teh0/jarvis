import { existsSync, mkdirSync, renameSync } from 'node:fs'
import { dirname, join } from 'node:path'

/**
 * The app's display name. It shows in the menu bar, the Dock and the window
 * title. The code keeps its old name (`apps/atelier`, `ATELIER_BASE`…).
 */
export const APP_NAME = 'Jarvis'

/**
 * Where Jarvis keeps what it writes on the Mac, under one folder that carries
 * its name (Theo, 2026-10-13): `~/.jarvis` for Jarvis.app, `~/.jarvis-dev` for
 * the Jarvis run from the repo — trying a change never touches the tickets in
 * use, and both can run at once.
 *
 *   data/        the base, the tickets' folders, the settings, the
 *                single-instance lock (Electron's `userData`)
 *   worktrees/   the new tickets' worktrees
 *   build/       the clone the update builds a version in (Jarvis.app only)
 */
export const jarvisHome = (home: string, dev = false): string => join(home, dev ? '.jarvis-dev' : '.jarvis')

export const dataFolder = (home: string, dev = false): string => join(jarvisHome(home, dev), 'data')

export const worktreesFolder = (home: string, dev = false): string => join(jarvisHome(home, dev), 'worktrees')

export const buildFolder = (home: string): string => join(jarvisHome(home), 'build')

/**
 * Where the data used to be: Electron's folder under its historical name.
 * Never change this string: it is where a Jarvis older than 1.0.2 left them.
 */
export const LEGACY_DATA_FOLDER = 'ignobles-atelier'

/**
 * Once, at Jarvis.app's first launch after 1.0.2: its data moves from
 * `Application Support/ignobles-atelier` to `~/.jarvis/data` — projects,
 * tickets, Figma accounts, settings, all of it. A rename on the same disk:
 * instant, nothing copied. Returns the folder to use; on any failure, the old
 * one, so nothing is ever lost.
 */
export function adoptLegacyData(appData: string, target: string): string {
  const legacy = join(appData, LEGACY_DATA_FOLDER)
  if (existsSync(target) || !existsSync(legacy)) return target
  try {
    mkdirSync(dirname(target), { recursive: true })
    renameSync(legacy, target)
    return target
  } catch {
    return legacy
  }
}
