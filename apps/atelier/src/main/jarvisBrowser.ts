import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, session as sessions, webContents } from 'electron'
import { startBrowserRelay, tokenOf, type Who } from './browserRelay.js'
import { folderOf } from './draft.js'
import { pageKeys } from './pageKeys.js'

/**
 * Jarvis's browser, open to its sessions (main/browserRelay.ts): which pages are the browser panel's, and where the
 * debugging port is. The device's screen is a page too (the simulator's stream), never handed to a session.
 */
const DEVICE = 'persist:apercu-discussion-device'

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

/**
 * Whose each page is: the conversation it is shown beside, its `<webview>`'s `data-owner` in the window around it
 * (shell/panels.ts). Two projects worked on side by side each have their page, and a session never drives the other's
 * (Theo, 2026-12-11: « le simulateur qui fait la démo du projet A s'affiche dans la conv du projet B »).
 */
const ownersIn = async (host: Electron.WebContents): Promise<[number, string][]> =>
  host
    .executeJavaScript(`[...document.querySelectorAll('webview')].map((w) => { try { return [w.getWebContentsId(), w.dataset.owner ?? ''] } catch { return [-1, ''] } })`)
    .catch(() => [])

const pages = async (who: Who): Promise<Set<string>> => {
  const device = sessions.fromPartition(DEVICE)
  const views = webContents.getAllWebContents().filter((wc) => !wc.isDestroyed() && wc.getType() === 'webview' && wc.session !== device)
  const hosts = [...new Set(views.map((wc) => wc.hostWebContents).filter((h): h is Electron.WebContents => !!h && !h.isDestroyed()))]
  const owner = new Map((await Promise.all(hosts.map(ownersIn))).flat())
  const its = views.filter((wc) => owner.get(wc.id) === who.session)
  return new Set((await Promise.all(its.map(targetOf))).filter((id): id is string => id !== null))
}

/**
 * A session types in a page of the panel: the page takes the focus inside Jarvis's window (never raising it over
 * another app), and once it has stopped typing for a moment, the focus goes back where the person had it — their message field
 * keeps its caret.
 */
let gaveBack: NodeJS.Timeout | null = null
const typing = async (targetId: string): Promise<void> => {
  const guest = webContents.getAllWebContents().find((wc) => !wc.isDestroyed() && targetIds.get(wc.id) === targetId)
  if (!guest) return
  if (gaveBack) clearTimeout(gaveBack)
  // Keys follow the focus inside the window around the page, still on the person's field: the page's element there takes
  // it, as a click on it would. Never `webContents.focus()`: on the Mac it brings Jarvis in front of every other app, the
  // field the person was typing in elsewhere losing its focus each time a session types (Theo, 2026-12-11: « ça défocus
  // les inputs de tout mon ordi »).
  const host = guest.hostWebContents
  if (!host || host.isDestroyed()) return
  await host
    .executeJavaScript(`[...document.querySelectorAll('webview')].find((w) => w.getWebContentsId() === ${guest.id})?.focus()`)
    .catch(() => undefined)
  // The person's field is in that window: the focus goes back there, unless they have clicked elsewhere meanwhile.
  gaveBack = setTimeout(() => {
    gaveBack = null
    if (!host.isDestroyed()) host.send('browser:focusBack')
  }, 1500)
}

/** Is this page kept behind another conversation, out of sight? */
const behind = async (guest: Electron.WebContents): Promise<boolean> => {
  const host = guest.hostWebContents
  if (!host || host.isDestroyed()) return false
  const r = await host
    .executeJavaScript(`!![...document.querySelectorAll('webview')].find((w) => w.getWebContentsId() === ${guest.id})?.closest('[inert]')`)
    .catch(() => false)
  return r === true
}

/**
 * A key for a page kept behind another conversation (shell/panels.ts): its `<webview>` is inert there, it can't take the
 * focus, and the keys would land where the person types. Electron hands them to the page itself instead.
 */
const keyInto = async (targetId: string, method: string, params: Record<string, unknown>): Promise<boolean> => {
  const guest = webContents.getAllWebContents().find((wc) => !wc.isDestroyed() && targetIds.get(wc.id) === targetId)
  const keys = guest && (await behind(guest)) ? pageKeys(method, params) : null
  if (!guest || !keys) return false
  for (const k of keys) guest.sendInputEvent(k)
  return true
}

let port: number | null = null

/** The relay, started once Electron is ready; `open` puts the browser panel in front of the person. */
export async function startJarvisBrowser(open: (url: string, who: Who) => void): Promise<void> {
  port = (await startBrowserRelay({ upstream, pages, open, typing, keyInto, log: (line) => console.log(line) })).port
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
