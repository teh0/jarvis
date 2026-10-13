/**
 * A secret's value never comes back to the screen: whatever Jarvis shows from a
 * session (its terminal, its thread, its last message, a command's log) goes
 * through here first, against the values the session received.
 */

/** Shorter than this, a "value" would match ordinary text: it isn't masked, nor looked for. */
export const MIN_SECRET_LENGTH = 6

export const MASK = '••••••'

/** The forms a value takes in text: as is, and escaped inside a JSON string (a transcript). */
function formsOf(value: string): string[] {
  const escaped = JSON.stringify(value).slice(1, -1)
  return escaped === value ? [value] : [value, escaped]
}

/** The values worth looking for, longest first: a value that contains another is masked whole. */
export function maskable(values: Iterable<string>): string[] {
  const all = new Set<string>()
  for (const v of values) if (v.length >= MIN_SECRET_LENGTH) for (const f of formsOf(v)) all.add(f)
  return [...all].sort((a, b) => b.length - a.length)
}

/** The text with every exact occurrence of a value replaced by the mask. */
export function redact(text: string, values: readonly string[]): string {
  let out = text
  for (const v of values) if (out.includes(v)) out = out.split(v).join(MASK)
  return out
}

/** The same, through every string of a value read for the screen (a thread, a state). */
export function redactDeep<T>(value: T, values: readonly string[]): T {
  if (values.length === 0) return value
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return redact(v, values)
    if (Array.isArray(v)) return v.map(walk)
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))
    return v
  }
  return walk(value) as T
}

/** The names whose value appears in the text, in either form. */
export function leaksIn(text: string, secrets: Readonly<Record<string, string>>): string[] {
  return Object.entries(secrets)
    .filter(([, v]) => v.length >= MIN_SECRET_LENGTH && formsOf(v).some((f) => text.includes(f)))
    .map(([name]) => name)
}
