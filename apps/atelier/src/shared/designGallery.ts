/**
 * The app's development gallery, as the Design page opens it (docs/design/canvas.md, « The app's gallery »): how
 * `canvas.json` says to build and open it, what an entry is, and what Jarvis tells the screen while it builds,
 * installs, opens or captures. Pure: main does the work (main/designGallery.ts), the screen says it.
 */

/** `canvas.json`'s `gallery`: the command that builds the debug app with its gallery, the app it leaves, its id. */
export type GalleryConfig = { platform: string; build: string; app: string; bundle: string }

/** An entry's id: `<components|screens>/<name>/<state>`, lowercase slugs (the gallery's folders may go deeper). */
const ENTRY = /^[a-z0-9-]+(\/[a-z0-9-]+){2,}$/
/** The whole gallery, its own home: `/`. */
export const WHOLE_GALLERY = '/'

/** An id the app can be opened on: an entry, or the whole gallery. */
export const isEntry = (id: unknown): id is string => typeof id === 'string' && (id === WHOLE_GALLERY || ENTRY.test(id))

/** The appearance an entry is shown in: the frame's `mode`, light unless it says dark. */
export type GalleryMode = 'light' | 'dark'
export const modeOf = (v: unknown): GalleryMode => (v === 'dark' ? 'dark' : 'light')

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
/** A path from the project's root that stays inside it. */
const inside = (p: string): boolean => !!p && !p.startsWith('/') && !p.split(/[\\/]/).includes('..')

/** `canvas.json`'s `gallery`, when it says how to build and open the app (`build`, `app`, `bundle`); null otherwise. */
export function galleryConfig(data: unknown): GalleryConfig | null {
  const g = (data as { gallery?: Record<string, unknown> } | null)?.gallery
  if (typeof g !== 'object' || g === null) return null
  const c = { platform: text(g.platform) || 'ios', build: text(g.build), app: text(g.app), bundle: text(g.bundle) }
  return c.build && inside(c.app) && c.bundle ? c : null
}

/**
 * Where Jarvis is with a project's gallery. `device`: starting the simulator its panel shows; `building`,
 * `installing`, `launching`: an entry on its way; `capturing`: the thumbnails taken (gallery.mjs, its own simulator);
 * `ready`: the entry is open; `captured`: the thumbnails are new; `failed`: `error` says where, `tail` the last lines
 * of the log when there is one.
 */
export type GalleryPhase = 'device' | 'building' | 'installing' | 'launching' | 'capturing' | 'ready' | 'captured' | 'failed'
export type GalleryFailure = 'config' | 'platform' | 'device' | 'build' | 'install' | 'launch' | 'capture'

export type GalleryStatus = {
  project: string
  phase: GalleryPhase
  /** the entry opened or captured; `/` for the whole gallery; absent for every capture */
  entry?: string
  mode?: GalleryMode
  error?: GalleryFailure
  /** a short why, the tool's own words */
  why?: string
  /** the build's or the capture's last lines */
  tail?: string[]
  /** the full log, on the disk */
  log?: string
  /** the platform `canvas.json` declared, when it isn't one Jarvis opens yet */
  platform?: string
  /** when this run started, ms */
  since: number
}
