import base from './fr.json'
// Temporary: one file per extraction group, merged into fr.json when done.
import g1 from './parts/g1.json'
import g2 from './parts/g2.json'
import g3 from './parts/g3.json'
import g4 from './parts/g4.json'
import g5 from './parts/g5.json'
import g6 from './parts/g6.json'
import g7 from './parts/g7.json'
import g8 from './parts/g8.json'

const fr = { ...base, ...g1, ...g2, ...g3, ...g4, ...g5, ...g6, ...g7, ...g8 }

/**
 * The screen's text, by key. French is the only language today; the keys are
 * what a second one (`en.json`) would translate.
 *
 * The catalogue follows i18next's format, so moving to it (language switch,
 * fallbacks) changes no file: `{{name}}` slots filled from `vars`, and plurals
 * as sibling keys `key_one` / `key_other` chosen by `vars.count`. Agent
 * instructions are not screen text and stay in the code.
 */
type Messages = typeof fr

/** Every dotted path of the catalogue, plural suffixes folded into one key. */
type Paths<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${P}${K extends `${infer B}_${'zero' | 'one' | 'two' | 'few' | 'many' | 'other'}` ? B : K}`
    : Paths<T[K], `${P}${K}.`>
}[keyof T & string]

export type MessageKey = Paths<Messages>

const plural = new Intl.PluralRules('fr')

/** A message from `catalog`, slots filled and plural chosen; the key itself when missing. */
export function translate(catalog: object, key: string, vars: Record<string, string | number> = {}): string {
  const dot = key.lastIndexOf('.')
  let node: unknown = catalog
  for (const part of key.slice(0, dot === -1 ? 0 : dot).split('.').filter(Boolean))
    node = (node as Record<string, unknown>)?.[part]
  const leaf = key.slice(dot + 1)
  const n = node as Record<string, unknown> | undefined
  const v = 'count' in vars ? (n?.[`${leaf}_${plural.select(Number(vars.count))}`] ?? n?.[`${leaf}_other`] ?? n?.[leaf]) : n?.[leaf]
  if (typeof v !== 'string') return key
  return v.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
}

export const t = (key: MessageKey, vars?: Record<string, string | number>): string => translate(fr, key, vars)
