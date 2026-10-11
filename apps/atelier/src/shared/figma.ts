/**
 * The tools at the bottom of a ticket's bar — Simulator, Browser, Figma — and
 * what it takes to decide whether they make sense and what they open. No React,
 * no database: it tests on its own.
 */
import { t } from './i18n/index.js'

// ── Figma ───────────────────────────────────────────────────────────────────

/** A Figma file linked to a project (Réglages › Projet › Figma). */
export type FigmaFile = { id: number; project: string; name: string; link: string; added_at: string }

/** What the Figma tab can show: the ticket's link first, then the project's. */
export type FigmaChoice = { key: string; name: string; link: string; source: 'ticket' | 'project' }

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

/** The Figma tab's choices, the ticket's link first. */
export function figmaChoices(ticketLink: string, files: Pick<FigmaFile, 'id' | 'name' | 'link'>[]): FigmaChoice[] {
  const l: FigmaChoice[] = []
  if (ticketLink.trim() !== '' && isFigmaLink(ticketLink))
    l.push({ key: 'ticket', name: t('figma.ticketScreen'), link: ticketLink.trim(), source: 'ticket' })
  for (const f of files)
    if (!l.some((x) => x.link === f.link)) l.push({ key: `project:${f.id}`, name: f.name, link: f.link, source: 'project' })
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
