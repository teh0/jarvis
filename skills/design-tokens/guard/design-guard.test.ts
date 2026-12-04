// The design guard: every page, component and stylesheet of the app takes its colours, sizes, radii, opacities and
// fonts from the theme generated from `.jarvis/design/tokens.json` (its roles as Tailwind classes or `var(--…)`), and
// holds none of the AI look's mechanical tells. Tailwind's own scale steps (`p-4`, `text-sm`, `bg-primary/90`) are
// allowed; an arbitrary value (`p-[13px]`), a palette colour (`bg-blue-500`) or a literal in a style is not.
//
// A finding: put the value on a role of the theme. A value no role holds becomes a token in `tokens.json`, then
// `node tool/tokens/tokens.mjs`. An exception goes into `allowed` only on the person's word, with their reason.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Settings, filled when the guard is added.

/** The project's root (where `tool/tokens/` is), from this file's folder. */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '.')
/** The app's sources, from the root: every `.tsx`, `.jsx`, `.css` and `.scss` file below them is held. */
const sources = ['app', 'src', 'components', 'pages']
/** Hand-written theme files, from the root, skipped like the generated outputs of `tool/tokens/config.json`. */
const theme: string[] = []
/** Wanted exceptions, each on the person's word: the rule, the text it allows, a file (a path's end, or null for any) and their reason. */
const allowed: Allowed[] = [
  // { rule: 'sparkle', match: 'Sparkles', file: null, reason: "<the person's reason, design.md>" },
]

/**
 * The known deviations of an app that had drift when the guard came: debt that only shrinks. Written once by
 * `DESIGN_GUARD_BASELINE=write npx vitest run design-guard`, on the person's word.
 */
const baseline = join(dirname(fileURLToPath(import.meta.url)), 'design-guard-baseline.txt')

// The rules.

const palette = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
const colourUtility = '(?:bg|text|border(?:-[trblxyse])?|ring|ring-offset|outline|fill|stroke|from|via|to|shadow|accent|caret|decoration|divide|placeholder)'
const arbitrary = (utility: string) => `(?<![\\w-])-?(?:[\\w-]+:)*${utility}-\\[(?!var\\()`
const literal = '-?(?:[1-9][\\d.]*|0?\\.\\d*[1-9]\\d*)'

const rules: [string, string][] = [
  ['raw-colour', `(?<![\\w&])#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\\b|\\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\\(\\s*[\\d.]|(?<![\\w-])${colourUtility}-(?:(?:${palette})-\\d{2,3}|white|black)\\b`],
  ['raw-font-size', `${arbitrary('text')}[\\d.]|\\bfontSize:\\s*['"]?\\d|\\bfont-size:\\s*[\\d.]+(?:px|rem|em|pt)`],
  ['raw-font', `${arbitrary('font')}|\\bfontFamily:\\s*['"]|\\bfont-family:\\s*(?!var\\(|inherit)`],
  ['raw-spacing', `${arbitrary('(?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|inset|inset-x|inset-y|top|right|bottom|left|start|end)')}|\\b(?:padding|margin|gap|rowGap|columnGap)(?:Top|Right|Bottom|Left|Inline|Block)?:\\s*['"]?${literal}|\\b(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z]+)*:[^;}]*?(?<![\\w.-])${literal}(?:px|rem|em)\\b`],
  ['raw-size', `${arbitrary('(?:w|h|size|min-w|max-w|min-h|max-h|basis)')}|\\b(?:width|height|minWidth|maxWidth|minHeight|maxHeight):\\s*['"]?${literal}|\\b(?:width|height|min-width|max-width|min-height|max-height):\\s*${literal}(?:px|rem|em)\\b`],
  ['raw-radius', `${arbitrary('rounded(?:-[a-z]{1,2})?')}|\\bborderRadius:\\s*['"]?${literal}|\\bborder-radius:[^;}]*?(?<![\\w.-])${literal}(?:px|rem|em|%)`],
  ['raw-opacity', `${arbitrary('opacity')}|/\\[(?:0?\\.\\d|\\d+%)|\\bopacity:\\s*['"]?0?\\.\\d*[1-9]`],
  ['raw-shadow', `${arbitrary('(?:shadow|drop-shadow)')}|\\b(?:boxShadow|textShadow):\\s*['"\`]|\\b(?:box-shadow|text-shadow):\\s*(?!var\\(|none)`],
  ['sparkle', '\\b(?:Sparkles?|WandSparkles|Wand2|MagicWand|IconSparkles|SparklesIcon|AutoAwesome)\\w*\\b|[✦✧✨❇❈⁂]'],
  ['gradient-text', '\\bbg-clip-text\\b|\\bbackground-clip:\\s*text|\\b(?:Webkit)?[bB]ackgroundClip:\\s*[\'"]text'],
  // A blurred shadow with no offset is a halo.
  ['glow', `(?:shadow|drop-shadow)-\\[0_0_[^\\]]*?[1-9]|\\b(?:box-shadow|text-shadow|boxShadow|textShadow):\\s*['"\`]?\\s*0(?:px)?\\s+0(?:px)?\\s+[1-9]|drop-shadow\\(\\s*0(?:px)?\\s+0(?:px)?\\s+[1-9]`],
  ['bounce', `\\banimate-bounce\\b|cubic-bezier\\(\\s*[\\d.]+\\s*,\\s*(?:-0?\\.[2-9]|-[1-9]|1\\.[2-9]|[2-9])|cubic-bezier\\([^,)]*,[^,)]*,[^,)]*,\\s*(?:-0?\\.[2-9]|-[1-9]|1\\.[2-9]|[2-9])|['"](?:backIn|backOut|backInOut|anticipate|easeOutBack|easeInBack|easeInOutBack|easeOutElastic|easeOutBounce)['"]`],
]

// The tests.

describe('design guard', () => {
  it('the screens hold no raw value nor the AI look', () => {
    const files = screens()
    expect(files.length, `No page or stylesheet found under ${sources}: check \`root\` and \`sources\``).toBeGreaterThan(0)
    const found = files.flatMap(findings).filter((f) => !allowed.some((a) => allows(a, f)))
    if (process.env.DESIGN_GUARD_BASELINE === 'write') {
      writeFileSync(baseline, found.map(entry).sort().join('\n') + '\n')
      return
    }
    const debt = existsSync(baseline) ? readFileSync(baseline, 'utf8').split('\n').filter(Boolean) : []
    const fresh = found.filter((f) => {
      const i = debt.indexOf(entry(f))
      if (i !== -1) debt.splice(i, 1)
      return i === -1
    })
    const report = [
      fresh.length &&
        `Design guard: ${fresh.length} finding(s) in ${files.length} files.\n${fresh.map(show).join('\n')}\n` +
          'Put each value on a role of the theme; a value no role holds becomes a token in .jarvis/design/tokens.json, then ' +
          '`node tool/tokens/tokens.mjs`. An exception goes into `allowed` only on the person\'s word, with their reason. ' +
          'The baseline is never regenerated to take a new finding in.',
      debt.length && `Design guard: ${debt.length} entry(ies) of ${relative(root, baseline)} no longer found: paid off, delete these lines.\n${debt.join('\n')}`,
    ].filter(Boolean)
    if (report.length) expect.fail(report.join('\n\n'))
  })

  it('every exception has its reason and still applies', () => {
    const found = screens().flatMap(findings)
    for (const entry of allowed) {
      expect(entry.reason.trim(), `${entry.rule} « ${entry.match} »: no reason`).not.toBe('')
      expect(found.some((f) => allows(entry, f)), `${entry.rule} « ${entry.match} » allows nothing any more: remove it`).toBe(true)
    }
  })
})

// The engine.

type Allowed = { rule: string; match: string; file: string | null; reason: string }
/** A rule broken: where, and the line's text (what `allowed` matches). */
type Finding = { path: string; line: number; rule: string; text: string }

const allows = (a: Allowed, f: Finding) => f.rule === a.rule && f.text.includes(a.match) && (a.file === null || f.path.endsWith(a.file))
const show = (f: Finding) => `${f.path}:${f.line}: ${f.rule}: ${f.text.slice(0, 120)}`
/** Its line in the baseline: no line number, so an edit elsewhere keeps it. */
const entry = (f: Finding) => `${f.rule}\t${f.path}\t${f.text}`

/** Every page, component and stylesheet below `sources`, but the theme: the generated outputs and `theme`. */
function screens(): string[] {
  const skipped = theme.map((t) => resolve(root, t))
  const config = join(root, 'tool/tokens/config.json')
  if (existsSync(config))
    for (const m of readFileSync(config, 'utf8').matchAll(/"(?:swift|colorsets|dart|kotlin|css)"\s*:\s*"([^"]+)"/g)) skipped.push(resolve(root, m[1]))
  const out: string[] = []
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name.startsWith('.')) continue
      const path = join(dir, name)
      if (skipped.some((s) => path === s || path.startsWith(s + '/'))) continue
      if (statSync(path).isDirectory()) walk(path)
      else if (/\.(?:tsx|jsx|css|scss)$/.test(name)) out.push(path)
    }
  }
  for (const source of sources) if (existsSync(join(root, source))) walk(join(root, source))
  return out.sort()
}

function findings(file: string): Finding[] {
  const code = withoutComments(readFileSync(file, 'utf8'), /\.s?css$/.test(file))
  const lines = code.split('\n')
  const path = relative(root, file)
  const out: Finding[] = []
  for (const [rule, pattern] of rules)
    for (const m of code.matchAll(new RegExp(pattern, 'g'))) {
      const line = code.slice(0, m.index).split('\n').length - 1
      out.push({ path, line: line + 1, rule, text: lines[line].trim() })
    }
  return out.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule))
}

/** The source with its comments blanked, strings and line numbers kept; a stylesheet has no `//` comment. */
function withoutComments(source: string, css: boolean): string {
  const b = [...source]
  let depth = 0
  let inLine = false
  let string: string | null = null
  for (let i = 0; i < b.length; i++) {
    const c = b[i]
    const next = b[i + 1] ?? ''
    if (inLine) {
      if (c === '\n') inLine = false
      else b[i] = ' '
    } else if (depth > 0) {
      if (c === '*' && next === '/') {
        depth = 0
        b[i] = b[i + 1] = ' '
        i++
      } else if (c !== '\n') b[i] = ' '
    } else if (string !== null) {
      if (c === '\\') i++
      else if (c === string) string = null
    } else if (c === '/' && next === '/' && !css) {
      inLine = true
      b[i] = ' '
    } else if (c === '/' && next === '*') {
      depth = 1
      b[i] = b[i + 1] = ' '
      i++
    } else if (c === '"' || c === '`' || (c === "'" && !/[\p{L}\d]/u.test(b[i - 1] ?? ''))) string = c
  }
  return b.join('')
}
