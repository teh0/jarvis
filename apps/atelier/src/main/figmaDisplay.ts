import { app, BrowserWindow, session, shell, safeStorage, type WebContents } from 'electron'
import { chromeUserAgent, isFigmaPage, isGoogleSignIn, isLoginUrl, partitionOf, type FigmaDisplayState } from '../shared/figma.js'
import type { Cipher, Fetch } from './figmaAccounts.js'

/**
 * A Figma account's « Affichage »: its web connection, in a partition of its
 * own (`persist:figma-<slug>`), the one its tickets' Figma tabs use. Figma has
 * no public API that reads a web session: Jarvis looks where figma.com sends
 * it — to /login means signed out (research of 2026-10-11).
 */

/** Electron's keychain encryption, for figmaAccounts.ts. */
export const electronCipher: Cipher = {
  available: () => safeStorage.isEncryptionAvailable(),
  encrypt: (plain) => safeStorage.encryptString(plain),
  decrypt: (encrypted) => safeStorage.decryptString(encrypted),
}

/** Node's fetch, for `/v1/me`: nothing of the request is logged. */
export const nodeFetch: Fetch = async (url, init) => {
  const r = await fetch(url, { headers: init.headers })
  return { status: r.status, json: () => r.json() }
}

/** What a Figma connection presents to the sites it opens: Chrome (see chromeUserAgent). */
export const figmaUserAgent = (): string => chromeUserAgent(app.userAgentFallback)

/** A Figma connection presents Chrome, for its tab and every window it opens. */
export function asChrome(partition: string): void {
  session.fromPartition(partition).setUserAgent(figmaUserAgent())
}

/**
 * Popups from a Figma page: figma.com and Google's sign-in stay in the same
 * connection (the session must come back to the tab), anything else opens in
 * the system browser.
 */
export function figmaPopups(wc: WebContents): void {
  wc.setWindowOpenHandler(({ url }) => {
    const from = wc.getURL()
    if (!isFigmaPage(from) && !isGoogleSignIn(from)) return { action: 'deny' }
    if (isFigmaPage(url) || isGoogleSignIn(url))
      return { action: 'allow', overrideBrowserWindowOptions: { webPreferences: { session: wc.session } } }
    void shell.openExternal(url)
    return { action: 'deny' }
  })
  // The sign-in popup presents Chrome too, and its own popups follow the same rule.
  wc.on('did-create-window', (w) => {
    w.webContents.setUserAgent(figmaUserAgent())
    figmaPopups(w.webContents)
  })
}

/** Is the account's connection signed in? A connection that never saw Figma is not. */
export async function displayState(slug: string): Promise<FigmaDisplayState> {
  const ses = session.fromPartition(partitionOf(slug))
  const cookies = await ses.cookies.get({ domain: 'figma.com' }).catch(() => [])
  if (cookies.length === 0) return 'signedOut'
  // Load figma.com/files out of sight, and see whether it lands on /login.
  asChrome(partitionOf(slug))
  const w = new BrowserWindow({ show: false, webPreferences: { partition: partitionOf(slug) } })
  try {
    return await new Promise<FigmaDisplayState>((resolve) => {
      let settled = false
      const done = (s: FigmaDisplayState): void => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(s)
      }
      const timer = setTimeout(() => done('unknown'), 20_000)
      const look = (url: string): void => {
        if (isLoginUrl(url)) done('signedOut')
      }
      w.webContents.on('did-navigate', (_e, url) => look(url))
      w.webContents.on('did-navigate-in-page', (_e, url) => look(url))
      w.webContents.on('did-redirect-navigation', (_e, url) => look(url))
      // The page may still send to /login by script: give it a moment.
      w.webContents.on('did-finish-load', () =>
        setTimeout(() => {
          const url = w.isDestroyed() ? '' : w.webContents.getURL()
          done(!url ? 'unknown' : isLoginUrl(url) ? 'signedOut' : isFigmaPage(url) ? 'signedIn' : 'unknown')
        }, 2_500),
      )
      w.webContents.on('did-fail-load', () => done('unknown'))
      void w.loadURL('https://www.figma.com/files').catch(() => done('unknown'))
    })
  } finally {
    if (!w.isDestroyed()) w.destroy()
  }
}

/**
 * « Se connecter… »: figma.com/login in a small window of the account's
 * connection. As soon as Figma leaves /login for one of its pages, it's
 * signed in and the window closes. Closed by hand: whatever state it is in.
 */
export function signIn(slug: string, parent?: BrowserWindow): Promise<FigmaDisplayState> {
  asChrome(partitionOf(slug))
  const w = new BrowserWindow({
    width: 520,
    height: 720,
    parent,
    title: 'Figma',
    webPreferences: { partition: partitionOf(slug) },
  })
  figmaPopups(w.webContents)
  return new Promise((resolve) => {
    let signedIn = false
    const look = (url: string): void => {
      if (isFigmaPage(url) && !isLoginUrl(url) && !/\/(oauth|auth|sso|verify|reset)/.test(new URL(url).pathname)) {
        signedIn = true
        if (!w.isDestroyed()) w.close()
      }
    }
    w.webContents.on('did-navigate', (_e, url) => look(url))
    w.webContents.on('did-navigate-in-page', (_e, url) => look(url))
    w.on('closed', () => resolve(signedIn ? 'signedIn' : 'unknown'))
    void w.loadURL('https://www.figma.com/login')
  })
}

/** « Se déconnecter »: the account's connection forgets everything. */
export async function signOut(slug: string): Promise<void> {
  await session.fromPartition(partitionOf(slug)).clearStorageData()
}
