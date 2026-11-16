#!/usr/bin/env node
// Run, never read: `node <this folder>/canvas.mjs <project>`.
// Writes `tokens.css` beside every `tokens.json` of `<project>/.jarvis/design/` (the canvas's contract: every token a
// custom property on `:root`, a reference kept as `var(--…)`, each other mode under `[data-mode="<name>"]` with every
// token it changes and those pointing to them), then
// checks `canvas.json` and the pages it declares. Prints each problem; exits 1 when there is one.
// The same derivation as the app's (apps/atelier/src/main/designTokens.ts): a test keeps the two equal.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const REF = /^\{([^{}]+)\}$/

/** Every token of the file, in its order, each with the type it has or inherits. */
export function flattenTokens(data) {
  const out = []
  const walk = (node, path, type) => {
    const own = typeof node.$type === 'string' ? node.$type : type
    if ('$value' in node) {
      const ext = isObject(node.$extensions) && isObject(node.$extensions.mode) ? node.$extensions.mode : {}
      out.push({ path: path.join('.'), type: own, value: node.$value, modes: { ...ext } })
      return
    }
    for (const [k, v] of Object.entries(node)) if (!k.startsWith('$') && isObject(v)) walk(v, [...path, k], own)
  }
  if (isObject(data)) walk(data, [], '')
  return out
}

export const cssVar = (path) => `--${path.replace(/[.\s/]+/g, '-').replace(/[^\w-]/g, '').toLowerCase()}`

const measure = (v) => (typeof v === 'string' ? v : typeof v === 'number' ? `${v}px` : isObject(v) && typeof v.value === 'number' ? `${v.value}${typeof v.unit === 'string' ? v.unit : ''}` : null)

function colour(v) {
  if (typeof v === 'string') return v
  if (!isObject(v)) return null
  const comps = Array.isArray(v.components) ? v.components.map((c) => (c === 'none' ? 'none' : Number(c))) : []
  const alpha = typeof v.alpha === 'number' && v.alpha < 1 ? ` / ${v.alpha}` : ''
  if (typeof v.hex === 'string' && !alpha) return v.hex
  const space = typeof v.colorSpace === 'string' ? v.colorSpace : 'srgb'
  if (comps.length !== 3) return typeof v.hex === 'string' ? v.hex : null
  if (['oklch', 'oklab', 'lab', 'lch', 'hsl', 'hwb'].includes(space)) return `${space}(${comps.join(' ')}${alpha})`
  return `color(${space} ${comps.join(' ')}${alpha})`
}

function css(type, v, ref) {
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
      const one = (s) => {
        if (!isObject(s)) return typeof s === 'string' ? s : null
        const part = (k, t) => css(t, s[k], ref) ?? '0'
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

const TYPOGRAPHY = [
  ['fontFamily', 'fontFamily'],
  ['fontSize', 'dimension'],
  ['fontWeight', 'fontWeight'],
  ['lineHeight', 'number'],
  ['letterSpacing', 'dimension'],
]

function declarations(t, v, ref) {
  const name = cssVar(t.path)
  if (t.type === 'typography' && isObject(v))
    return TYPOGRAPHY.flatMap(([k, type]) => {
      const out = v[k] === undefined ? null : css(type, v[k], ref)
      return out === null ? [] : [`  ${name}-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${out};`]
    })
  const out = css(t.type, v, ref)
  return out === null ? [] : [`  ${name}: ${out};`]
}

const refsOf = (v) => [...JSON.stringify(v ?? null).matchAll(/"\s*\{([^{}"]+)\}\s*"/g)].map((m) => m[1])

/** The tokens a mode changes: those it gives a value, and every token pointing to one of them, however far. */
function changedIn(tokens, mode) {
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

/** `tokens.css` from `tokens.json`'s parsed content. */
export function tokensToCss(data) {
  const tokens = flattenTokens(data)
  const ref = (path) => `var(${cssVar(path)})`
  const modes = [...new Set(tokens.flatMap((t) => Object.keys(t.modes)))]
  const blocks = [`:root {\n${tokens.flatMap((t) => declarations(t, t.value, ref)).join('\n')}\n}`]
  for (const mode of modes) {
    const changed = changedIn(tokens, mode)
    const lines = tokens.flatMap((t) => (changed.has(t.path) ? declarations(t, mode in t.modes ? t.modes[mode] : t.value, ref) : []))
    blocks.push(`[data-mode="${mode}"] {\n${lines.join('\n')}\n}`)
  }
  return `/* Generated from tokens.json (DTCG). */\n${blocks.join('\n\n')}\n`
}

const DRAWN = /\.(html?|png|jpe?g|webp|gif|svg|avif|mp4|webm|mov|m4v|md|markdown|mmd)$|(^|\/)tokens\.json$/i

/** Every problem of the folder, each a line; `tokens.css` written beside each `tokens.json` on the way. */
export function check(project) {
  const dir = join(project, '.jarvis', 'design')
  const problems = []
  if (!existsSync(dir)) return [`${dir}: no such folder`]
  const files = []
  const walk = (d) => {
    for (const f of readdirSync(d)) {
      if (f.startsWith('.') || f === 'node_modules') continue
      const p = join(d, f)
      if (statSync(p).isDirectory()) walk(p)
      else files.push(relative(dir, p))
    }
  }
  walk(dir)

  for (const f of files.filter((f) => /(^|\/)tokens\.json$/.test(f))) {
    try {
      const data = JSON.parse(readFileSync(join(dir, f), 'utf8'))
      const tokens = flattenTokens(data)
      if (tokens.length === 0) problems.push(`${f}: no token (a token is an object with a "$value")`)
      const paths = new Set(tokens.map((t) => t.path))
      for (const t of tokens) {
        if (!t.type) problems.push(`${f}: ${t.path} has no $type, on it or its group`)
        for (const v of [t.value, ...Object.values(t.modes)]) {
          const m = typeof v === 'string' ? REF.exec(v.trim()) : null
          if (m && !paths.has(m[1])) problems.push(`${f}: ${t.path} points to {${m[1]}}, which doesn't exist`)
        }
      }
      writeFileSync(join(dir, dirname(f), 'tokens.css'), tokensToCss(data))
    } catch (e) {
      problems.push(`${f}: not valid JSON (${e.message})`)
    }
  }

  const manifest = join(dir, 'canvas.json')
  if (!existsSync(manifest)) return [...problems, 'canvas.json: missing — nothing tells the canvas what to show, in which order']
  let data
  try {
    data = JSON.parse(readFileSync(manifest, 'utf8'))
  } catch (e) {
    return [...problems, `canvas.json: not valid JSON (${e.message})`]
  }
  if (!isObject(data) || !Array.isArray(data.sections)) return [...problems, 'canvas.json: no "sections" array']
  data.sections.forEach((s, si) => {
    const where = isObject(s) && typeof s.title === 'string' ? s.title : `section ${si + 1}`
    if (!isObject(s)) return problems.push(`canvas.json: section ${si + 1} is not an object`)
    if (!Array.isArray(s.frames)) return problems.push(`canvas.json: ${where} has no "frames" array`)
    s.frames.forEach((f, fi) => {
      const file = typeof f === 'string' ? f : isObject(f) && typeof f.file === 'string' ? f.file : null
      if (!file) return problems.push(`canvas.json: ${where}, frame ${fi + 1} has no "file"`)
      const clean = file.replace(/^\.\//, '')
      if (clean.startsWith('/') || clean.split(/[\\/]/).includes('..')) return problems.push(`canvas.json: ${file} is outside .jarvis/design/`)
      if (!DRAWN.test(clean)) return problems.push(`canvas.json: ${file} is not a kind the canvas draws`)
      if (!existsSync(join(dir, clean))) return problems.push(`canvas.json: ${file} doesn't exist`)
      if (/\.html?$/i.test(clean)) problems.push(...pageProblems(dir, clean))
    })
  })
  return problems
}

/** A page's links that lead nowhere: a stylesheet, an image, a font it reads beside it, or one fetched from the web. */
function pageProblems(dir, page) {
  const html = readFileSync(join(dir, page), 'utf8')
  const out = []
  if (!/<meta[^>]+name=["']viewport["'][^>]*width=\d+/i.test(html)) out.push(`${page}: no <meta name="viewport" content="width=…">: its frame's width is guessed`)
  const refs = [...html.matchAll(/(?:src|href)=["']([^"'#?]+)/gi), ...html.matchAll(/url\(\s*["']?([^"')#?]+)/gi)].map((m) => m[1])
  for (const r of new Set(refs)) {
    if (/^(data:|mailto:|tel:|javascript:)/i.test(r)) continue
    if (/^(https?:)?\/\//i.test(r)) {
      if (/\.(png|jpe?g|webp|gif|avif|svg)$/i.test(r)) out.push(`${page}: ${r} — an image from the web: download it beside the page`)
      continue
    }
    const target = resolve(join(dir, dirname(page)), r)
    if (!existsSync(target)) out.push(`${page}: ${r} doesn't exist`)
  }
  return out
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const project = resolve(process.argv[2] ?? '.')
  const problems = check(project)
  for (const p of problems) console.log(`✗ ${p}`)
  console.log(problems.length ? `${problems.length} problem(s)` : '✓ tokens.css derived, canvas.json and its pages hold')
  process.exit(problems.length ? 1 : 0)
}
