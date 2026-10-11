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
 * A value can hold `{name}` slots, filled from `vars`. A plural is an object
 * keyed by `Intl.PluralRules` categories (`one`, `other`…), chosen by
 * `vars.count`. Agent instructions are not screen text and stay in the code.
 */
type Messages = typeof fr

type Leaf = string | { one?: string; other: string }

/** Every dotted path of the catalogue that ends on a message. */
type Paths<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends Leaf ? `${P}${K}` : Paths<T[K], `${P}${K}.`>
}[keyof T & string]

export type MessageKey = Paths<Messages>

const plural = new Intl.PluralRules('fr')

/** A message from `catalog`, slots filled and plural chosen; the key itself when missing. */
export function translate(catalog: object, key: string, vars: Record<string, string | number> = {}): string {
  let v: unknown = catalog
  for (const part of key.split('.')) v = (v as Record<string, unknown>)?.[part]
  if (v && typeof v === 'object') {
    const forms = v as Record<string, string>
    v = forms[plural.select(Number(vars.count ?? 0))] ?? forms.other
  }
  if (typeof v !== 'string') return key
  return v.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
}

export const t = (key: MessageKey, vars?: Record<string, string | number>): string => translate(fr, key, vars)
