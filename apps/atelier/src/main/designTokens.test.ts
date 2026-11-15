import { describe, expect, it } from 'vitest'
import { cssVar, flattenTokens, resolveToken, tokensToCss } from './designTokens.js'
import { tokenSheet } from './tokenSheet.js'

const tokens = {
  color: {
    $type: 'color',
    brand: { 500: { $value: '#ff5a1f' }, 600: { $value: { colorSpace: 'oklch', components: [0.6, 0.2, 40], alpha: 0.5 } } },
    bg: { $value: '{color.white}', $extensions: { mode: { dark: '{color.black}' } }, $description: 'The page' },
    white: { $value: { colorSpace: 'srgb', components: [1, 1, 1], hex: '#ffffff' } },
    black: { $value: '#000' },
  },
  space: { $type: 'dimension', 4: { $value: { value: 16, unit: 'px' } }, 2: { $value: '8px' } },
  radius: { card: { $type: 'dimension', $value: { value: 1, unit: 'rem' } } },
  font: { body: { $type: 'fontFamily', $value: ['Inter Tight', 'sans-serif'] } },
  text: { body: { $type: 'typography', $value: { fontFamily: '{font.body}', fontSize: { value: 15, unit: 'px' }, fontWeight: 500, lineHeight: 1.4 } } },
  shadow: { card: { $type: 'shadow', $value: { color: '#0000001a', offsetX: '0px', offsetY: '4px', blur: '12px', spread: '0px' } } },
  ease: { out: { $type: 'cubicBezier', $value: [0.2, 0, 0, 1] } },
}

describe('the design tokens (DTCG)', () => {
  it('flattens groups into tokens, each with the type it has or inherits, its modes and its description', () => {
    const all = flattenTokens(tokens)
    expect(all.map((t) => t.path)).toContain('color.brand.500')
    const bg = all.find((t) => t.path === 'color.bg')!
    expect(bg).toMatchObject({ type: 'color', description: 'The page', modes: { dark: '{color.black}' } })
    expect(flattenTokens('nope')).toEqual([])
  })

  it('names a token as a custom property', () => {
    expect(cssVar('color.brand.500')).toBe('--color-brand-500')
    expect(cssVar('Text.Body Large')).toBe('--text-body-large')
  })

  it('writes every token on :root, a reference as its variable, each kind in CSS', () => {
    const css = tokensToCss(tokens)
    expect(css).toContain('--color-brand-500: #ff5a1f;')
    expect(css).toContain('--color-brand-600: oklch(0.6 0.2 40 / 0.5);')
    expect(css).toContain('--color-white: #ffffff;')
    expect(css).toContain('--color-bg: var(--color-white);')
    expect(css).toContain('--space-4: 16px;')
    expect(css).toContain('--radius-card: 1rem;')
    expect(css).toContain('--font-body: "Inter Tight", sans-serif;')
    expect(css).toContain('--text-body-font-family: var(--font-body);')
    expect(css).toContain('--text-body-font-size: 15px;')
    expect(css).toContain('--text-body-line-height: 1.4;')
    expect(css).toContain('--shadow-card: 0px 4px 12px 0px #0000001a;')
    expect(css).toContain('--ease-out: cubic-bezier(0.2, 0, 0, 1);')
  })

  it('writes each other mode under its data-mode, with only what it changes', () => {
    const css = tokensToCss(tokens)
    const dark = css.slice(css.indexOf('[data-mode="dark"]'))
    expect(dark).toContain('--color-bg: var(--color-black);')
    expect(dark).not.toContain('--space-4')
  })

  it('repeats under a mode every token pointing to one it changes, so the mode holds on any element', () => {
    const chained = {
      ...tokens,
      surface: { $type: 'color', $value: '{color.bg}' },
      card: { $type: 'shadow', $value: { color: '{surface}', offsetX: '0px', offsetY: '1px', blur: '2px', spread: '0px' } },
    }
    const dark = tokensToCss(chained).split('[data-mode="dark"]')[1]
    expect(dark).toContain('--surface: var(--color-bg);')
    expect(dark).toContain('--card: 0px 1px 2px 0px var(--surface);')
    expect(dark).not.toContain('--color-white')
  })

  it('resolves a reference for the sheet, in a mode too, and stops on a loop', () => {
    const all = flattenTokens(tokens)
    const bg = all.find((t) => t.path === 'color.bg')!
    expect(resolveToken(all, bg)).toMatchObject({ hex: '#ffffff' })
    expect(resolveToken(all, bg, 'dark')).toBe('#000')
    const loop = flattenTokens({ a: { $value: '{b}' }, b: { $value: '{a}' } })
    expect(resolveToken(loop, loop[0])).toBeNull()
  })

  it('draws the sheet as a page of known height, and says a file that does not read', () => {
    const sheet = tokenSheet(JSON.stringify(tokens))
    expect(sheet.html).toContain('#ff5a1f')
    expect(sheet.html).toContain(`height:${sheet.height}px`)
    expect(sheet.height).toBeGreaterThan(300)
    expect(tokenSheet('{ nope').html).toContain('tokens.json')
  })
})
