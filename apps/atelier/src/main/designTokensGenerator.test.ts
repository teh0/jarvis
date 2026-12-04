import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import StyleDictionary from 'style-dictionary'
import { describe, expect, it } from 'vitest'
import { tokensToCss } from './designTokens.js'

/**
 * The design-tokens skill's generator (skills/design-tokens/generator/tokens.mjs): copied into a project's
 * `tool/tokens/`, it writes the app's theme from `tokens.json` through Style Dictionary. It ships with the skills, so
 * it is tested here with the Style Dictionary its lockfile pins.
 */
const skill = join(__dirname, '..', '..', '..', '..', 'skills', 'design-tokens')
const script = join(skill, 'generator', 'tokens.mjs')
type Generated = { files: Record<string, string>; notes: string[] }
type Generator = {
  generate: (tree: unknown, outputs: Record<string, string>, sd: { StyleDictionary: unknown; version: string }) => Promise<Generated>
  withModes: (tree: unknown) => { tree: Record<string, unknown>; others: string[] }
  memberName: (path: string[]) => string
  kotlinPackage: (path: string) => string
}
const load = async (): Promise<Generator> => (await import(/* @vite-ignore */ script)) as Generator
const template = JSON.parse(readFileSync(join(skill, 'templates', 'tokens.json'), 'utf8'))
const installed = join(__dirname, '..', '..', 'node_modules', 'style-dictionary')
const roles = Object.keys(template.color).filter((k) => !k.startsWith('$'))
const pinned = JSON.parse(readFileSync(join(skill, 'generator', 'package.json'), 'utf8')).dependencies['style-dictionary'] as string
const OUTPUTS = {
  dart: 'lib/theme/tokens.g.dart',
  swift: 'App/Theme/Tokens.swift',
  colorsets: 'App/Assets.xcassets/Tokens',
  kotlin: 'android/app/src/main/java/com/acme/app/theme/Tokens.kt',
  css: 'app/theme.css',
}
const run = async (tree: unknown, outputs: Record<string, string> = OUTPUTS) => (await load()).generate(tree, outputs, { StyleDictionary, version: pinned })

/** Every custom property a block of `css` sets, `var()` chains resolved against `:root` then that block. */
function resolved(css: string, selector: string): Record<string, string> {
  const block = (sel: string) => {
    const body = new RegExp(`${sel.replace(/[[\]().*]/g, '\\$&')} \\{([^}]*)\\}`).exec(css)?.[1] ?? ''
    return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
  }
  const vars = { ...block(':root'), ...block(selector) }
  const value = (v: string): string => v.replace(/var\((--[\w-]+)\)/g, (_, n) => value(vars[n] ?? ''))
  return Object.fromEntries(Object.keys(vars).map((k) => [k, value(vars[k]).toLowerCase()]))
}

describe('the design-tokens generator', () => {
  it('pins Style Dictionary exactly, the one Jarvis tests with', () => {
    expect(pinned).toMatch(/^\d+\.\d+\.\d+$/)
    expect(JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8')).version).toBe(pinned)
    const lock = JSON.parse(readFileSync(join(skill, 'generator', 'package-lock.json'), 'utf8'))
    expect(lock.packages['node_modules/style-dictionary'].version).toBe(pinned)
  })

  it('twins every token the dark mode changes, and those pointing to one', async () => {
    const { tree, others } = (await load()).withModes({
      palette: { $type: 'color', sand: { $value: '#faf6ee' }, ink: { $value: '#101418' } },
      color: {
        $type: 'color',
        background: { $value: '{palette.sand}', $extensions: { mode: { dark: '{palette.ink}', contrast: '#fff' } } },
        surface: { $value: '{color.background}' },
        border: { $value: '{palette.ink}' },
      },
    })
    expect(tree.__mode).toEqual({
      dark: { color: { background: { $type: 'color', $value: '{palette.ink}' }, surface: { $type: 'color', $value: '{__mode.dark.color.background}' } } },
    })
    expect(others).toEqual(['contrast'])
  })

  it('gives every role the values tokens.css gives it, in both modes', async () => {
    const { files } = await run(template)
    const board = tokensToCss(template)
    const app = files[OUTPUTS.css]
    expect(roles.length).toBeGreaterThan(10)
    for (const [boardSel, appSel] of [[':root', ':root'], ['[data-mode="dark"]', '.dark']]) {
      const a = resolved(board, boardSel)
      const b = resolved(app, appSel)
      for (const r of roles) expect([r, b[`--${r}`]]).toEqual([r, a[`--color-${r}`]])
    }
  })

  it('writes Flutter, SwiftUI with its colour sets, Compose and the web from one tokens.json', async () => {
    const { files, notes } = await run(template)
    expect(notes).toEqual([])
    const dart = files[OUTPUTS.dart]
    expect(dart).toMatch(/^\/\/ Generated from \.jarvis\/design\/tokens\.json by tool\/tokens \(Style Dictionary \d/)
    expect(dart).toContain('class AppColors extends ThemeExtension<AppColors>')
    expect(dart).toMatch(/static const light = AppColors\([^;]*background: Color\(0xFFFFFFFF\)/)
    expect(dart).toMatch(/static const dark = AppColors\([^;]*background: Color\(0xFF0D0E10\)/)
    expect(dart).toContain('static const double space4 = 16;')
    expect(dart).toContain("static const TextStyle body = TextStyle(fontFamily: 'Archivo', fontFamilyFallback: ['Helvetica Neue', 'Arial'], fontSize: 16, fontWeight: FontWeight.w400, height: 1.45, letterSpacing: 0);")
    expect(dart).toContain('      onPrimary: c.primaryForeground,')

    const swift = files[OUTPUTS.swift]
    expect(swift).toContain('public static let cardForeground = Color("card-foreground")')
    expect(swift).toContain('public static let body = TextStyle(font: .custom("Archivo", size: 16, relativeTo: .callout).weight(.regular)')
    const set = JSON.parse(files[`${OUTPUTS.colorsets}/card-foreground.colorset/Contents.json`])
    expect(set.colors.map((c: { appearances?: unknown; color: { components: { red: string } } }) => [c.appearances ?? null, c.color.components.red])).toEqual([
      [null, '0x0D'],
      [[{ appearance: 'luminosity', value: 'dark' }], '0xFF'],
    ])
    expect(Object.keys(files).filter((f) => f.startsWith(OUTPUTS.colorsets))).toHaveLength(roles.length + 1)

    const kotlin = files[OUTPUTS.kotlin]
    expect(kotlin).toContain('package com.acme.app.theme\n')
    expect(kotlin).toContain('    background = Color(0xFF0D0E10),')
    expect(kotlin).toContain('    val space4: Dp = 16.dp')
    expect(kotlin).toContain('display = TextStyle(fontFamily = fonts.display, fontSize = 56.sp, fontWeight = FontWeight(700), lineHeight = 53.2.sp, letterSpacing = (-0.01).em)')
    expect(files[OUTPUTS.css]).toContain('  --color-primary: var(--primary);')
    // Opacities, so a screen never types one in (the design guard, skills/design-tokens/guard/).
    expect(dart).toContain('abstract final class AppOpacity {')
    expect(dart).toContain('  static const double disabled = 0.4;')
    expect(swift).toContain('    public static let scrim: Double = 0.6')
    expect(kotlin).toContain('    const val disabled: Float = 0.4f')
    expect(resolved(files[OUTPUTS.css], ':root')['--opacity-disabled']).toBe('0.4')
    expect(Object.values(files).join('\n')).not.toMatch(/granite|palette/i)
  })

  it('turns any DTCG colour to hex, and says what the app leaves out', async () => {
    const tree = structuredClone(template)
    tree.color.primary = { $value: { colorSpace: 'oklch', components: [0.628, 0.2577, 29.23] }, $extensions: { mode: { dark: '{palette.signal.400}' } } }
    tree.radius.md.$extensions = { mode: { dark: '6px' } }
    tree.color.ring.$extensions.mode['high-contrast'] = '#000000'
    const { files, notes } = await run(tree, { dart: OUTPUTS.dart })
    expect(files[OUTPUTS.dart]).toMatch(/static const light = AppColors\([^;]*primary: Color\(0xFFFF0000\)/)
    expect(notes).toEqual(['mode « high-contrast » is not output: the app has light (the base) and dark', 'only colours change with the mode in the app: radius.md keep their light value'])
  })

  it('names what is missing rather than guessing', async () => {
    const tree = structuredClone(template)
    delete tree.color['destructive-foreground']
    await expect(run(tree, { dart: OUTPUTS.dart })).rejects.toThrow('no colour role « destructive-foreground »')
    await expect(run(template, { flutter: 'x.dart' })).rejects.toThrow('« flutter » is no output')
    const g = await load()
    expect(() => g.kotlinPackage('app/theme/Tokens.kt')).toThrow('under no `java/` or `kotlin/` source folder')
    expect([g.memberName(['space', '4']), g.memberName(['color', 'card-foreground']), g.memberName(['radius', 'default'])]).toEqual(['space4', 'cardForeground', 'radiusDefault'])
  })

  it('is copied into a project, regenerates, and its check fails on a hand edit', () => {
    const project = mkdtempSync(join(tmpdir(), 'tokens-generator-'))
    mkdirSync(join(project, '.jarvis', 'design'), { recursive: true })
    writeFileSync(join(project, '.jarvis', 'design', 'tokens.json'), JSON.stringify(template))
    // The cache the generator installs Style Dictionary in, already holding the one Jarvis has.
    const cache = mkdtempSync(join(tmpdir(), 'tokens-cache-'))
    const home = join(cache, createHash('sha256').update(readFileSync(join(skill, 'generator', 'package-lock.json'))).digest('hex').slice(0, 16))
    mkdirSync(join(home, 'node_modules'), { recursive: true })
    symlinkSync(installed, join(home, 'node_modules', 'style-dictionary'))
    const env = { ...process.env, JARVIS_TOKENS_CACHE: cache }
    execFileSync(process.execPath, [script, 'init', project, '--swift', 'App/Tokens.swift', '--colorsets', 'App/Assets.xcassets/Tokens'], { env, stdio: 'pipe' })
    expect(JSON.parse(readFileSync(join(project, 'tool', 'tokens', 'config.json'), 'utf8'))).toEqual({ tokens: '.jarvis/design/tokens.json', outputs: { swift: 'App/Tokens.swift', colorsets: 'App/Assets.xcassets/Tokens' } })
    const check = () => spawnSync(process.execPath, [join(project, 'tool', 'tokens', 'tokens.mjs'), '--check'], { env, encoding: 'utf8' })
    expect(check().status).toBe(0)
    appendFileSync(join(project, 'App', 'Tokens.swift'), '// tweaked\n')
    mkdirSync(join(project, 'App', 'Assets.xcassets', 'Tokens', 'gone.colorset'))
    writeFileSync(join(project, 'App', 'Assets.xcassets', 'Tokens', 'gone.colorset', 'Contents.json'), '{}')
    const failed = check()
    expect(failed.status).toBe(1)
    expect(failed.stdout).toContain('✗ App/Tokens.swift is not what .jarvis/design/tokens.json gives')
    expect(failed.stdout).toContain('✗ App/Assets.xcassets/Tokens/gone.colorset/Contents.json is not what')
    execFileSync(process.execPath, [join(project, 'tool', 'tokens', 'tokens.mjs')], { env, stdio: 'pipe' })
    expect(check().status).toBe(0)
  })
})
