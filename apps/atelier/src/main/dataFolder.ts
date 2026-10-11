import { join } from 'node:path'

/**
 * The app's display name. It shows in the menu bar, the Dock and the window
 * title. The code keeps its old name (`apps/atelier`, `ATELIER_BASE`…).
 */
export const APP_NAME = 'Jarvis'

/**
 * The data folder, pinned to its historical name.
 *
 * Electron derives `userData` from the app's name: `productName` in
 * package.json, else `name`, or `app.setName`. Renaming the tool to Jarvis
 * would silently move it from `…/Application Support/ignobles-atelier/` to
 * `…/Application Support/Jarvis/`, and the app would start on an EMPTY base:
 * every ticket, session and setting gone. So the folder is set by hand, from
 * `appData`, before anything reads it — the database, the drafts, and the
 * single-instance lock all live there.
 *
 * Never change this string: it is where the user's data already is.
 */
export const DATA_FOLDER = 'ignobles-atelier'

export const dataFolder = (appData: string): string => join(appData, DATA_FOLDER)
