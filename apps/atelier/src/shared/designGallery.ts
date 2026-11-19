/**
 * The app's development gallery, as the Design page opens it (docs/design/canvas.md, « The app's gallery »): how
 * `canvas.json` says to build and open it, what an entry is, the list of entries the app writes after each build, and
 * what Jarvis tells the screen while it builds, lists, installs, opens or captures. Pure: main does the work
 * (main/designGallery.ts), the screen says it.
 */

/** `canvas.json`'s `gallery`: the command that builds the debug app with its gallery, the app it leaves, its id. */
export type GalleryConfig = { platform: string; build: string; app: string; bundle: string }

/** An entry's id: `<components|screens>/<name>/<state>`, lowercase slugs (the gallery's folders may go deeper). */
const ENTRY = /^[a-z0-9-]+(\/[a-z0-9-]+){2,}$/
/** The whole gallery, its own home: `/`. */
export const WHOLE_GALLERY = '/'

/** An id the app can be opened on: an entry, or the whole gallery. */
export const isEntry = (id: unknown): id is string => typeof id === 'string' && (id === WHOLE_GALLERY || ENTRY.test(id))

/** The appearance an entry is shown in: its `mode`, light unless it says dark. */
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

// ——— The list of entries ———

/** What an entry is of: a component (the design system) or a screen. */
export type GalleryKind = 'components' | 'screens'
export const GALLERY_KINDS: GalleryKind[] = ['components', 'screens']

/**
 * An entry as the app lists it (`JARVIS_GALLERY_LIST`): its id `<kind>/<name>/<state>`, its state's title, its mode;
 * `wired` when the session that wired its screen into the app said so (reachable from the app's real navigation, on
 * real data) — absent, the screen lives in the gallery only, on mock data.
 */
export type GalleryEntry = { id: string; title: string; kind: GalleryKind; name: string; state: string; mode: GalleryMode; wired?: true }

/** The app's list read: its entries in its order, and each one left out with why. */
export type GalleryList = { entries: GalleryEntry[]; problems: string[] }

/**
 * Where an entry's capture lives in `.jarvis/design/`: its deliverable's folder (`components` are the design system's),
 * `captures/`, the id after its kind with `/` as `-`, `-dark` for its dark twin. Kept equal to gallery.mjs's by a test.
 */
export const CAPTURES: Record<GalleryKind, string> = { components: 'system/captures', screens: 'screens/captures' }
export const captureFile = (e: Pick<GalleryEntry, 'kind' | 'name' | 'state' | 'mode'>): string =>
  `${CAPTURES[e.kind]}/${e.name.replace(/\//g, '-')}-${e.state}${e.mode === 'dark' ? '-dark' : ''}.png`

/**
 * The list the app wrote, as Jarvis stores it (`{ entries }`) or as the app writes it (an array): each entry an id of
 * its kind's, its parts from it (`kind`, `name`, `state` given are checked against it), a title (its state's slug
 * when it gives none), light unless `mode` says dark. An entry twice in one mode is kept once.
 */
export function parseGalleryList(source: string): GalleryList | { error: string } {
  let data: unknown
  try {
    data = JSON.parse(source)
  } catch (e) {
    return { error: `not valid JSON (${(e as Error).message})` }
  }
  const raw = Array.isArray(data) ? data : (data as { entries?: unknown } | null)?.entries
  if (!Array.isArray(raw)) return { error: 'not a list of entries' }
  const entries: GalleryEntry[] = []
  const problems: string[] = []
  const seen = new Set<string>()
  raw.forEach((e: Record<string, unknown> | null, i) => {
    const why = entryProblem(e, i)
    if (why) return void problems.push(why)
    const id = e!.id as string
    const parts = id.split('/')
    const own = { kind: parts[0] as GalleryKind, name: parts.slice(1, -1).join('/'), state: parts.at(-1)! }
    const mode = modeOf(e!.mode)
    if (seen.has(`${id} ${mode}`)) return void problems.push(`${id}${mode === 'dark' ? ' (dark)' : ''}: listed twice`)
    seen.add(`${id} ${mode}`)
    const wired = e!.wired === true || e!.wired === 'true' ? { wired: true as const } : {}
    entries.push({ id, title: text(e!.title) || own.state, ...own, mode, ...wired })
  })
  return { entries, problems }
}

/**
 * The screens the list holds, by name in its order, each in the app or not: in it when one of its entries says
 * `wired` (the gallery's code says it of the screen; its states are mocks of one view).
 */
export function screensOf(list: GalleryList): { name: string; wired: boolean }[] {
  const out = new Map<string, boolean>()
  for (const e of list.entries) if (e.kind === 'screens') out.set(e.name, (out.get(e.name) ?? false) || !!e.wired)
  return [...out].map(([name, wired]) => ({ name, wired }))
}

/** Why an entry of the list can't be read: an id that isn't one of a kind's, or parts that say another. */
function entryProblem(e: Record<string, unknown> | null, i: number): string | null {
  const id = typeof e?.id === 'string' ? e.id : ''
  if (!id) return `entry ${i + 1}: no id`
  const parts = id.split('/')
  if (!ENTRY.test(id) || !GALLERY_KINDS.includes(parts[0] as GalleryKind)) return `entry ${i + 1}: « ${id} » is not <components|screens>/<name>/<state> in lowercase slugs`
  const own = { kind: parts[0], name: parts.slice(1, -1).join('/'), state: parts.at(-1) }
  for (const k of ['kind', 'name', 'state'] as const) if (e![k] !== undefined && e![k] !== own[k]) return `${id}: its ${k} « ${String(e![k])} » is not its id's`
  return null
}

/** The screens a sitemap names, by number: `aujourdhui["1.0 · Aujourd'hui<br/>…"]` → `1.0` → « Aujourd'hui ». */
export function sitemapScreens(sources: string[]): Map<string, string> {
  const out = new Map<string, string>()
  for (const source of sources)
    for (const m of source.matchAll(/\[\s*"(\d+(?:\.\d+)+)\s*·\s*([^"<]*)/g)) if (!out.has(m[1]) && m[2].trim()) out.set(m[1], m[2].trim())
  return out
}

/** A screen's name in the gallery as its section's title: its sitemap number and name (`1-0-aujourdhui` → « 1.0 · Aujourd'hui »). */
export function screenTitle(name: string, screens: Map<string, string>): string {
  const m = /^(\d+(?:-\d+)*)-(.+)$/.exec(name)
  if (!m) return name
  const number = m[1].replace(/-/g, '.')
  return `${number} · ${screens.get(number) ?? m[2].replace(/-/g, ' ')}`
}

/**
 * Where Jarvis is with a project's gallery. `device`: starting the simulator its panel shows; `building`,
 * `installing`, `listing` (the app writing its list of entries), `launching`: an entry on its way; `listed`: the list
 * is the last build's, `count` entries; `capturing`: the thumbnails taken (gallery.mjs, its own simulator);
 * `ready`: the entry is open; `captured`: the thumbnails are new; `failed`: `error` says where, `tail` the last lines
 * of the log when there is one.
 */
export type GalleryPhase = 'device' | 'building' | 'installing' | 'listing' | 'launching' | 'capturing' | 'ready' | 'listed' | 'captured' | 'failed'
/** `nolist`: the app has no list mode yet (it quit without one, or stayed up showing its screens). */
export type GalleryFailure = 'config' | 'platform' | 'device' | 'build' | 'install' | 'list' | 'nolist' | 'launch' | 'capture'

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
  /** the entries the app listed, once `listed` */
  count?: number
  /** the platform `canvas.json` declared, when it isn't one Jarvis opens yet */
  platform?: string
  /** when this run started, ms */
  since: number
}
