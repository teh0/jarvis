import { activeAccount, loggedIn } from './claudeAccounts.js'

/**
 * Whether Jarvis can still reach Claude (Theo, 2026-11-02: his login expired, and Jarvis worked on as if nothing had
 * happened). Lost when Claude refuses the account a session runs on — the SDK says it on the reply, `authentication_failed`
 * (main/chat.ts) — or when the CLI says it is logged out, read as Jarvis starts. Found again once the person logs back
 * in (`reconnect`, main/claudeAccounts.ts). The screen shows Jarvis down until then (shell/claudeOffline.tsx).
 */
let lost: string | null = null
let tell: () => void = () => undefined

/** Who hears a change: the windows, told to read it again. */
export function onLoginChange(f: () => void): void {
  tell = f
}

/** The account Claude refused, '' for the Mac's own; null while it holds. */
export const lostAccount = (): string | null => lost

export function markLost(slug = activeAccount()): void {
  if (lost === slug) return
  lost = slug
  tell()
}

export function markFound(): void {
  if (lost === null) return
  lost = null
  tell()
}

/** As Jarvis starts: the account sessions run on, asked of the CLI. */
export async function checkLogin(): Promise<void> {
  const slug = activeAccount()
  if (!(await loggedIn(slug))) markLost(slug)
}
