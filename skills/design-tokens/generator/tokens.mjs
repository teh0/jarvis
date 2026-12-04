#!/usr/bin/env node
// Run, never read. The app's theme, generated from `.jarvis/design/tokens.json` by Style Dictionary.
//
//   node <skill>/generator/tokens.mjs init <project> [--dart <path>] [--swift <path> --colorsets <path>]
//        [--kotlin <path>] [--css <path>]
//     copies this generator into `<project>/tool/tokens/` (with the package.json and lockfile that pin Style
//     Dictionary), writes `config.json` (the outputs given, else the ones it already holds), then generates. Run again
//     to refresh a project's copy.
//   node tool/tokens/tokens.mjs            regenerates every output of `config.json`
//   node tool/tokens/tokens.mjs --check    regenerates in memory and lists every output that differs: exits 1 then
//
// Outputs, each a path from the project's root: `dart` (Flutter: ThemeData, ColorScheme, a ThemeExtension of every
// colour role, text styles, spacing), `swift` (SwiftUI: colours read from the asset catalog, fonts, spacing) with
// `colorsets` (an asset catalog folder: one colour set per role, its dark appearance beside), `kotlin` (Compose:
// colours, Material 3 colour schemes, text styles, spacing; its package read from the path after `java/` or
// `kotlin/`), `css` (a web app: shadcn's variables in `:root` and `.dark`, mapped for Tailwind in `@theme inline`).
// A group of `number` tokens (opacities) is output as constants, like a group of dimensions; on the web, in `:root`.
// The palette is never output: code reads the roles. Modes: the base is light, `$extensions.mode.dark` is dark.
// Style Dictionary is installed once per lockfile, by `npm ci`, outside the project: in `$JARVIS_TOKENS_CACHE`, else
// `~/.cache/jarvis-tokens/<the lockfile's hash>/`. Offline after the first run; the same versions everywhere.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const SHIPPED = ['tokens.mjs', 'package.json', 'package-lock.json']
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const REF = /^\{([^{}]+)\}$/
const MODE = '__mode'
const RAW = 'palette'

// ─── Modes ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Every token of the tree with its path, the type it has or inherits, and its modes. */
function walk(tree) {
  const out = []
  const visit = (node, path, type) => {
    const own = typeof node.$type === 'string' ? node.$type : type
    if ('$value' in node) {
      const modes = isObject(node.$extensions) && isObject(node.$extensions.mode) ? node.$extensions.mode : {}
      out.push({ path, type: own, node, modes })
      return
    }
    for (const [k, v] of Object.entries(node)) if (!k.startsWith('$') && isObject(v)) visit(v, [...path, k], own)
  }
  if (isObject(tree)) visit(tree, [], undefined)
  return out
}

const refsOf = (v) => [...JSON.stringify(v ?? null).matchAll(/"\s*\{([^{}"]+)\}\s*"/g)].map((m) => m[1])

/**
 * The tree, with a twin of every token the dark mode changes under `__mode.dark`: those it gives a value, and every
 * token pointing to one of them, however far — their references moved to the twins. Style Dictionary then resolves
 * both modes in one pass. Other modes are named, never output.
 */
export function withModes(tree) {
  const tokens = walk(tree)
  const others = [...new Set(tokens.flatMap((t) => Object.keys(t.modes)))].filter((m) => m !== 'dark')
  const changed = new Set(tokens.filter((t) => 'dark' in t.modes).map((t) => t.path.join('.')))
  for (let grew = true; grew; ) {
    grew = false
    for (const t of tokens)
      if (!changed.has(t.path.join('.')) && refsOf(t.node.$value).some((p) => changed.has(p))) {
        changed.add(t.path.join('.'))
        grew = true
      }
  }
  const twin = (v) => JSON.parse(JSON.stringify(v ?? null).replace(/"\s*\{([^{}"]+)\}\s*"/g, (m, p) => (changed.has(p) ? `"{${MODE}.dark.${p}}"` : m)))
  const dark = {}
  for (const t of tokens.filter((t) => changed.has(t.path.join('.')))) {
    let at = dark
    for (const k of t.path.slice(0, -1)) at = at[k] ??= {}
    const { $extensions, ...rest } = t.node
    at[t.path.at(-1)] = { ...rest, $type: t.type, $value: twin('dark' in t.modes ? t.modes.dark : t.node.$value) }
  }
  return { tree: { ...tree, [MODE]: { dark } }, others }
}

// ─── Values ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A dimension in px (`16px`, `1rem`, `{ value, unit }`, a number); `em` kept apart for letter spacing. */
export function measure(v) {
  if (typeof v === 'number') return { px: v }
  const m = isObject(v) ? { n: Number(v.value), u: String(v.unit ?? 'px') } : /^\s*(-?[\d.]+)\s*([a-z%]*)\s*$/i.exec(String(v ?? ''))
  if (!m) return null
  const [n, u] = isObject(v) ? [m.n, m.u] : [Number(m[1]), m[2] || 'px']
  if (Number.isNaN(n)) return null
  if (u === 'px' || u === 'pt' || u === 'dp') return { px: n }
  if (u === 'rem') return { px: n * 16 }
  if (u === 'em') return { em: n }
  return null
}

const milliseconds = (v) => {
  const m = isObject(v) ? [null, v.value, v.unit] : /^\s*(-?[\d.]+)\s*(ms|s)\s*$/.exec(String(v ?? ''))
  return m ? Number(m[1]) * (m[2] === 's' ? 1000 : 1) : null
}

/** `#rrggbb` or `#rrggbbaa` → its four channels, 0–255. */
export function channels(hex) {
  const h = String(hex).replace('#', '')
  const full = h.length <= 4 ? [...h].map((c) => c + c).join('') : h
  const [r, g, b, a = 255] = (full.length === 6 ? full + 'ff' : full).match(/../g).map((x) => parseInt(x, 16))
  return { r, g, b, a }
}

const GENERIC = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', '-apple-system', 'blinkmacsystemfont', 'emoji', 'math', 'fangsong'])
const families = (v) => (Array.isArray(v) ? v : String(v ?? '').split(',')).map((f) => String(f).trim().replace(/^["']|["']$/g, '')).filter(Boolean)
const named = (v) => families(v).filter((f) => !GENERIC.has(f.toLowerCase()))
const generic = (v) => families(v).find((f) => GENERIC.has(f.toLowerCase()))?.toLowerCase()
const weight = (w) => {
  const n = typeof w === 'number' ? w : { thin: 100, hairline: 100, light: 300, normal: 400, regular: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800, black: 900 }[String(w).toLowerCase().replace(/[-\s]/g, '')] ?? Number(w)
  return Math.min(900, Math.max(100, Math.round((Number.isNaN(n) ? 400 : n) / 100) * 100))
}
const num = (n) => String(Math.round(n * 10000) / 10000)

// ─── Names ──────────────────────────────────────────────────────────────────────────────────────────────────────────

const RESERVED = new Set(['default', 'new', 'is', 'in', 'as', 'do', 'if', 'for', 'var', 'val', 'let', 'case', 'class', 'enum', 'switch', 'return', 'true', 'false', 'null', 'nil', 'super', 'this', 'self', 'static', 'const', 'final', 'object', 'fun', 'func', 'init', 'extension', 'protocol', 'operator', 'repeat', 'where', 'while', 'with', 'import', 'package', 'internal', 'public', 'private', 'open', 'override', 'try', 'throw', 'catch', 'typealias', 'when', 'break', 'continue', 'else', 'void', 'dynamic'])

/** A token's name in code: camelCase of its path below its group, led by the group's name when it would start with a digit or be a keyword. */
export function memberName(path) {
  const words = path.slice(1).join('-').split(/[^A-Za-z0-9]+/).filter(Boolean)
  const camel = words.map((w, i) => (i === 0 ? w.charAt(0).toLowerCase() + w.slice(1) : w.charAt(0).toUpperCase() + w.slice(1))).join('')
  if (!camel || /^\d/.test(camel) || RESERVED.has(camel)) return path[0].replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')) + camel.charAt(0).toUpperCase() + camel.slice(1)
  return camel
}

const kebab = (path) => path.join('-').replace(/[^\w-]/g, '').toLowerCase()

// ─── What the formats read ──────────────────────────────────────────────────────────────────────────────────────────

/** The resolved tokens, sorted for every output: roles in both modes, then each group by type. */
export function collect(allTokens) {
  const byPath = new Map(allTokens.map((t) => [t.path.join('.'), t]))
  const own = allTokens.filter((t) => t.path[0] !== MODE && t.path[0] !== RAW)
  const darkOf = (t) => byPath.get([MODE, 'dark', ...t.path].join('.')) ?? t
  const roles = own.filter((t) => t.$type === 'color').map((t) => ({ path: t.path, name: memberName(t.path), key: t.path.slice(1).join('-'), description: t.$description, light: t.$value, dark: darkOf(t).$value }))
  const group = (type) => own.filter((t) => t.$type === type).map((t) => ({ path: t.path, group: t.path[0], name: memberName(t.path), key: kebab(t.path.slice(1)), description: t.$description, value: t.$value }))
  const unmoded = own.filter((t) => t.$type !== 'color' && byPath.has([MODE, 'dark', ...t.path].join('.')) && JSON.stringify(darkOf(t).$value) !== JSON.stringify(t.$value))
  return {
    roles,
    dimensions: group('dimension'),
    texts: group('typography'),
    fonts: group('fontFamily'),
    numbers: group('number'),
    durations: group('duration'),
    eases: group('cubicBezier'),
    shadows: group('shadow'),
    unmoded: unmoded.map((t) => t.path.join('.')),
  }
}

const groups = (items) => [...new Set(items.map((i) => i.group))].map((g) => [g, items.filter((i) => i.group === g)])
const pascal = (s) => s.replace(/(^|[^A-Za-z0-9]+)([A-Za-z0-9])/g, (_, __, c) => c.toUpperCase())

/** The shadcn roles Material's colour scheme needs, and where each lands. */
const SCHEME = [
  ['primary', 'primary'],
  ['onPrimary', 'primary-foreground'],
  ['secondary', 'secondary'],
  ['onSecondary', 'secondary-foreground'],
  ['tertiary', 'accent'],
  ['onTertiary', 'accent-foreground'],
  ['error', 'destructive'],
  ['onError', 'destructive-foreground'],
  ['surface', 'background'],
  ['onSurface', 'foreground'],
  ['surfaceContainer', 'card'],
  ['surfaceContainerHighest', 'muted'],
  ['onSurfaceVariant', 'muted-foreground'],
  ['outline', 'input'],
  ['outlineVariant', 'border'],
]
const REQUIRED = ['background', 'foreground', 'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'destructive', 'destructive-foreground']

function requireRoles(roles) {
  const keys = new Set(roles.map((r) => r.key))
  const missing = REQUIRED.filter((k) => !keys.has(k))
  if (missing.length) throw new Error(`tokens.json: no colour role ${missing.map((m) => `« ${m} »`).join(', ')}: the app's colour scheme needs them`)
  return (key) => roles.find((r) => r.key === key)
}

const header = (c, ctx) => [`${c} Generated from ${ctx.source} by tool/tokens (Style Dictionary ${ctx.version}).`, `${c} Never edit it: change the tokens, then run \`node tool/tokens/tokens.mjs\`.`]
const doc = (c, d, indent = '') => (d ? `${indent}${c} ${String(d).replace(/\s+/g, ' ')}\n` : '')

// ─── Flutter ────────────────────────────────────────────────────────────────────────────────────────────────────────

const dartColor = (hex) => {
  const { r, g, b, a } = channels(hex)
  return `Color(0x${[a, r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()})`
}
const dartString = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

/** The M3 text theme's slots each text style fills, by its name. */
const TEXT_THEME = { display: ['displayLarge'], title: ['headlineMedium'], heading: ['titleMedium'], body: ['bodyLarge', 'bodyMedium'], label: ['labelLarge'], caption: ['bodySmall'] }

function dartText(v) {
  const size = measure(v.fontSize)?.px ?? 16
  const fam = named(v.fontFamily)
  const ls = measure(v.letterSpacing)
  const parts = [
    fam[0] ? `fontFamily: ${dartString(fam[0])}` : null,
    fam.length > 1 ? `fontFamilyFallback: [${fam.slice(1).map(dartString).join(', ')}]` : null,
    `fontSize: ${num(size)}`,
    v.fontWeight === undefined ? null : `fontWeight: FontWeight.w${weight(v.fontWeight)}`,
    typeof v.lineHeight === 'number' ? `height: ${num(v.lineHeight)}` : null,
    ls ? `letterSpacing: ${num(ls.px ?? ls.em * size)}` : null,
  ].filter(Boolean)
  return `TextStyle(${parts.join(', ')})`
}

const dartShadow = (v) => `[${(Array.isArray(v) ? v : [v]).map((s) => `BoxShadow(color: ${dartColor(s.color)}, offset: Offset(${num(measure(s.offsetX)?.px ?? 0)}, ${num(measure(s.offsetY)?.px ?? 0)}), blurRadius: ${num(measure(s.blur)?.px ?? 0)}, spreadRadius: ${num(measure(s.spread)?.px ?? 0)})`).join(', ')}]`

export function dart(t, ctx) {
  const role = requireRoles(t.roles)
  const fields = t.roles.map((r) => r.name)
  const set = (mode) => `AppColors(\n${t.roles.map((r) => `    ${r.name}: ${dartColor(r[mode])},`).join('\n')}\n  )`
  const out = [...header('//', ctx), '// ignore_for_file: type=lint', '', "import 'package:flutter/material.dart';", '']
  out.push(
    '/// Every colour role, one set per mode: `AppColors.of(context).primary`.',
    '@immutable',
    'class AppColors extends ThemeExtension<AppColors> {',
    `  const AppColors({\n${fields.map((f) => `    required this.${f},`).join('\n')}\n  });`,
    '',
    ...t.roles.map((r) => `${doc('///', r.description, '  ')}  final Color ${r.name};`),
    '',
    `  static const light = ${set('light')};`,
    '',
    `  static const dark = ${set('dark')};`,
    '',
    '  static AppColors of(BuildContext context) => Theme.of(context).extension<AppColors>()!;',
    '',
    '  @override',
    `  AppColors copyWith({${fields.map((f) => `Color? ${f}`).join(', ')}}) => AppColors(\n${fields.map((f) => `    ${f}: ${f} ?? this.${f},`).join('\n')}\n  );`,
    '',
    '  @override',
    '  AppColors lerp(AppColors? other, double t) {',
    '    if (other is! AppColors) return this;',
    `    return AppColors(\n${fields.map((f) => `      ${f}: Color.lerp(${f}, other.${f}, t)!,`).join('\n')}\n    );`,
    '  }',
    '}',
  )
  const klass = (name, lines) => (lines.length ? ['', `abstract final class ${name} {`, ...lines, '}'] : [])
  for (const [g, items] of groups(t.dimensions)) out.push(...klass(`App${pascal(g)}`, items.map((d) => `${doc('///', d.description, '  ')}  static const double ${d.name} = ${num(measure(d.value)?.px ?? 0)};`)))
  for (const [g, items] of groups(t.numbers)) out.push(...klass(`App${pascal(g)}`, items.map((d) => `${doc('///', d.description, '  ')}  static const double ${d.name} = ${num(Number(d.value))};`)))
  out.push(...klass('AppText', t.texts.map((x) => `${doc('///', x.description, '  ')}  static const TextStyle ${x.name} = ${dartText(x.value)};`)))
  out.push(...klass('AppDurations', t.durations.map((d) => `  static const Duration ${d.name} = Duration(milliseconds: ${Math.round(milliseconds(d.value) ?? 0)});`)))
  out.push(...klass('AppEasing', t.eases.map((e) => `  static const Cubic ${e.name} = Cubic(${e.value.map(num).join(', ')});`)))
  out.push(...klass('AppShadows', t.shadows.map((s) => `  static const List<BoxShadow> ${s.name} = ${dartShadow(s.value)};`)))
  const slots = t.texts.flatMap((x) => (TEXT_THEME[x.path.slice(1).join('-')] ?? []).map((slot) => `${slot}: AppText.${x.name}`))
  const scheme = SCHEME.filter(([, k]) => role(k)).map(([slot, k]) => `${slot}: c.${role(k).name}`)
  out.push(
    '',
    '/// The app\'s theme: `MaterialApp(theme: AppTheme.light, darkTheme: AppTheme.dark)`.',
    'abstract final class AppTheme {',
    '  static ThemeData get light => _theme(Brightness.light, AppColors.light);',
    '  static ThemeData get dark => _theme(Brightness.dark, AppColors.dark);',
    '',
    '  static ThemeData _theme(Brightness brightness, AppColors c) => ThemeData(',
    '    brightness: brightness,',
    `    colorScheme: ColorScheme(\n      brightness: brightness,\n${scheme.map((x) => `      ${x},`).join('\n')}\n    ),`,
    `    scaffoldBackgroundColor: c.${role('background').name},`,
    slots.length ? `    textTheme: const TextTheme(\n${slots.map((x) => `      ${x},`).join('\n')}\n    ),` : null,
    '    extensions: [c],',
    '  );',
    '}',
  )
  return out.filter((l) => l !== null).join('\n') + '\n'
}

// ─── SwiftUI ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** iOS's text styles and their default sizes: a style scales with Dynamic Type from the nearest. */
const IOS_STYLES = [['largeTitle', 34], ['title', 28], ['title2', 22], ['title3', 20], ['headline', 17], ['body', 17], ['callout', 16], ['subheadline', 15], ['footnote', 13], ['caption', 12], ['caption2', 11]]
const nearest = (size, bold) => IOS_STYLES.filter(([n]) => (bold ? n !== 'body' : n !== 'headline')).reduce((a, b) => (Math.abs(b[1] - size) < Math.abs(a[1] - size) ? b : a))[0]
const SWIFT_WEIGHT = { 100: 'ultraLight', 200: 'thin', 300: 'light', 400: 'regular', 500: 'medium', 600: 'semibold', 700: 'bold', 800: 'heavy', 900: 'black' }
const swiftString = (s) => JSON.stringify(String(s))

function swiftText(v) {
  const size = measure(v.fontSize)?.px ?? 17
  const w = weight(v.fontWeight ?? 400)
  const style = nearest(size, w >= 600)
  const fam = named(v.fontFamily)
  const design = { 'ui-monospace': '.monospaced', monospace: '.monospaced', 'ui-serif': '.serif', serif: '.serif', 'ui-rounded': '.rounded' }[generic(v.fontFamily)] ?? '.default'
  const font = fam[0] ? `.custom(${swiftString(fam[0])}, size: ${num(size)}, relativeTo: .${style}).weight(.${SWIFT_WEIGHT[w]})` : `.system(.${style}, design: ${design}, weight: .${SWIFT_WEIGHT[w]})`
  const ls = measure(v.letterSpacing)
  const line = typeof v.lineHeight === 'number' ? Math.max(0, size * (v.lineHeight - 1)) : 0
  return `TextStyle(font: ${font}, size: ${num(size)}, lineSpacing: ${num(line)}, tracking: ${num(ls ? (ls.px ?? ls.em * size) : 0)})`
}

const swiftColor = (hex) => {
  const { r, g, b, a } = channels(hex)
  return `Color(.sRGB, red: ${num(r / 255)}, green: ${num(g / 255)}, blue: ${num(b / 255)}, opacity: ${num(a / 255)})`
}

export function swift(t, ctx) {
  const out = [...header('//', ctx), '', 'import SwiftUI', '', 'public enum Tokens {']
  out.push('  /// Every colour role, a colour set of the asset catalog with its dark appearance.', '  public enum Colors {')
  out.push(...t.roles.map((r) => `${doc('///', r.description, '    ')}    public static let ${r.name} = Color(${swiftString(r.key)})`), '  }')
  for (const [g, items] of groups(t.dimensions)) out.push('', `  public enum ${pascal(g)} {`, ...items.map((d) => `${doc('///', d.description, '    ')}    public static let ${d.name}: CGFloat = ${num(measure(d.value)?.px ?? 0)}`), '  }')
  for (const [g, items] of groups(t.numbers)) out.push('', `  public enum ${pascal(g)} {`, ...items.map((d) => `${doc('///', d.description, '    ')}    public static let ${d.name}: Double = ${num(Number(d.value))}`), '  }')
  if (t.texts.length) out.push('', '  /// Text styles: `Text("…").textStyle(Tokens.Typography.body)`.', '  public enum Typography {', ...t.texts.map((x) => `${doc('///', x.description, '    ')}    public static let ${x.name} = ${swiftText(x.value)}`), '  }')
  if (t.durations.length) out.push('', '  /// In seconds.', '  public enum Durations {', ...t.durations.map((d) => `    public static let ${d.name}: Double = ${num((milliseconds(d.value) ?? 0) / 1000)}`), '  }')
  if (t.eases.length) out.push('', '  public enum Ease {', ...t.eases.map((e) => `    public static let ${e.name} = UnitCurve.bezier(startControlPoint: UnitPoint(x: ${num(e.value[0])}, y: ${num(e.value[1])}), endControlPoint: UnitPoint(x: ${num(e.value[2])}, y: ${num(e.value[3])}))`), '  }')
  if (t.shadows.length)
    out.push('', '  public enum Shadow {', ...t.shadows.map((s) => `    public static let ${s.name}: [ShadowStyle] = [${(Array.isArray(s.value) ? s.value : [s.value]).map((x) => `ShadowStyle(color: ${swiftColor(x.color)}, radius: ${num((measure(x.blur)?.px ?? 0) / 2)}, x: ${num(measure(x.offsetX)?.px ?? 0)}, y: ${num(measure(x.offsetY)?.px ?? 0)})`).join(', ')}]`), '  }')
  out.push('')
  out.push('  public struct TextStyle: Sendable {', '    public let font: Font', '    public let size: CGFloat', '    public let lineSpacing: CGFloat', '    public let tracking: CGFloat', '  }')
  if (t.shadows.length) out.push('', '  public struct ShadowStyle: Sendable {', '    public let color: Color', '    public let radius: CGFloat', '    public let x: CGFloat', '    public let y: CGFloat', '  }')
  out.push('}', '', 'public extension View {', '  func textStyle(_ style: Tokens.TextStyle) -> some View {', '    font(style.font).lineSpacing(style.lineSpacing).tracking(style.tracking)', '  }')
  if (t.shadows.length) out.push('', '  func shadowStyle(_ shadows: [Tokens.ShadowStyle]) -> some View {', '    shadows.reduce(AnyView(self)) { view, s in AnyView(view.shadow(color: s.color, radius: s.radius, x: s.x, y: s.y)) }', '  }')
  out.push('}')
  return out.join('\n') + '\n'
}

/** The asset catalog's colour sets: `{ "<name>.colorset/Contents.json": … }`, and the folder's own `Contents.json`. */
export function colorsets(t) {
  const component = (x) => `0x${x.toString(16).padStart(2, '0').toUpperCase()}`
  const entry = (hex, dark) => {
    const { r, g, b, a } = channels(hex)
    return { ...(dark ? { appearances: [{ appearance: 'luminosity', value: 'dark' }] } : {}), color: { 'color-space': 'srgb', components: { alpha: (a / 255).toFixed(3), blue: component(b), green: component(g), red: component(r) } }, idiom: 'universal' }
  }
  const json = (o) => JSON.stringify(o, null, 2) + '\n'
  const files = { 'Contents.json': json({ info: { author: 'xcode', version: 1 } }) }
  for (const r of t.roles) files[`${r.key}.colorset/Contents.json`] = json({ colors: [entry(r.light), entry(r.dark, true)], info: { author: 'xcode', version: 1 } })
  return files
}

// ─── Compose ────────────────────────────────────────────────────────────────────────────────────────────────────────

const ktColor = (hex) => {
  const { r, g, b, a } = channels(hex)
  return `Color(0x${[a, r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()})`
}
const ktFloat = (n) => `${num(n)}${Number.isInteger(Number(num(n))) ? '.0' : ''}f`
const ktUnit = (n, u) => (n < 0 ? `(${num(n)}).${u}` : `${num(n)}.${u}`)
const KT_GENERIC = { monospace: 'FontFamily.Monospace', 'ui-monospace': 'FontFamily.Monospace', serif: 'FontFamily.Serif', 'ui-serif': 'FontFamily.Serif', cursive: 'FontFamily.Cursive' }

export function kotlin(t, ctx) {
  const role = requireRoles(t.roles)
  const fonts = t.fonts.map((f) => ({ ...f, fallback: KT_GENERIC[generic(f.value)] ?? (generic(f.value) ? 'FontFamily.SansSerif' : 'FontFamily.Default') }))
  const fontOf = (v) => {
    const ref = fonts.find((f) => JSON.stringify(families(f.value)) === JSON.stringify(families(v)))
    return ref ? `fonts.${ref.name}` : KT_GENERIC[generic(v)] ?? 'FontFamily.Default'
  }
  const text = (v) => {
    const size = measure(v.fontSize)?.px ?? 16
    const ls = measure(v.letterSpacing)
    return [
      `fontFamily = ${fontOf(v.fontFamily)}`,
      `fontSize = ${ktUnit(size, 'sp')}`,
      v.fontWeight === undefined ? null : `fontWeight = FontWeight(${weight(v.fontWeight)})`,
      typeof v.lineHeight === 'number' ? `lineHeight = ${ktUnit(size * v.lineHeight, 'sp')}` : null,
      ls ? (ls.em !== undefined ? `letterSpacing = ${ktUnit(ls.em, 'em')}` : `letterSpacing = ${ktUnit(ls.px, 'sp')}`) : null,
    ].filter(Boolean).join(', ')
  }
  const imports = [
    'androidx.compose.material3.ColorScheme',
    'androidx.compose.material3.darkColorScheme',
    'androidx.compose.material3.lightColorScheme',
    'androidx.compose.runtime.Immutable',
    'androidx.compose.ui.graphics.Color',
    'androidx.compose.ui.text.TextStyle',
    'androidx.compose.ui.text.font.FontFamily',
    'androidx.compose.ui.text.font.FontWeight',
    'androidx.compose.ui.unit.Dp',
    'androidx.compose.ui.unit.dp',
    'androidx.compose.ui.unit.em',
    'androidx.compose.ui.unit.sp',
    t.eases.length ? 'androidx.compose.animation.core.CubicBezierEasing' : null,
  ].filter(Boolean).sort()
  const out = [...header('//', ctx), '', `package ${ctx.package}`, '', ...imports.map((i) => `import ${i}`), '']
  out.push('/** Every colour role, one set per mode. */', '@Immutable', 'data class AppColors(', ...t.roles.map((r) => `${doc('/**', r.description ? `${r.description} */` : '', '    ')}    val ${r.name}: Color,`), ')', '')
  const set = (mode) => t.roles.map((r) => `    ${r.name} = ${ktColor(r[mode])},`).join('\n')
  out.push(`val LightAppColors = AppColors(\n${set('light')}\n)`, '', `val DarkAppColors = AppColors(\n${set('dark')}\n)`, '')
  const scheme = SCHEME.filter(([, k]) => role(k)).map(([slot, k]) => `${slot} = ${role(k).name}`).join(', ')
  const args = `\n${[scheme, `background = ${role('background').name}`, `onBackground = ${role('foreground').name}`].join(', ').split(', ').map((x) => `    ${x},`).join('\n')}\n`
  out.push('/** Material 3\'s colour scheme from the roles: `MaterialTheme(colorScheme = colors.toColorScheme(dark))`. */', 'fun AppColors.toColorScheme(dark: Boolean): ColorScheme =', `  if (dark) darkColorScheme(${args.replace(/\n    /g, '\n      ')}  )`, `  else lightColorScheme(${args.replace(/\n    /g, '\n      ')}  )`)
  for (const [g, items] of groups(t.dimensions)) out.push('', `object App${pascal(g)} {`, ...items.map((d) => `    val ${d.name}: Dp = ${ktUnit(measure(d.value)?.px ?? 0, 'dp')}`), '}')
  for (const [g, items] of groups(t.numbers)) out.push('', `object App${pascal(g)} {`, ...items.map((d) => `    const val ${d.name}: Float = ${ktFloat(Number(d.value))}`), '}')
  if (fonts.length)
    out.push('', '/** The font families: the platform\'s until the app passes the ones it bundles, `AppFonts(body = FontFamily(Font(R.font.…)))`. */', '@Immutable', 'data class AppFonts(', ...fonts.map((f) => `    /** ${families(f.value).join(', ')} */\n    val ${f.name}: FontFamily = ${f.fallback},`), ')')
  if (t.texts.length)
    out.push('', '@Immutable', 'data class AppText(', ...t.texts.map((x) => `    val ${x.name}: TextStyle,`), ')', '', `fun appText(fonts: AppFonts${fonts.length ? ' = AppFonts()' : ''}) = AppText(`, ...t.texts.map((x) => `    ${x.name} = TextStyle(${text(x.value)}),`), ')')
  if (t.durations.length) out.push('', '/** In milliseconds. */', 'object AppDurations {', ...t.durations.map((d) => `    const val ${d.name} = ${Math.round(milliseconds(d.value) ?? 0)}`), '}')
  if (t.eases.length) out.push('', 'object AppEasing {', ...t.eases.map((e) => `    val ${e.name} = CubicBezierEasing(${e.value.map(ktFloat).join(', ')})`), '}')
  if (t.shadows.length)
    out.push('', '@Immutable', 'data class AppShadow(val color: Color, val offsetX: Dp, val offsetY: Dp, val blur: Dp, val spread: Dp)', '', 'object AppShadows {', ...t.shadows.map((s) => `    val ${s.name} = listOf(${(Array.isArray(s.value) ? s.value : [s.value]).map((x) => `AppShadow(${ktColor(x.color)}, ${['offsetX', 'offsetY', 'blur', 'spread'].map((k) => ktUnit(measure(x[k])?.px ?? 0, 'dp')).join(', ')})`).join(', ')})`), '}')
  return out.join('\n') + '\n'
}

/** The package a Kotlin file's path says: what follows `java/` or `kotlin/`. */
export function kotlinPackage(path) {
  const parts = path.split(/[\\/]/)
  const at = Math.max(parts.lastIndexOf('java'), parts.lastIndexOf('kotlin'))
  if (at < 0 || at >= parts.length - 2) throw new Error(`config.json: kotlin « ${path} » is under no \`java/\` or \`kotlin/\` source folder: its package can't be read`)
  return parts.slice(at + 1, -1).join('.')
}

// ─── Web ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const px = (v) => {
  const m = measure(v)
  return m ? (m.px !== undefined ? `${num(m.px)}px` : `${num(m.em)}em`) : String(v)
}
const cssShadow = (v) => (Array.isArray(v) ? v : [v]).map((s) => `${s.inset ? 'inset ' : ''}${px(s.offsetX)} ${px(s.offsetY)} ${px(s.blur)} ${px(s.spread)} ${s.color}`).join(', ')
const cssFamily = (v) => families(v).map((f) => (GENERIC.has(f.toLowerCase()) ? f : /\s/.test(f) ? `"${f}"` : f)).join(', ')

/** shadcn's variables in `:root` and `.dark`, and Tailwind's theme in `@theme inline` (its namespaces). */
export function css(t, ctx) {
  const out = [...header('/*', ctx).map((l) => `${l} */`), '']
  out.push(':root {', ...t.roles.map((r) => `  --${r.key}: ${r.light};`), ...t.numbers.map((n) => `  --${n.group}-${n.key}: ${num(Number(n.value))};`), '}', '', '.dark {', ...t.roles.map((r) => `  --${r.key}: ${r.dark};`), '}', '')
  const theme = [...t.roles.map((r) => `  --color-${r.key}: var(--${r.key});`)]
  const ns = { space: 'spacing', radius: 'radius' }
  for (const d of t.dimensions) theme.push(`  --${ns[d.group] ?? d.group}-${d.key}: ${px(d.value)};`)
  for (const f of t.fonts) theme.push(`  --font-${f.key}: ${cssFamily(f.value)};`)
  for (const x of t.texts) {
    const v = x.value
    theme.push(`  --text-${x.key}: ${px(v.fontSize)};`)
    if (typeof v.lineHeight === 'number') theme.push(`  --text-${x.key}--line-height: ${num(v.lineHeight)};`)
    if (v.fontWeight !== undefined) theme.push(`  --text-${x.key}--font-weight: ${weight(v.fontWeight)};`)
    if (v.letterSpacing !== undefined) theme.push(`  --text-${x.key}--letter-spacing: ${px(v.letterSpacing)};`)
  }
  for (const s of t.shadows) theme.push(`  --shadow-${s.key}: ${cssShadow(s.value)};`)
  for (const e of t.eases) theme.push(`  --ease-${e.key}: cubic-bezier(${e.value.map(num).join(', ')});`)
  for (const d of t.durations) theme.push(`  --duration-${d.key}: ${Math.round(milliseconds(d.value) ?? 0)}ms;`)
  out.push('@theme inline {', ...theme, '}')
  return out.join('\n') + '\n'
}

// ─── Style Dictionary ───────────────────────────────────────────────────────────────────────────────────────────────

const FORMATS = { dart, swift, kotlin, css }

/**
 * Every file the config's outputs hold, by path from the project's root, from `tokens.json`'s parsed content. Style
 * Dictionary reads the tokens, resolves every reference in both modes and turns every colour to hex; the formats
 * above write each stack's file.
 */
export async function generate(tree, outputs, { StyleDictionary, version, source = '.jarvis/design/tokens.json' }) {
  const { tree: both, others } = withModes(tree)
  const toHex = StyleDictionary.hooks.transforms['color/hex'].transform
  const hex = (v) => (typeof v === 'string' && v.startsWith('#') ? v.toLowerCase() : toHex({ $value: v, value: v, $type: 'color', type: 'color' }, {}, { usesDtcg: true }))
  const formats = {}
  for (const [name, fn] of Object.entries(FORMATS))
    formats[`jarvis/${name}`] = ({ dictionary, file }) => fn(collect(dictionary.allTokens), { ...file.options, version, source })
  const platforms = {}
  for (const [kind, path] of Object.entries(outputs)) {
    if (kind === 'colorsets') continue
    if (!FORMATS[kind]) throw new Error(`config.json: « ${kind} » is no output (${[...Object.keys(FORMATS), 'colorsets'].join(', ')})`)
    platforms[kind] = { transforms: ['jarvis/hex', 'jarvis/shadow-hex'], files: [{ destination: path, format: `jarvis/${kind}`, options: kind === 'kotlin' ? { package: kotlinPackage(path) } : {} }] }
  }
  if (outputs.colorsets) platforms.colorsets = { transforms: ['jarvis/hex'], files: [{ destination: 'colorsets', format: 'jarvis/colorsets' }] }
  formats['jarvis/colorsets'] = ({ dictionary }) => JSON.stringify(colorsets(collect(dictionary.allTokens)))
  const sd = new StyleDictionary(
    {
      tokens: both,
      usesDtcg: true,
      log: { verbosity: 'silent', warnings: 'disabled' },
      hooks: {
        formats,
        transforms: {
          'jarvis/hex': { type: 'value', filter: (t) => t.$type === 'color', transform: (t) => hex(t.$value) },
          'jarvis/shadow-hex': {
            type: 'value',
            transitive: true,
            filter: (t) => t.$type === 'shadow',
            transform: (t) => (Array.isArray(t.$value) ? t.$value.map((s) => ({ ...s, color: hex(s.color) })) : { ...t.$value, color: hex(t.$value.color) }),
          },
        },
      },
      platforms,
    },
    { verbosity: 'silent' },
  )
  await sd.hasInitialized
  const files = {}
  const notes = others.map((m) => `mode « ${m} » is not output: the app has light (the base) and dark`)
  for (const kind of Object.keys(platforms)) {
    const [{ output }] = await sd.formatPlatform(kind)
    if (kind === 'colorsets') for (const [f, body] of Object.entries(JSON.parse(output))) files[join(outputs.colorsets, f)] = body
    else files[outputs[kind]] = output
  }
  const unmoded = collect((await sd.getPlatformTokens(Object.keys(platforms)[0] ?? 'none')).allTokens ?? []).unmoded
  if (unmoded.length) notes.push(`only colours change with the mode in the app: ${unmoded.join(', ')} keep their light value`)
  return { files, notes }
}

// ─── The command ────────────────────────────────────────────────────────────────────────────────────────────────────

const PROJECT = resolve(HERE, '..', '..')

/** Style Dictionary, as this folder's lockfile pins it: installed once in the cache, imported from there. */
async function loadStyleDictionary(dir) {
  const lock = readFileSync(join(dir, 'package-lock.json'))
  const root = process.env.JARVIS_TOKENS_CACHE || join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'jarvis-tokens')
  const home = join(root, createHash('sha256').update(lock).digest('hex').slice(0, 16))
  if (!existsSync(join(home, 'node_modules', 'style-dictionary', 'package.json'))) {
    mkdirSync(root, { recursive: true })
    const tmp = mkdtempSync(join(root, 'install-'))
    for (const f of ['package.json', 'package-lock.json']) copyFileSync(join(dir, f), join(tmp, f))
    execFileSync('npm', ['ci', '--no-audit', '--no-fund', '--ignore-scripts', '--loglevel=error'], { cwd: tmp, stdio: ['ignore', 'ignore', 'inherit'] })
    try {
      renameSync(tmp, home)
    } catch {
      rmSync(tmp, { recursive: true, force: true }) // another run installed it meanwhile
    }
  }
  const req = createRequire(join(home, 'package.json'))
  const version = JSON.parse(readFileSync(join(home, 'node_modules', 'style-dictionary', 'package.json'), 'utf8')).version
  return { StyleDictionary: (await import(pathToFileURL(req.resolve('style-dictionary')).href)).default, version }
}

function readConfig(dir) {
  const file = join(dir, 'config.json')
  if (!existsSync(file)) throw new Error(`${file}: missing — run \`node <design-tokens skill>/generator/tokens.mjs init <project> --dart …\``)
  const config = JSON.parse(readFileSync(file, 'utf8'))
  if (!isObject(config.outputs) || !Object.keys(config.outputs).length) throw new Error(`${file}: no "outputs"`)
  if (config.outputs.colorsets && !config.outputs.swift) throw new Error(`${file}: "colorsets" without "swift": nothing reads them`)
  return { tokens: config.tokens ?? '.jarvis/design/tokens.json', outputs: config.outputs }
}

/** Every file under a folder, by path from `root`. */
const filesUnder = (root, dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir), { recursive: true }).map((f) => join(dir, String(f))).filter((f) => statSync(join(root, f)).isFile()) : [])

async function run(check) {
  const config = readConfig(HERE)
  const { StyleDictionary, version } = await loadStyleDictionary(HERE)
  const tree = JSON.parse(readFileSync(join(PROJECT, config.tokens), 'utf8'))
  const { files, notes } = await generate(tree, config.outputs, { StyleDictionary, version, source: config.tokens })
  for (const n of notes) console.log(`· ${n}`)
  const stale = config.outputs.colorsets ? filesUnder(PROJECT, config.outputs.colorsets).filter((f) => !(f in files) && !f.endsWith('.DS_Store')) : []
  if (check) {
    const differ = Object.entries(files).filter(([f, body]) => !existsSync(join(PROJECT, f)) || readFileSync(join(PROJECT, f), 'utf8') !== body).map(([f]) => f)
    for (const f of [...differ, ...stale]) console.log(`✗ ${f} is not what ${config.tokens} gives: regenerate it with \`node tool/tokens/tokens.mjs\`, never by hand`)
    console.log(differ.length + stale.length ? `${differ.length + stale.length} file(s) out of date` : `✓ the theme is the tokens' (${Object.keys(files).length} files)`)
    return differ.length + stale.length ? 1 : 0
  }
  for (const f of stale) rmSync(join(PROJECT, f))
  for (const [f, body] of Object.entries(files)) {
    mkdirSync(dirname(join(PROJECT, f)), { recursive: true })
    writeFileSync(join(PROJECT, f), body)
  }
  console.log(`✓ ${Object.keys(files).length} files generated from ${config.tokens}: ${Object.values(config.outputs).join(', ')}`)
  return 0
}

/** Copies the generator into `<project>/tool/tokens/`, writes its config, generates. */
async function init(project, args) {
  const dir = join(project, 'tool', 'tokens')
  mkdirSync(dir, { recursive: true })
  for (const f of SHIPPED) copyFileSync(join(HERE, f), join(dir, f))
  const outputs = {}
  for (let i = 0; i < args.length; i += 2) {
    const kind = args[i].replace(/^--/, '')
    if (!args[i].startsWith('--') || !args[i + 1]) throw new Error(`init: « ${args[i]} » — give each output as --<kind> <path>`)
    outputs[kind] = relative(project, resolve(project, args[i + 1])).split(sep).join('/')
  }
  const file = join(dir, 'config.json')
  const before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  const config = { tokens: before.tokens ?? '.jarvis/design/tokens.json', outputs: Object.keys(outputs).length ? outputs : before.outputs }
  if (!config.outputs) throw new Error('init: no output given (--dart, --swift with --colorsets, --kotlin, --css)')
  writeFileSync(file, JSON.stringify(config, null, 2) + '\n')
  execFileSync(process.execPath, [join(dir, 'tokens.mjs')], { cwd: project, stdio: 'inherit' })
}

if (process.argv[1] && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2)
  try {
    if (cmd === 'init') await init(resolve(rest[0] ?? '.'), rest.slice(1))
    else process.exitCode = await run(cmd === '--check')
  } catch (e) {
    console.log(`✗ ${e.message}`)
    process.exitCode = 1
  }
}
