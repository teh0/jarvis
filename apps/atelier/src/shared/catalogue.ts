/**
 * The studio's catalogue as Jarvis reads it (apps/catalogue, hosted on Railway): the apps analysed by @app-analysis,
 * one analysis whole, and how a grid's fields and screens are laid out on the Catalogue page.
 */
import { t, translate } from './i18n/index.js'
import fr from './i18n/fr.json'

/** An app, with its latest analysis (`GET /apps`). */
export type CatalogueApp = {
  id: number
  name: string
  seller: string | null
  category: string | null
  icon_url: string | null
  rating: string | number | null
  ratings: number | null
  analysis_id: number
  version: string | null
  captured_at: string | null
  by_login: string | null
}

/** A grid's field, as the analysis skills write it (skills/onboarding-analysis/grid.md, skills/paywall-analysis/grid.md). */
export type CatalogueField = { value?: unknown; screens?: string[]; note?: string; quote?: string; confidence?: string } & Record<string, unknown>

export type CatalogueGrid = {
  kind: 'onboarding' | 'paywall'
  position: number
  fields: Record<string, CatalogueField>
  summary: { good?: string; bad?: string; take?: string } | null
  tags: string[]
}

/** A screenshot, its link signed for an hour; a paywall's with its weight in bytes when Jarvis could read it (main/catalogue.ts). */
export type CatalogueScreen = { flow: string; position: number; file: string; url: string; bytes?: number | null }

/** One analysis whole (`GET /analyses/:id`). */
export type CatalogueAnalysis = Omit<CatalogueApp, 'analysis_id'> & {
  app_id: number
  country: string | null
  device: string | null
  url: string | null
  market: string | null
  grids: CatalogueGrid[]
  screens: CatalogueScreen[]
}

/** What the catalogue answered: its data, or why not — `gh` not connected, an account outside the studio, no answer. */
export type CatalogueReply<T> = { ok: true; data: T } | { ok: false; reason: 'gh' | 'member' | 'network' }

/** The fields in the order their grid lists them; one the grid doesn't know comes after, by name. */
const FIELD_ORDER = [
  'length', 'account', 'quiz', 'question_formats', 'promise', 'mirror', 'value_preview', 'social_proof', 'permissions', 'progress', 'skip', 'commitment', 'exit',
  'placement', 'hardness', 'close', 'format', 'plans', 'trial', 'anchoring', 'headline', 'benefits', 'proof', 'guarantee', 'cta', 'legal', 'exit_offer', 'media', 'currency',
]

export function orderedFields(fields: Record<string, CatalogueField>): [string, CatalogueField][] {
  const rank = (k: string): number => (FIELD_ORDER.includes(k) ? FIELD_ORDER.indexOf(k) : FIELD_ORDER.length)
  return Object.entries(fields).sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
}

/** The flows in the order a new user meets them; another one comes after, by name. */
const FLOW_ORDER = ['sign-up', 'onboarding', 'paywall', 'core']

/** The screens grouped by flow, each group in its order of capture. */
export function screensByFlow(screens: CatalogueScreen[]): { flow: string; screens: CatalogueScreen[] }[] {
  const groups = new Map<string, CatalogueScreen[]>()
  for (const s of screens) groups.set(s.flow, [...(groups.get(s.flow) ?? []), s])
  const rank = (f: string): number => (FLOW_ORDER.includes(f) ? FLOW_ORDER.indexOf(f) : FLOW_ORDER.length)
  return [...groups]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([flow, l]) => ({ flow, screens: [...l].sort((a, b) => a.position - b.position || a.file.localeCompare(b.file)) }))
}

const isPlain = (v: unknown): v is string | number | boolean => ['string', 'number', 'boolean'].includes(typeof v)

/** A label of the catalogue's messages, null when it has none (`translate` gives the key back). */
const label = (key: string): string | null => {
  const v = translate(fr, key)
  return v === key ? null : v
}
/** An App Store category as one word of the catalogue's messages: « Health & Fitness » → `health-and-fitness`. */
export const genreKey = (genre: string): string =>
  genre.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** An App Store category in French, as the French store names it; one it doesn't list, as the store gave it. */
export const genreName = (genre: string): string => label(`catalogue.genre.${genreKey(genre)}`) ?? genre

/** A code the grids write: lowercase, words joined by dashes (`before-value`, `user-count`), not a number nor a quote. */
const CODE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

/** A field's name in French (`social_proof` → « Preuve sociale »); one the grids don't list, its words. */
export const fieldName = (name: string): string => label(`catalogue.field.${name}`) ?? name.replace(/_/g, ' ')
/** A key inside a value (`shown_as` → « affiché comme »). */
const keyWord = (key: string): string => label(`catalogue.key.${key}`) ?? key.replace(/_/g, ' ')
/**
 * A word of a value in French when it is a code of the grids (`before-value` → « avant la valeur »); an unknown code
 * its words (`made-up` → « made up »); anything else — a price, a band, the app's own words — as written.
 */
export const codeWord = (word: string): string => (CODE.test(word) ? (label(`catalogue.code.${word}`) ?? word.replace(/-/g, ' ')) : word)

/** A value in words: a list joined, a yes or no, an object as its keys and values (`prix 100 € · période an`), its note last. */
function inWords(v: unknown): string {
  if (v === null || v === undefined || v === '') return ''
  if (typeof v === 'boolean') return t(v ? 'catalogue.yes' : 'catalogue.no')
  if (typeof v === 'string') return codeWord(v)
  if (isPlain(v)) return String(v)
  if (Array.isArray(v)) return v.map(inWords).filter(Boolean).join(', ')
  return Object.entries(v as Record<string, unknown>)
    .filter(([, x]) => x !== false && x !== null && x !== undefined && x !== '')
    .sort(([a], [b]) => Number(a === 'note') - Number(b === 'note'))
    .map(([k, x]) => (x === true ? keyWord(k) : `${keyWord(k)} ${inWords(x)}`))
    .join(' · ')
}

/** What a field carries besides its value, its screens, its note, its quote and its confidence (`band`, `price_near_cta`). */
const OWN = new Set(['value', 'screens', 'note', 'quote', 'confidence'])

/**
 * A field's value as lines to read: one line for a word, a number or a list of words; a line per item for a list of
 * objects (a paywall's plans); what else the field carries on a last line. None when the value is empty: the page says so.
 */
export function valueLines(field: CatalogueField): string[] {
  const v = field.value
  const lines = Array.isArray(v) && v.some((x) => x !== null && typeof x === 'object') ? v.map(inWords) : [inWords(v)]
  const extra = inWords(Object.fromEntries(Object.entries(field).filter(([k]) => !OWN.has(k))))
  return [...lines, extra].filter(Boolean)
}

/** The store's rating in a line: `4,7 · 6 403 notes`; '' when the store gave none. */
export function ratingText(rating: string | number | null, ratings: number | null): string {
  const r = Number(rating)
  if (rating === null || Number.isNaN(r)) return ''
  const mark = r.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
  return ratings ? t('catalogue.rating', { mark, count: ratings, n: ratings.toLocaleString('fr-FR') }) : mark
}

/** A market's text without its title, the page saying already whose market it is. */
export const withoutTitle = (md: string): string => md.replace(/^\s*# [^\n]*\n+/, '')

/** The day an app was captured, with its year (`14 nov. 2026`): an analysis stays in the catalogue for years. '' when unreadable. */
export function dayOf(date: string | null): string {
  const d = new Date(date ?? '')
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}
