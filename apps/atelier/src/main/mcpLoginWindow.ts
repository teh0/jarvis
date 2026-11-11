import { BrowserWindow } from 'electron'
import type { LoginWindow } from './mcpLogin.js'

/**
 * A server's sign-in page in a small window of Jarvis (main/mcpLogin.ts), as the pop-out page of the panel is one: its
 * own storage, kept (`persist:mcp-login`), so a provider already signed into in it asks only to allow. Where the
 * provider sends it back (Claude Code's `localhost` callback) is caught before it loads — redirected to or navigated
 * to — and handed over; one that loads anyway was received by Claude Code's own listener.
 */
export function loginWindowOpener(title: string): LoginWindow {
  return (authUrl, isCallback) => {
    const w = new BrowserWindow({ width: 560, height: 760, title, webPreferences: { partition: 'persist:mcp-login', sandbox: true, contextIsolation: true } })
    w.setMenuBarVisibility(false)
    let finish: (v: { caught: string } | 'reached' | null) => void = () => undefined
    const done = new Promise<{ caught: string } | 'reached' | null>((resolve) => {
      let over = false
      finish = (v) => {
        if (over) return
        over = true
        resolve(v)
      }
    })
    const catchIt = (e: { preventDefault: () => void }, url: string): void => {
      if (!isCallback(url)) return
      e.preventDefault()
      finish({ caught: url })
      if (!w.isDestroyed()) w.close()
    }
    w.webContents.on('will-redirect', (e, url) => catchIt(e, url))
    w.webContents.on('will-navigate', (e, url) => catchIt(e, url))
    w.webContents.on('did-navigate', (_e, url) => {
      if (!isCallback(url)) return
      finish('reached')
      setTimeout(() => !w.isDestroyed() && w.close(), 1500)
    })
    // A page that opens another window (a provider's « continue with Google ») opens it here, in the same storage.
    w.webContents.setWindowOpenHandler(() => ({ action: 'allow', overrideBrowserWindowOptions: { webPreferences: { partition: 'persist:mcp-login', sandbox: true, contextIsolation: true } } }))
    w.on('closed', () => finish(null))
    void w.loadURL(authUrl).catch(() => undefined)
    return { done, close: () => !w.isDestroyed() && w.close() }
  }
}
