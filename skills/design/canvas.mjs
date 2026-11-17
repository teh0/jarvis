#!/usr/bin/env node
// Run, never read: `node <this folder>/canvas.mjs <project>`.
// Writes `tokens.css` beside every `tokens.json` of `<project>/.jarvis/design/` (the canvas's contract: every token a
// custom property on `:root`, a reference kept as `var(--…)`, each other mode under `[data-mode="<name>"]` with every
// token it changes and those pointing to them), then
// checks `canvas.json` and the pages it declares, then every diagram (`.mmd`): Mermaid's own parser when it can be
// loaded (from the project or beside Jarvis), else a check of its brackets; the house contract (its `%% title:`, no
// look of its own, the node kinds); and one numbering — each screen's number in a flow, a state or a wireframe's file
// name is a screen of the sitemap, under the same name. Prints each problem; exits 1 when there is one.
// The same derivation as the app's (apps/atelier/src/main/designTokens.ts) and the same error line as its flow view
// (src/shared/flowSource.ts, sourceLine): a test keeps them equal. The app's theme takes the same values through Style
// Dictionary (skills/design-tokens/generator): a test keeps each role's equal in both modes.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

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

/**
 * Every problem of the folder, each a line; `tokens.css` written beside each `tokens.json` on the way. What holds but
 * is no longer read goes to `notes`.
 */
export async function check(project, notes = []) {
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

  problems.push(...(await diagramProblems(dir, files)))

  const manifest = join(dir, 'canvas.json')
  if (!existsSync(manifest)) return [...problems, 'canvas.json: missing — nothing tells the canvas what to show, in which order']
  let data
  try {
    data = JSON.parse(readFileSync(manifest, 'utf8'))
  } catch (e) {
    return [...problems, `canvas.json: not valid JSON (${e.message})`]
  }
  if (!isObject(data) || (data.sections !== undefined && !Array.isArray(data.sections))) return [...problems, 'canvas.json: "sections" is not an array']
  // How the app's gallery is built and opened; its entries are the app's own list (gallery.md), never declared here.
  const g = data.gallery
  if (g !== undefined && !(isObject(g) && ['build', 'app', 'bundle'].every((k) => typeof g[k] === 'string' && g[k].trim())))
    problems.push('canvas.json: "gallery" needs "build", "app" and "bundle" (each a string)')
  let entries = 0
  ;(data.sections ?? []).forEach((s, si) => {
    const where = isObject(s) && typeof s.title === 'string' ? s.title : `section ${si + 1}`
    if (!isObject(s)) return problems.push(`canvas.json: section ${si + 1} is not an object`)
    if (!Array.isArray(s.frames)) return problems.push(`canvas.json: ${where} has no "frames" array`)
    s.frames.forEach((f, fi) => {
      // A frame naming a gallery entry, from before the app listed its own: not read.
      if (isObject(f) && 'entry' in f) return entries++
      const file = typeof f === 'string' ? f : isObject(f) && typeof f.file === 'string' ? f.file : null
      if (!file) return problems.push(`canvas.json: ${where}, frame ${fi + 1} has no "file"`)
      const clean = file.replace(/^\.\//, '')
      if (clean.startsWith('/') || clean.split(/[\\/]/).includes('..')) return problems.push(`canvas.json: ${file} is outside .jarvis/design/`)
      if (!DRAWN.test(clean)) return problems.push(`canvas.json: ${file} is not a kind the canvas draws`)
      if (!existsSync(join(dir, clean))) return problems.push(`canvas.json: ${file} doesn't exist`)
      if (/\.html?$/i.test(clean)) problems.push(...pageProblems(dir, clean))
    })
  })
  if (entries) notes.push(`canvas.json: ${entries} frame(s) with an "entry" are no longer read — the canvas takes the entries from the app's list (gallery.md): remove them`)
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

/**
 * The file's line Mermaid means by its `line` in an error: it reads the text without its front matter, its comment
 * lines — with the blank lines just above each — and the blank lines leading it. Kept equal to the flow view's.
 */
export function sourceLine(source, parsed) {
  const lines = source.split(/\r?\n/)
  let i = 0
  if (lines[0]?.trim() === '---') {
    const close = lines.findIndex((l, k) => k > 0 && l.trim() === '---')
    if (close > 0) i = close + 1
  }
  const comment = (l) => l !== undefined && /^\s*%%(?!\{)./.test(l)
  const kept = []
  for (; i < lines.length; i++) {
    if (comment(lines[i])) continue
    if (!lines[i].trim()) {
      let next = i + 1
      while (next < lines.length && !lines[next].trim()) next++
      if (kept.length === 0 || comment(lines[next])) continue
    }
    kept.push(i + 1)
  }
  return kept[parsed - 1] ?? parsed
}

const KINDS = ['entry', 'screen', 'state', 'system', 'finish', 'ref']
const NUMBERED = /^(\d+(?:\.\d+)+)\s*·\s*([^<]*)/

/** Mermaid's parser, with the DOM it needs: from the project, from beside this script, or from Jarvis's app; else null. */
let parser
async function mermaid(project) {
  if (parser !== undefined) return parser
  parser = null
  const here = dirname(fileURLToPath(import.meta.url))
  for (const base of [join(project, 'package.json'), join(here, 'package.json'), join(here, '..', '..', 'apps', 'atelier', 'package.json')]) {
    try {
      const req = createRequire(base)
      const mermaidPath = req.resolve('mermaid')
      if (typeof globalThis.window === 'undefined') {
        let win
        try {
          const { Window } = await import(pathToFileURL(req.resolve('happy-dom')).href)
          win = new Window()
        } catch {
          const { JSDOM } = await import(pathToFileURL(req.resolve('jsdom')).href)
          win = new JSDOM('').window
        }
        globalThis.window = win
        globalThis.document = win.document
      }
      const m = (await import(pathToFileURL(mermaidPath).href)).default
      parser = (text) => m.parse(text)
      return parser
    } catch {
      /* the next place */
    }
  }
  return parser
}

/** Without Mermaid: each line's brackets closed, and each `subgraph` its `end`. */
function shapeProblems(text) {
  const out = []
  let open = 0
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/"[^"]*"/g, '""').trim()
    if (line.startsWith('%%')) return
    if (/^subgraph\b/.test(line)) open++
    if (/^end$/.test(line)) open--
    const stack = []
    for (const c of line) {
      if ('[({'.includes(c)) stack.push({ '[': ']', '(': ')', '{': '}' }[c])
      else if (')]}'.includes(c) && stack.pop() !== c) return out.push(`line ${i + 1}: a bracket closed that isn't open`)
    }
    if (stack.length) out.push(`line ${i + 1}: a bracket left open`)
  })
  if (open !== 0) out.push('a `subgraph` without its `end`, or an `end` too many')
  return out
}

/** Each numbered node of a diagram: its kind (from `class`), number and name. */
function numberedNodes(text) {
  const kinds = new Map()
  for (const m of text.matchAll(/^\s*class\s+([^\s]+)\s+([\w-]+)\s*$/gm)) for (const id of m[1].split(',')) kinds.set(id.trim(), m[2])
  const out = []
  for (const m of text.matchAll(/([\p{L}\p{N}_-]+)\s*\[\s*"([^"]*)"\s*\]/gu)) {
    const n = NUMBERED.exec(m[2].trim())
    out.push({ id: m[1], kind: kinds.get(m[1]), number: n?.[1] ?? null, name: n?.[2].trim() ?? null })
  }
  return { kinds, nodes: out }
}

/** Every diagram's problems: its syntax, the house contract, and the one numbering shared with the sitemap. */
async function diagramProblems(dir, files) {
  const out = []
  const diagrams = files.filter((f) => /\.mmd$/i.test(f))
  if (diagrams.length === 0) return out
  const parse = await mermaid(dirname(dirname(dir)))
  const read = Object.fromEntries(diagrams.map((f) => [f, readFileSync(join(dir, f), 'utf8')]))
  for (const [f, text] of Object.entries(read)) {
    if (parse) {
      try {
        await parse(text)
      } catch (e) {
        // Where the parser stopped is the start of what it couldn't read (`loc.first_line`); its message's line is past it.
        const msg = String(e?.message ?? e).split('\n')
        const at = e?.hash?.loc?.first_line ?? Number(/line (\d+)/.exec(msg[0])?.[1] ?? 0)
        const said = msg.slice(/line \d+/.test(msg[0]) ? 1 : 0).join(' ').replace(/\s+/g, ' ').trim()
        out.push(`${f}: Mermaid can't read it${at ? ` (line ${sourceLine(text, at)})` : ''}: ${said.slice(0, 240)}`)
      }
    } else out.push(...shapeProblems(text).map((p) => `${f}: ${p}`))
    const head = text.split(/\r?\n/).filter((l) => l.trim())
    if (!/^%%\s?title\s*:\s*\S/.test(head[0] ?? '')) out.push(`${f}: no \`%% title: …\` on its first line: the flow view has no name for it`)
    if (!head.some((l) => /^\s*(flowchart|graph)\b/.test(l))) out.push(`${f}: no \`flowchart LR\` line: not a flowchart`)
    for (const [re, what] of [[/^\s*classDef\b/m, '`classDef`'], [/^\s*style\b/m, '`style`'], [/^\s*linkStyle\b/m, '`linkStyle`'], [/%%\{\s*init/, 'an `init` directive']])
      if (re.test(text)) out.push(`${f}: ${what}: the look is Jarvis's, a file says only each node's kind`)
    const { kinds, nodes } = numberedNodes(text)
    for (const kind of new Set(kinds.values())) if (!KINDS.includes(kind)) out.push(`${f}: class « ${kind} » is none of ${KINDS.join(', ')}`)
    for (const n of nodes) if (['screen', 'state', 'ref'].includes(n.kind) && !n.number) out.push(`${f}: ${n.id} is a ${n.kind} without its number (« 1.2 · Name »)`)
  }

  // One numbering: the sitemap gives each screen its number; flows, states and wireframes cite it.
  const sitemaps = diagrams.filter((f) => /^sitemap\//.test(f))
  if (sitemaps.length === 0) return out
  const screens = new Map()
  for (const f of sitemaps)
    for (const n of numberedNodes(read[f]).nodes.filter((n) => n.kind === 'screen' && n.number)) {
      if (screens.has(n.number) && screens.get(n.number) !== n.name) out.push(`${f}: ${n.number} is two screens, « ${screens.get(n.number)} » and « ${n.name} »`)
      screens.set(n.number, n.name)
    }
  for (const f of diagrams.filter((f) => !sitemaps.includes(f)))
    for (const n of numberedNodes(read[f]).nodes.filter((n) => ['screen', 'state', 'ref'].includes(n.kind) && n.number)) {
      if (!screens.has(n.number)) out.push(`${f}: ${n.number} « ${n.name} » is no screen of the sitemap`)
      else if (n.kind === 'screen' && screens.get(n.number) !== n.name) out.push(`${f}: ${n.number} is « ${screens.get(n.number)} » in the sitemap, « ${n.name} » here`)
    }
  for (const f of files.filter((f) => /^wireframes\/.*\.html?$/i.test(f))) {
    const m = /^(\d+(?:-\d+)+)-/.exec(f.split('/').pop())
    if (m && !screens.has(m[1].replace(/-/g, '.'))) out.push(`${f}: ${m[1].replace(/-/g, '.')} is no screen of the sitemap`)
  }
  return out
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const project = resolve(process.argv[2] ?? '.')
  const notes = []
  const problems = await check(project, notes)
  for (const p of problems) console.log(`✗ ${p}`)
  for (const n of notes) console.log(`· ${n}`)
  // `parser` is left undefined when there was no diagram to read.
  const diagrams = parser === undefined ? '' : parser ? ", diagrams read by Mermaid's parser" : ', diagrams checked without Mermaid (not found): brackets only'
  console.log(problems.length ? `${problems.length} problem(s)` : `✓ tokens.css derived, canvas.json and its pages hold${diagrams}`)
  process.exit(problems.length ? 1 : 0)
}
