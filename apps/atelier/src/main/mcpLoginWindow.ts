import { shell } from 'electron'
import type { LoginWindow } from './mcpLogin.js'

/**
 * A server's sign-in page in the person's own browser (main/mcpLogin.ts): its accounts are signed in there already —
 * Google, GitHub… — where a window of Jarvis knew none (Theo, 2026-11-11: « j'aurais aimé que ça l'ouvre sur mon
 * Chrome avec mon compte Google déjà connecté »). The provider sends that browser back to Claude Code's own listener
 * on `localhost`, which takes the token itself: Jarvis only watches for it to land, then the flow goes on.
 */
export const loginInBrowser: LoginWindow = (authUrl, _isCallback, signedIn) => {
  let timer: NodeJS.Timeout | undefined
  const done = new Promise<'reached'>((resolve) => {
    const look = (): void => {
      timer = setTimeout(() => void signedIn().then((yes) => (yes ? resolve('reached') : look()), look), 1500)
    }
    look()
  })
  void shell.openExternal(authUrl)
  return { done, close: () => clearTimeout(timer) }
}
