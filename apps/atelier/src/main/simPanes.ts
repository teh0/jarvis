import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { session } from 'electron'

/** The partition the device panel's pages load in (shell/devicePanel, main/jarvisBrowser.ts). */
const DEVICE = 'persist:apercu-discussion-device'

/**
 * serve-sim's page opens its device list and its tools on each side of the phone when the panel is wide enough, and
 * `--panes none` is not passed on to the helper `--detach` starts (serve-sim 0.1.47). Its page reads which panes to open
 * from `window.__SIM_PREVIEW__.initialState.panes`: set to none before its scripts run, the phone shows alone, and its
 * own buttons still open them (Theo, 2026-12-15: « ce serait bien de ne pas les afficher »).
 */
export const PANES_CLOSED = `(() => {
  let value
  Object.defineProperty(window, '__SIM_PREVIEW__', {
    configurable: true,
    get: () => value,
    set: (x) => {
      value = x && typeof x === 'object' ? { ...x, initialState: { ...(x.initialState || {}), panes: x.initialState?.panes ?? [] } } : x
    },
  })
})()`

/** What runs in each page of the device panel before its own scripts: the panes closed, in the page's world. */
export const PRELOAD = `const code = ${JSON.stringify(PANES_CLOSED)}
try {
  require('electron').contextBridge.executeInMainWorld({ func: new Function(code) })
} catch {
  try { (0, eval)(code) } catch {}
}
`

/** Once, Jarvis ready: serve-sim's panes closed in every page the device panel loads. */
export function simPanesClosed(folder: string): void {
  try {
    const file = join(folder, 'sim-panes-preload.js')
    writeFileSync(file, PRELOAD)
    session.fromPartition(DEVICE).registerPreloadScript({ type: 'frame', filePath: file })
  } catch (e) {
    console.error('[simPanes]', e)
  }
}
