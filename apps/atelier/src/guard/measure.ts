// The guard's counters: what must not come back into the code, counted in the sources. Each counter returns its hits
// (`file: what`), so a failing guard says where. Taken from the hygiene audit (.scratch/hygiene/components-audit.md).
import ts from 'typescript'
import { frenchWordsOf, isFrenchSentence } from './french'
import { RENDERER, deadExports, unreachableFiles } from './reach'
import { ROLES } from '../shared/roles'

/** A source file, its path from the repository's root. */
export type Source = { path: string; text: string }

const KIT = `${RENDERER}components/ui/`
const isTest = (path: string): boolean => /\.test\.[cm]?[jt]sx?$/.test(path)
const isScript = (path: string): boolean => /\.([cm]?js|tsx?)$/.test(path)
const inRenderer = (s: Source): boolean => s.path.startsWith(RENDERER) && /\.tsx?$/.test(s.path) && !isTest(s.path)
const outsideKit = (s: Source): boolean => inRenderer(s) && !s.path.startsWith(KIT)

// ── Reading code through the TypeScript AST, so comments never count ──────

const kindOf = (path: string): ts.ScriptKind => (path.endsWith('x') ? ts.ScriptKind.TSX : path.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS)
const trees = new Map<string, ts.SourceFile>()
function treeOf(s: Source): ts.SourceFile {
  const key = `${s.path}\0${s.text}`
  let tree = trees.get(key)
  if (!tree) trees.set(key, (tree = ts.createSourceFile(s.path, s.text, ts.ScriptTarget.Latest, true, kindOf(s.path))))
  return tree
}
function walk(s: Source, visit: (node: ts.Node) => void): void {
  const go = (n: ts.Node): void => {
    visit(n)
    ts.forEachChild(n, go)
  }
  go(treeOf(s))
}
const isStringish = (n: ts.Node): n is ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | ts.TemplateLiteralLikeNode =>
  ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)
/** Every string written in a file: literals and the fixed parts of templates (JSX attribute values included). */
function stringsOf(s: Source): string[] {
  const out: string[] = []
  walk(s, (n) => isStringish(n) && out.push(n.text))
  return out
}
/** Each match of `pattern` in the strings of the files kept by `keep`, as `file: match`. */
function inStrings(sources: Source[], keep: (s: Source) => boolean, pattern: RegExp, accept: (m: RegExpMatchArray) => boolean = () => true): string[] {
  const hits: string[] = []
  for (const s of sources.filter(keep)) for (const text of stringsOf(s)) for (const m of text.matchAll(pattern)) if (accept(m)) hits.push(`${s.path}: ${m[0]}`)
  return hits
}

// ── Colours ───────────────────────────────────────────────────────────────

const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
const COLOUR_UTILITY = 'bg|text|border(?:-[trblxy])?|fill|stroke|ring|ring-offset|outline|from|via|to|shadow|decoration|divide|caret|accent|placeholder'
const HARDCODED = new RegExp(
  [
    '(?<![&\\w])#[0-9a-fA-F]{3,8}\\b',
    // `_` may come before (`shadow-[0_6px_rgb(…)]`): no word boundary there
    '(?<![a-zA-Z])(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\\(',
    `(?<![\\w-])(?:${COLOUR_UTILITY})-(?:white|black|(?:${PALETTE})-\\d{2,3})(?![\\w-])`,
  ].join('|'),
  'g',
)
// A negative utility (`-ml-[18px]`, `hover:-mt-[2px]`) carries its sign before the name, inside the class
const ARBITRARY = /(?<![\w-])(?:[\w-]+:)*!?-?([a-z][a-z0-9-]*)-\[([^\]\s]+)\]/g
const COLOUR_ARBITRARY = new RegExp(`^(?:${COLOUR_UTILITY})$`)
const isColourValue = (v: string): boolean => /^(?:var\(--|#|rgb|hsl|oklch|oklab|color-mix|color:|image:)/.test(v)

/** The token file: the palette, the roles in each theme, the utilities pointing at them (renderer/src/tokens.css). */
export const TOKENS = `${RENDERER}tokens.css`

/** CSS custom properties whose value is a colour, followed through `var()`: name → its value and the file defining it. */
function colourVars(sources: Source[]): Map<string, { value: string; path: string }> {
  const defined = new Map<string, { value: string; path: string }>()
  for (const s of sources) {
    if (!s.path.startsWith(RENDERER) || !s.path.endsWith('.css')) continue
    for (const m of s.text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) if (!defined.has(m[1])) defined.set(m[1], { value: m[2].trim(), path: s.path })
  }
  const colour = new Map<string, { value: string; path: string }>()
  const direct = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color-mix)\(|^(?:transparent|currentColor|white|black)$/
  for (let grew = true; grew; ) {
    grew = false
    for (const [name, def] of defined) {
      if (colour.has(name)) continue
      const refs = [...def.value.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1])
      if (!direct.test(def.value) && !refs.some((r) => colour.has(r))) continue
      colour.set(name, def)
      grew = true
    }
  }
  return colour
}
/** A Tailwind utility's variable: `--color-*`, or a family's own namespace (`--background-color-*`, `--shadow-*`…), or
 *  the typography plugin's (`--tw-prose-*`). */
const UTILITY = /^--(?:color|background-color|text-color|border-color|shadow|tw-prose)-/
/** A role; inside the token file, also the palette and a utility that points at a role. */
const isRole = (name: string, def: { value: string; path: string }): boolean =>
  ROLES.includes(name) ||
  (def.path === TOKENS && (/^--(?:palette-|tint$)/.test(name) || (UTILITY.test(name) && ROLES.some((r) => def.value === `var(${r})`))))

const THEMES = { ash: /(?:^|\n):root,\s*\.theme-ash\s*\{([^}]*)\}/, dark: /(?:^|\n)\.theme-dark\s*\{([^}]*)\}/, onyx: /(?:^|\n)\.theme-onyx\s*\{([^}]*)\}/ }
/** Each role a theme of the token file leaves without a value, as `role: theme`. */
export function missingRoles(sources: Source[], roles: readonly string[] = ROLES): string[] {
  const text = sources.find((s) => s.path === TOKENS)?.text.replace(/\/\*[\s\S]*?\*\//g, '') ?? ''
  const missing: string[] = []
  for (const role of roles)
    for (const [theme, block] of Object.entries(THEMES)) if (!new RegExp(`(?:^|[\\s;])${role}\\s*:`).test(text.match(block)?.[1] ?? '')) missing.push(`${role}: ${theme}`)
  return missing
}

// ── French ────────────────────────────────────────────────────────────────

/** Every name a file gives: identifiers, kebab-case names in strings (classes, variables), CSS selectors and variables. */
function namesOf(s: Source): string[] {
  if (s.path.endsWith('.css')) return [...s.text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:--|\.)([a-zA-Z][\w-]*)/g)].map((m) => m[0].replace(/^\./, ''))
  if (!isScript(s.path)) return [...s.text.matchAll(/\b[a-zA-Z_][\w]*\b/g)].map((m) => m[0])
  const names: string[] = []
  walk(s, (n) => {
    if (ts.isIdentifier(n)) names.push(n.text)
    else if (isStringish(n)) for (const m of n.text.matchAll(/(?<![\w-])-{0,2}[a-z][a-z0-9]*(?:-[a-z0-9]+)+/g)) names.push(m[0].replace(/^-+/, ''))
  })
  return names
}
/** Screen text written straight into the JSX: words between tags, and the readable attributes given as plain strings. */
function jsxText(s: Source): string[] {
  const out: string[] = []
  walk(s, (n) => {
    if (ts.isJsxText(n) && /\p{L}{2,}/u.test(n.text)) out.push(n.text.trim())
    else if (ts.isJsxAttribute(n) && /^(?:title|placeholder|aria-label|alt|label)$/.test(n.name.getText()) && n.initializer && ts.isStringLiteral(n.initializer) && /\p{L}{2,}/u.test(n.initializer.text))
      out.push(n.initializer.text)
  })
  return out
}

// ── Type ──────────────────────────────────────────────────────────────────

/** A size or weight utility, its variants before it: `md:text-xl`, `font-bold`, `text-[13px]`. */
const TYPE = /(?<![\w-])((?:[\w-]+:)*)((?:text-(?:xs|sm|md|lg|base|\d?xl|small|body|reading|channel|heading|title|display|\[\d[^\]]*\]))|(?:font-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black|\[\d[^\]]*\])))(?![\w-])/g
/** Inside a JSX `style={…}`: a configuration's `fontSize` (a drawing library's) is not the screen's type. */
const inStyle = (n: ts.Node): boolean => {
  for (let p: ts.Node | undefined = n.parent; p; p = p.parent) if (ts.isJsxAttribute(p)) return p.name.getText() === 'style'
  return false
}
/** The scale's sizes and weights (index.css); the headings are their own utilities. */
const TYPE_SCALE = new Set(['text-xs', 'text-sm', 'text-md', 'text-lg', 'font-normal', 'font-medium', 'font-semibold'])

// ── The catalogue ─────────────────────────────────────────────────────────

/** The screen's text (fr.json). */
export const CATALOGUE = 'apps/atelier/src/shared/i18n/fr.json'
/** Every key of the catalogue, plural suffixes folded into their base ('a.n_one', 'a.n_other' → 'a.n'). */
function catalogueKeys(text: string): string[] {
  const keys = new Set<string>()
  const go = (o: Record<string, unknown>, at: string): void => {
    for (const [k, v] of Object.entries(o)) {
      const key = `${at}${k}`
      if (v && typeof v === 'object') go(v as Record<string, unknown>, `${key}.`)
      else keys.add(key.replace(/_(?:zero|one|two|few|many|other)$/, ''))
    }
  }
  go(JSON.parse(text) as Record<string, unknown>, '')
  return [...keys]
}

// ── The bridge ────────────────────────────────────────────────────────────

/** The preload: what the renderer reaches of the main process (`window.atelier`). */
const PRELOAD = 'apps/atelier/src/preload/index.ts'
const MAIN = 'apps/atelier/src/main/'
const propName = (n: ts.PropertyName): string => (ts.isIdentifier(n) || ts.isStringLiteral(n) ? n.text : n.getText())
/** The members of the preload's `atelier` object, a group's own members as `group.member`. */
function bridgeMembers(s: Source): string[] {
  const out: string[] = []
  walk(s, (n) => {
    if (!ts.isVariableDeclaration(n) || n.name.getText() !== 'atelier' || !n.initializer || !ts.isObjectLiteralExpression(n.initializer)) return
    for (const p of n.initializer.properties) {
      if (!p.name) continue
      const name = propName(p.name)
      if (ts.isPropertyAssignment(p) && ts.isObjectLiteralExpression(p.initializer))
        for (const q of p.initializer.properties) q.name && out.push(`${name}.${propName(q.name)}`)
      else out.push(name)
    }
  })
  return out
}
/** The channel names called with one of `calls` (`ipcMain.handle`, `ipcRenderer.invoke`…) in a file's code. */
function channelsOf(s: Source, calls: RegExp): string[] {
  const out: string[] = []
  walk(s, (n) => {
    if (ts.isCallExpression(n) && calls.test(n.expression.getText()) && n.arguments[0] && ts.isStringLiteral(n.arguments[0])) out.push(n.arguments[0].text)
  })
  return out
}

// ── The counters ──────────────────────────────────────────────────────────

const hits = (s: Source, items: string[]): string[] => items.map((x) => `${s.path}: ${x}`)
const uncommented = (s: Source): string => s.text.replace(/\/\*[\s\S]*?\*\//g, '')
/** The renderer's stylesheets but the token file. */
const cssOutsideTokens = (sources: Source[]): Source[] => sources.filter((s) => s.path.startsWith(RENDERER) && s.path.endsWith('.css') && s.path !== TOKENS)

export const COUNTERS = {
  /** `<button>` written by hand instead of the kit's Button. */
  rawButtons: (sources: Source[]): string[] => sources.filter(outsideKit).flatMap((s) => hits(s, s.text.match(/<button\b/g) ?? [])),
  /** Colours written in components: hex, colour functions, Tailwind's own palette. */
  hardcodedColors: (sources: Source[]): string[] => inStrings(sources, inRenderer, HARDCODED),
  /** Tailwind arbitrary colours (`text-[var(--x)]`, `bg-[color-mix(…)]`) instead of a role's class. */
  arbitraryColorValues: (sources: Source[]): string[] => inStrings(sources, inRenderer, ARBITRARY, (m) => COLOUR_ARBITRARY.test(m[1]) && isColourValue(m[2])),
  /** Tailwind arbitrary sizes in px or rem (`w-[240px]`, `text-[13px]`) instead of the kit's sizes. */
  arbitrarySizeValues: (sources: Source[]): string[] => inStrings(sources, inRenderer, ARBITRARY, (m) => /^-?\d*\.?\d+(?:px|rem)$/.test(m[2])),
  /** Type outside the scale (index.css, the type scale): an old variant, a Tailwind size or weight the scale hasn't, an
   *  arbitrary one, an inline `fontSize`/`fontWeight` style outside the kit, a size in px or a weight a stylesheet writes. */
  typeOutsideScale: (sources: Source[]): string[] => [
    ...inStrings(sources, inRenderer, TYPE, (m) => !TYPE_SCALE.has(m[2])),
    ...sources.filter(outsideKit).flatMap((s) => {
      const found: string[] = []
      walk(s, (n) => ts.isIdentifier(n) && (n.text === 'fontSize' || n.text === 'fontWeight') && ts.isPropertyAssignment(n.parent) && inStyle(n) && found.push(n.text))
      return hits(s, found)
    }),
    ...sources
      .filter((s) => s.path.startsWith(RENDERER) && s.path.endsWith('.css'))
      .flatMap((s) => hits(s, [...uncommented(s).matchAll(/font-(size|weight)\s*:\s*([^;}]+)/g)].filter((m) => (m[1] === 'size' ? /^\d*\.?\d+(?:px|rem)$/ : /^(?!(?:400|500|600|inherit)$)/).test(m[2].trim())).map((m) => `font-${m[1]}: ${m[2].trim()}`))),
  ],
  /** Full-screen layers (`fixed inset-0`) drawn outside the kit's dialogs. */
  handMadeOverlays: (sources: Source[]): string[] =>
    sources.filter(outsideKit).flatMap((s) => hits(s, stringsOf(s).filter((x) => /(?<![\w-])fixed(?![\w-])/.test(x) && /(?<![\w-])inset-0(?![\w-])/.test(x)))),
  /** Renderer files the entry point no longer reaches. */
  unreachableFiles,
  /** Exports nobody imports nor uses. */
  deadExports,
  /** Renderer code files over 400 lines. */
  filesOver400Lines: (sources: Source[]): string[] => sources.filter((s) => inRenderer(s) && s.text.split('\n').length > 401).map((s) => s.path),
  /** French names in the code: identifiers, CSS names, file and folder names. */
  frenchIdentifiers: (sources: Source[]): string[] =>
    sources.filter((s) => s.path !== CATALOGUE).flatMap((s) => [
      ...(frenchWordsOf(s.path.replace(/^apps\/atelier\//, '')).length ? [`${s.path}: (file name)`] : []),
      ...hits(s, namesOf(s).filter((n) => frenchWordsOf(n).length > 0)),
    ]),
  /** Screen text in the renderer's JSX instead of `t()`. */
  jsxTextOutsideT: (sources: Source[]): string[] => sources.filter((s) => inRenderer(s) && s.path.endsWith('.tsx')).flatMap((s) => hits(s, jsxText(s))),
  /** French sentences in code strings outside the catalogue (fr.json): screen text to move there, AI text to translate. */
  frenchStrings: (sources: Source[]): string[] =>
    sources.filter((s) => isScript(s.path) && !isTest(s.path)).flatMap((s) => hits(s, stringsOf(s).filter((x) => x.trim().length > 2 && isFrenchSentence(x)).map((x) => x.slice(0, 60)))),
  /** Colour variables defined in the renderer's CSS that are not roles (nor a Tailwind alias of one). */
  nonRoleColorVars: (sources: Source[]): string[] => [...colourVars(sources)].filter(([name, def]) => !isRole(name, def)).map(([name]) => name),
  /** Components reaching for a colour variable that is not a role. */
  nonRoleColorVarRefs: (sources: Source[]): string[] => {
    const colours = colourVars(sources)
    return inStrings(sources, inRenderer, /var\((--[\w-]+)\)/g, (m) => colours.has(m[1]) && !ROLES.includes(m[1]))
  },
  /** Shadows written outside the token file (where the elevations and the relief live): arbitrary `shadow-[…]`, an inline
   *  `boxShadow`, a `box-shadow:` in another stylesheet. */
  boxShadowOutsideTokens: (sources: Source[]): string[] => [
    ...inStrings(sources, inRenderer, ARBITRARY, (m) => m[1] === 'shadow'),
    ...sources.filter(inRenderer).flatMap((s) => {
      const found: string[] = []
      walk(s, (n) => ts.isIdentifier(n) && n.text === 'boxShadow' && found.push('boxShadow'))
      return hits(s, found)
    }),
    ...cssOutsideTokens(sources).flatMap((s) => hits(s, uncommented(s).match(/box-shadow\s*:/g) ?? [])),
  ],
  /** The relief material (tokens.css) reached for outside the kit: a `relief*` class or a `--relief-*` role in a screen. */
  reliefOutsideKit: (sources: Source[]): string[] => [
    ...inStrings(sources, outsideKit, /(?<![\w.-])relief(?:-[a-z]+)*(?![\w-])|var\(--relief-[\w-]+\)/g),
    ...cssOutsideTokens(sources).filter((s) => !s.path.startsWith(KIT)).flatMap((s) => hits(s, uncommented(s).match(/var\(--relief-[\w-]+\)/g) ?? [])),
  ],
  /** Components (a function declared with a capital) whose name another renderer file also gives one: two `TicketCard`s
   *  are one to rename (the spec: a component carries a unique name in the app). */
  duplicateComponentNames: (sources: Source[]): string[] => {
    const where = new Map<string, string[]>()
    for (const s of sources.filter((x) => inRenderer(x) && x.path.endsWith('.tsx')))
      for (const st of treeOf(s).statements)
        if (ts.isFunctionDeclaration(st) && st.name && /^[A-Z]/.test(st.name.text)) where.set(st.name.text, [...(where.get(st.name.text) ?? []), s.path])
    return [...where].filter(([, paths]) => paths.length > 1).flatMap(([name, paths]) => paths.map((p) => `${p}: ${name}`)).sort()
  },
  /** Catalogue keys (fr.json) that no code reads: named whole in a string, or a family reached by a template's fixed
   *  head (`settings.agents.session.${k}.label`). Tests don't count: a key only a test reads is dead. */
  unusedMessageKeys: (sources: Source[]): string[] => {
    const catalogue = sources.find((s) => s.path === CATALOGUE)
    if (!catalogue) return []
    const named = new Set<string>()
    const heads: string[] = []
    for (const s of sources.filter((x) => isScript(x.path) && !isTest(x.path)))
      walk(s, (n) => {
        if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) named.add(n.text)
        else if (ts.isTemplateHead(n) && /^[a-zA-Z][\w.]*\.$/.test(n.text)) heads.push(n.text)
      })
    return hits(catalogue, catalogueKeys(catalogue.text).filter((k) => !named.has(k) && !heads.some((h) => k.startsWith(h))))
  },
  /** What the preload hands the renderer that no renderer code reaches (tests aside): a member (`atelier.footer`), or a
   *  group's member (`atelier.spotify.installed`) — reached through the group or an alias of it (`const t = atelier.trail`). */
  unusedBridgeApis: (sources: Source[]): string[] => {
    const preload = sources.find((s) => s.path === PRELOAD)
    if (!preload) return []
    const code = sources.filter(inRenderer).map((s) => s.text)
    const reaches = (path: string): boolean => {
      const [group, member] = path.split('.')
      const head = new RegExp(`\\batelier\\??\\s*\\.\\s*${group}\\b`)
      if (!member) return code.some((text) => head.test(text))
      const tail = new RegExp(`\\??\\s*\\.\\s*${member}\\b`)
      return code.some((text) => head.test(text) && tail.test(text))
    }
    return hits(preload, bridgeMembers(preload).filter((m) => !reaches(m)))
  },
  /** IPC channels with one end only: the main process answers one (`ipcMain.handle`/`on`) the preload never names, or
   *  the preload calls one (`invoke`/`send`) the main process never answers. */
  unusedIpcChannels: (sources: Source[]): string[] => {
    const preload = sources.find((s) => s.path === PRELOAD)
    if (!preload) return []
    const main = sources.filter((s) => s.path.startsWith(MAIN) && /\.ts$/.test(s.path) && !isTest(s.path))
    const answered = main.flatMap((s) => channelsOf(s, /^ipcMain\.(?:handle|handleOnce|on|once)$/).map((c) => ({ c, s })))
    const named = new Set(stringsOf(preload))
    const called = channelsOf(preload, /^ipcRenderer\.(?:invoke|send|sendSync)$/)
    const known = new Set(answered.map((a) => a.c))
    return [...answered.filter((a) => !named.has(a.c)).map((a) => `${a.s.path}: ${a.c}`), ...hits(preload, called.filter((c) => !known.has(c)))]
  },
} satisfies Record<string, (sources: Source[]) => string[]>

export type Counter = keyof typeof COUNTERS
