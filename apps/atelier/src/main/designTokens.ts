/**
 * A project's design tokens (`.jarvis/design/tokens.json`, docs/design/canvas.md), read in the W3C Design Tokens format
 * (DTCG 2025.10): groups, tokens by their `$value`, a `$type` inherited from the group, `{a.b}` references. Modes as
 * Terrazzo writes them: `$extensions.mode` on a token, `{ "dark": <value> }`. Turned into CSS custom properties — the
 * `tokens.css` each page links — and read back resolved for the token sheet.
 */

export type Token = {
  /** its path, dotted: `color.brand.500` */
  path: string
  type: string
  value: unknown
  description?: string
  /** its value in each other mode, by the mode's name */
  modes: Record<string, unknown>
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Every token of the file, in its order, each with the type it has or inherits. */
export function flattenTokens(data: unknown): Token[] {
  const out: Token[] = []
  const walk = (node: Record<string, unknown>, path: string[], type: string): void => {
    const own = typeof node.$type === 'string' ? node.$type : type
    if ('$value' in node) {
      const ext = isObject(node.$extensions) && isObject(node.$extensions.mode) ? node.$extensions.mode : {}
      out.push({ path: path.join('.'), type: own, value: node.$value, description: typeof node.$description === 'string' ? node.$description : undefined, modes: { ...ext } })
      return
    }
    for (const [k, v] of Object.entries(node)) if (!k.startsWith('$') && isObject(v)) walk(v, [...path, k], own)
  }
  if (isObject(data)) walk(data, [], '')
  return out
}

/** A token's custom property: `color.brand.500` → `--color-brand-500`. */
export const cssVar = (path: string): string => `--${path.replace(/[.\s/]+/g, '-').replace(/[^\w-]/g, '').toLowerCase()}`

const REF = /^\{([^{}]+)\}$/

/** A dimension or a duration, as a string or as `{ value, unit }`. */
const measure = (v: unknown): string | null => (typeof v === 'string' ? v : typeof v === 'number' ? `${v}px` : isObject(v) && typeof v.value === 'number' ? `${v.value}${typeof v.unit === 'string' ? v.unit : ''}` : null)

/** A colour as a string, or as DTCG 2025.10's object (`colorSpace`, `components`, `alpha`, `hex`). */
function colour(v: unknown): string | null {
  if (typeof v === 'string') return v
  if (!isObject(v)) return null
  const comps = Array.isArray(v.components) ? v.components.map((c) => (c === 'none' ? 'none' : Number(c))) : []
  const alpha = typeof v.alpha === 'number' && v.alpha < 1 ? ` / ${v.alpha}` : ''
  if (typeof v.hex === 'string' && !alpha) return v.hex
  const space = typeof v.colorSpace === 'string' ? v.colorSpace : 'srgb'
  if (comps.length !== 3) return typeof v.hex === 'string' ? v.hex : null
  if (space === 'oklch' || space === 'oklab' || space === 'lab' || space === 'lch' || space === 'hsl' || space === 'hwb') return `${space}(${comps.join(' ')}${alpha})`
  return `color(${space} ${comps.join(' ')}${alpha})`
}

/** One value as CSS, a reference becoming the variable it names. */
function css(type: string, v: unknown, ref: (path: string) => string): string | null {
  if (typeof v === 'string') {
    const m = REF.exec(v.trim())
    if (m) return ref(m[1])
  }
  switch (type) {
    case 'color':
      return colour(v)
    case 'dimension':
    case 'duration':
      return measure(v)
    case 'fontFamily':
      return Array.isArray(v) ? v.map((f) => (/\s/.test(String(f)) && !/^['"]/.test(String(f)) ? `"${f}"` : String(f))).join(', ') : typeof v === 'string' ? v : null
    case 'cubicBezier':
      return Array.isArray(v) && v.length === 4 ? `cubic-bezier(${v.join(', ')})` : typeof v === 'string' ? v : null
    case 'shadow': {
      const one = (s: unknown): string | null => {
        if (!isObject(s)) return typeof s === 'string' ? s : null
        const part = (k: string, t: string): string => css(t, s[k], ref) ?? '0'
        return `${s.inset === true ? 'inset ' : ''}${part('offsetX', 'dimension')} ${part('offsetY', 'dimension')} ${part('blur', 'dimension')} ${part('spread', 'dimension')} ${part('color', 'color')}`
      }
      const all = (Array.isArray(v) ? v : [v]).map(one)
      return all.every(Boolean) ? all.join(', ') : null
    }
    case 'border':
      return isObject(v) ? `${css('dimension', v.width, ref)} ${typeof v.style === 'string' ? v.style : 'solid'} ${css('color', v.color, ref)}` : null
    default:
      return typeof v === 'string' || typeof v === 'number' ? String(v) : null
  }
}

/** The parts of a typography token, each its own property (`--text-body-font-size`). */
const TYPOGRAPHY: [string, string][] = [
  ['fontFamily', 'fontFamily'],
  ['fontSize', 'dimension'],
  ['fontWeight', 'fontWeight'],
  ['lineHeight', 'number'],
  ['letterSpacing', 'dimension'],
]

/** A token's declarations for one of its values: one line, or one per part for a typography. */
function declarations(t: Token, v: unknown, ref: (path: string) => string): string[] {
  const name = cssVar(t.path)
  if (t.type === 'typography' && isObject(v))
    return TYPOGRAPHY.flatMap(([k, type]) => {
      const out = v[k] === undefined ? null : css(type, v[k], ref)
      return out === null ? [] : [`  ${name}-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${out};`]
    })
  const out = css(t.type, v, ref)
  return out === null ? [] : [`  ${name}: ${out};`]
}

/** The paths a value points to, anywhere in it (a role, a shadow's colour, a typography's family). */
const refsOf = (v: unknown): string[] => [...JSON.stringify(v ?? null).matchAll(/"\s*\{([^{}"]+)\}\s*"/g)].map((m) => m[1])

/** The tokens a mode changes: those it gives a value, and every token pointing to one of them, however far. */
function changedIn(tokens: Token[], mode: string): Set<string> {
  const changed = new Set(tokens.filter((t) => mode in t.modes).map((t) => t.path))
  for (let grew = true; grew; ) {
    grew = false
    for (const t of tokens)
      if (!changed.has(t.path) && refsOf(t.value).some((p) => changed.has(p))) {
        changed.add(t.path)
        grew = true
      }
  }
  return changed
}

/**
 * `tokens.css`: every token on `:root`, a reference kept as the variable it names; each other mode under
 * `[data-mode="<name>"]` with every token it changes, those pointing to them included — a variable is resolved where
 * it is declared, so a role pointing to a role would keep its `:root` value under a mode set lower than `<html>`.
 */
export function tokensToCss(data: unknown): string {
  const tokens = flattenTokens(data)
  const ref = (path: string): string => `var(${cssVar(path)})`
  const modes = [...new Set(tokens.flatMap((t) => Object.keys(t.modes)))]
  const blocks = [`:root {\n${tokens.flatMap((t) => declarations(t, t.value, ref)).join('\n')}\n}`]
  for (const mode of modes) {
    const changed = changedIn(tokens, mode)
    const lines = tokens.flatMap((t) => (changed.has(t.path) ? declarations(t, mode in t.modes ? t.modes[mode] : t.value, ref) : []))
    blocks.push(`[data-mode="${mode}"] {\n${lines.join('\n')}\n}`)
  }
  return `/* Generated from tokens.json (DTCG). */\n${blocks.join('\n\n')}\n`
}

/** A token's value in a mode with every reference followed, for the sheet to show; a loop or a dead reference: null. */
export function resolveToken(tokens: Token[], t: Token, mode?: string): unknown {
  const byPath = new Map(tokens.map((x) => [x.path, x]))
  const follow = (v: unknown, seen: Set<string>): unknown => {
    if (typeof v === 'string') {
      const m = REF.exec(v.trim())
      if (!m) return v
      const next = byPath.get(m[1])
      if (!next || seen.has(m[1])) return null
      return follow(mode && mode in next.modes ? next.modes[mode] : next.value, new Set([...seen, m[1]]))
    }
    if (Array.isArray(v)) return v.map((x) => follow(x, seen))
    if (isObject(v) && !('colorSpace' in v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, follow(x, seen)]))
    return v
  }
  return follow(mode && mode in t.modes ? t.modes[mode] : t.value, new Set([t.path]))
}

/** A resolved value as CSS (no reference left), or its text. */
export const resolvedCss = (type: string, v: unknown): string => css(type, v, () => 'initial') ?? (typeof v === 'object' ? JSON.stringify(v) : String(v))
