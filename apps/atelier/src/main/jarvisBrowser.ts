import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, session as sessions, webContents } from 'electron'
import { startBrowserRelay, tokenOf, type Who } from './browserRelay.js'
import { folderOf } from './draft.js'

/**
 * Jarvis's browser, open to its sessions (main/browserRelay.ts): which pages are the browser panel's, and where the
 * debugging port is. The device's screen is a page too (the simulator's stream), never handed to a session.
 */
const DEVICE = 'persist:apercu-discussion-device'
/** The design tool's page (OpenPencil): sessions drive it by its own MCP, never as a page to click through. */
const DESIGN = 'persist:apercu-discussion-design'

/** Jarvis's debugging port: the one asked (`ATELIER_CDP`), or the free one Chromium took and wrote down. */
const upstream = (): string | null => {
  if (process.env.ATELIER_CDP) return `http://127.0.0.1:${process.env.ATELIER_CDP}`
  try {
    const port = readFileSync(join(app.getPath('userData'), 'DevToolsActivePort'), 'utf8').split('\n')[0].trim()
    return /^\d+$/.test(port) ? `http://127.0.0.1:${port}` : null
  } catch {
    return null
  }
}

/** A webview's target id, asked once of its own debugger. */
const targetIds = new Map<number, string>()
const targetOf = async (wc: Electron.WebContents): Promise<string | null> => {
  const known = targetIds.get(wc.id)
  if (known) return known
  try {
    const attached = wc.debugger.isAttached()
    if (!attached) wc.debugger.attach('1.3')
    const r = (await wc.debugger.sendCommand('Target.getTargetInfo')) as { targetInfo?: { targetId?: string } }
    if (!attached) wc.debugger.detach()
    const id = r.targetInfo?.targetId ?? null
    if (id) {
      targetIds.set(wc.id, id)
      wc.once('destroyed', () => targetIds.delete(wc.id))
    }
    return id
  } catch {
    return null
  }
}

const pages = async (): Promise<Set<string>> => {
  const hidden = [sessions.fromPartition(DEVICE), sessions.fromPartition(DESIGN)]
  const views = webContents.getAllWebContents().filter((wc) => !wc.isDestroyed() && wc.getType() === 'webview' && !hidden.includes(wc.session))
  return new Set((await Promise.all(views.map(targetOf))).filter((id): id is string => id !== null))
}

let port: number | null = null

/** The relay, started once Electron is ready; `open` puts the browser panel in front of the person. */
export async function startJarvisBrowser(open: (url: string, who: Who) => void): Promise<void> {
  port = (await startBrowserRelay({ upstream, pages, open, log: (line) => console.log(line) })).port
}

/** Playwright MCP: bundled beside the app (build:browser), or the dev's node_modules. */
const playwrightMcp = (): string | null =>
  [join(process.resourcesPath ?? '', 'mcp', 'browser', 'node_modules', '@playwright', 'mcp', 'cli.js'), join(app.getAppPath(), 'node_modules', '@playwright', 'mcp', 'cli.js')].find(existsSync) ?? null

/**
 * A session's `browser` server: Playwright MCP plugged into its own address on the relay, so its clicks land in the
 * browser panel. Its snapshots and screenshots go to the session's folder, never the repo. Nothing before the relay runs.
 */
export function browserServer(folder: string, who: Who): Record<string, unknown> {
  const cli = playwrightMcp()
  if (!port || !cli) return {}
  return {
    // Prefixed: a project may declare its own `browser` server, which ours would otherwise replace.
    'jarvis-browser': {
      command: process.execPath,
      args: [cli, '--cdp-endpoint', `http://127.0.0.1:${port}/s/${tokenOf(who)}`, '--output-dir', join(folderOf(folder), 'browser')],
      env: { ELECTRON_RUN_AS_NODE: '1' },
    },
  }
}
