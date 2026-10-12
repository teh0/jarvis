/**
 * The tools at the bottom of a ticket's bar — Simulator, Browser, Figma — and
 * what it takes to decide whether they make sense and what they open. No React,
 * no database: it tests on its own.
 */
import { t } from './i18n/index.js'

// ── Figma ───────────────────────────────────────────────────────────────────

/**
 * A Figma file linked to a project (Réglages › Projet › Figma), and the
 * account it depends on — null for a link made before accounts existed: it
 * goes to the first account (`accountOfLink`).
 */
export type FigmaFile = { id: number; project: string; name: string; link: string; added_at: string; account: number | null }

/** What the Figma tab can show: the ticket's link first, then the project's, each with its account. */
export type FigmaChoice = { key: string; name: string; link: string; source: 'ticket' | 'project'; account: number | null }

/** A Figma account as Jarvis names it: the studio, a client who invites us. */
export type FigmaAccountRef = { id: number; name: string; slug: string }

/**
 * A Figma account as the screen sees it. The token itself never leaves the
 * main process: only who it belongs to, and until when.
 */
export type FigmaAccount = FigmaAccountRef & {
  token: { handle: string; addedAt: string; expiresAt: string; state: 'ok' | 'redo' } | null
}

/** « Affichage »: is the web connection of this account signed in? */
export type FigmaDisplayState = 'signedIn' | 'signedOut' | 'unknown'

/** The token durations Figma offers (forum, not checked on the official page); 90 advised. */
export const TOKEN_DAYS = [1, 7, 30, 90] as const

/** The read-only scopes Jarvis needs, written in clear for the person creating the token. */
export const TOKEN_SCOPES = ['file_content:read', 'current_user:read'] as const

/** An account's slug: lowercase, dashes, unique. It names its connection, server and variable, so it never changes. */
export function accountSlug(name: string, taken: string[]): string {
  const base =
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'compte'
  if (!taken.includes(base)) return base
  let n = 2
  while (taken.includes(`${base}-${n}`)) n += 1
  return `${base}-${n}`
}

/** The web connection of an account; without account, the shared one of before. */
export const partitionOf = (slug: string | null): string => (slug ? `persist:figma-${slug}` : 'persist:figma')

/** The Framelink server of an account, in a session's MCP file. */
export const serverNameOf = (slug: string): string => `figma-${slug}`

/** The variable that carries an account's token, in the `claude` process environment only. */
export const tokenVarOf = (slug: string): string => `JARVIS_FIGMA_TOKEN_${slug.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`

/** The account a link depends on: its own, else the first account, else none. */
export function accountOfLink(account: number | null | undefined, accounts: Pick<FigmaAccountRef, 'id'>[]): number | null {
  if (account != null && accounts.some((a) => a.id === account)) return account
  return accounts[0]?.id ?? null
}

/** The account to propose for a new link: the only one, if there is only one. */
export const guessAccount = (accounts: Pick<FigmaAccountRef, 'id'>[]): number | null =>
  accounts.length === 1 ? accounts[0].id : null

/** Days left before a date, rounded up, never below zero; null without a date. */
export function daysLeft(expiresAt: string, now: Date = new Date()): number | null {
  const t = Date.parse(expiresAt)
  if (!expiresAt || Number.isNaN(t)) return null
  return Math.max(0, Math.ceil((t - now.getTime()) / 86_400_000))
}

/** The file key of a Figma link (`abc123` in `/design/abc123/…`); empty otherwise. */
export function fileKeyOf(link: string): string {
  if (!isFigmaLink(link)) return ''
  return new URL(link.trim()).pathname.split('/')[2] ?? ''
}

/** The screen of a link, as Framelink takes it (`12-34` → `12:34`); empty without one. */
export function nodeIdOf(link: string): string {
  try {
    return (new URL(link.trim()).searchParams.get('node-id') ?? '').replace(/-/g, ':')
  } catch {
    return ''
  }
}

/**
 * What the Figma tab loads: the editor itself. The embed URL lands there
 * anyway (research of 2026-10-11), one detour less; an old `/file/` link
 * becomes `/design/`.
 */
export function viewUrl(link: string): string {
  try {
    const u = new URL(link.trim())
    u.hostname = 'www.figma.com'
    u.pathname = u.pathname.replace(/^\/file\//, '/design/')
    return u.toString()
  } catch {
    return link
  }
}

const isFigmaHost = (u: URL): boolean => u.protocol === 'https:' && /(^|\.)figma\.com$/.test(u.hostname)

/** A page of figma.com: it stays in the account's connection; anything else opens outside. */
/**
 * The Google sign-in Figma's « Continuer avec Google » goes through. It stays
 * inside Jarvis (same connection) so the session comes back to the tab.
 */
export function isGoogleSignIn(url: string): boolean {
  try {
    const host = new URL(url).hostname
    return host === 'accounts.google.com' || host.endsWith('.accounts.google.com')
  } catch {
    return false
  }
}

/**
 * The user agent Figma tabs present: Electron's, minus what gives it away as
 * an app (`Electron/…` and the app's own name). Google refuses its sign-in in
 * embedded browsers it recognizes; tools like Ferdium do the same to let
 * Google accounts in. If Google ever blocks it anyway, « Ouvrir dans Figma »
 * stays.
 */
export function chromeUserAgent(ua: string): string {
  return ua
    .replace(/\s+Electron\/\S+/g, '')
    .replace(/\s+(?:jarvis|ignobles-atelier|atelier)\/\S+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export function isFigmaPage(url: string): boolean {
  try {
    return isFigmaHost(new URL(url))
  } catch {
    return false
  }
}

/** Figma's login page: where an account that isn't signed in is sent. */
export function isLoginUrl(url: string): boolean {
  try {
    const u = new URL(url)
    return isFigmaHost(u) && /^\/(login|signup)(\/|$)/.test(u.pathname)
  } catch {
    return false
  }
}

/** A link to a Figma file, design or prototype. */
export function isFigmaLink(link: string): boolean {
  try {
    const u = new URL(link.trim())
    return (
      u.protocol === 'https:' &&
      /(^|\.)figma\.com$/.test(u.hostname) &&
      /^\/(file|design|proto|board|slides)\/[A-Za-z0-9]+/.test(u.pathname)
    )
  } catch {
    return false
  }
}

/** Figma's embeddable viewer, for a link. */
export const embedUrl = (link: string): string =>
  `https://www.figma.com/embed?embed_host=atelier&url=${encodeURIComponent(link.trim())}`

/**
 * A readable name taken from the link: "Basta-App" in
 * `figma.com/design/abc123/Basta-App?node-id=1-2` becomes "Basta App".
 */
export function nameFromLink(link: string): string {
  try {
    const u = new URL(link.trim())
    const segment = u.pathname.split('/').filter(Boolean)[2]
    if (!segment) return t('figma.file')
    return decodeURIComponent(segment).replace(/[-_]+/g, ' ').trim() || t('figma.file')
  } catch {
    return t('figma.file')
  }
}

/** Does the link target a specific screen (a frame) rather than the whole file? */
export const targetsFrame = (link: string): boolean => /[?&]node-id=/.test(link)

/**
 * The Figma tab's choices, the ticket's link first, each with its account. The
 * ticket's screen takes the account of the project file it belongs to, else of
 * the project's first file.
 */
export function figmaChoices(
  ticketLink: string,
  files: (Pick<FigmaFile, 'id' | 'name' | 'link'> & { account?: number | null })[],
  accounts: Pick<FigmaAccountRef, 'id'>[] = [],
): FigmaChoice[] {
  const l: FigmaChoice[] = []
  const of = (f: { account?: number | null } | undefined): number | null => accountOfLink(f?.account, accounts)
  if (ticketLink.trim() !== '' && isFigmaLink(ticketLink)) {
    const key = fileKeyOf(ticketLink)
    const same = files.find((f) => fileKeyOf(f.link) === key)
    l.push({ key: 'ticket', name: t('figma.ticketScreen'), link: ticketLink.trim(), source: 'ticket', account: of(same ?? files[0]) })
  }
  for (const f of files)
    if (!l.some((x) => x.link === f.link))
      l.push({ key: `project:${f.id}`, name: f.name, link: f.link, source: 'project', account: of(f) })
  return l
}

// ── Simulator and browser ───────────────────────────────────────────────────

type Preview = { url: string; title: string }

/**
 * A preview showing a device (`device` tool, serve-sim or serve-emu) rather
 * than a web page (`preview`). The tool names it after the device:
 * "Simulateur", "Android", or the given name ("iPhone 16 Pro").
 */
export function isDevice(a: Preview): boolean {
  return /simulat|émulat|emulat|android|iphone|ipad|pixel|galaxy/i.test(a.title) || /serve-(sim|emu)/i.test(a.url)
}

/**
 * Does the Simulator make sense for this project? Yes for a mobile stack, and
 * as soon as a device is on screen. The sheet has no say: « Voir » is free
 * text since ticket 13, and the agent opens the device itself.
 */
export function isMobileProject(stacks: string[], previews: Preview[]): boolean {
  return stacks.some((s) => /flutter|react native|expo|swift|kotlin|android|ios/i.test(s)) || previews.some(isDevice)
}

/** Does the Browser make sense? For a web stack, and as soon as a page is on screen. */
export function isWebProject(stacks: string[], previews: Preview[]): boolean {
  return (
    stacks.some((s) => /next|vite|react|vue|svelte|astro|remix|nuxt|angular/i.test(s)) ||
    previews.some((a) => !isDevice(a))
  )
}

/**
 * The first web address written in a text — « Lancer », where the local
 * address lives since the « Adresse » field joined it. The Browser opens on
 * it; empty when there is none.
 */
export function addressIn(text: string): string {
  const m = /https?:\/\/[^\s)<>"'`]+/i.exec(text)
  return m ? m[0].replace(/[.,;:!?]+$/, '') : ''
}
