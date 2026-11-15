import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { tokensToCss } from './designTokens.js'

/**
 * The design skill's script (skills/design/canvas.mjs): a session runs it in the project to write `tokens.css` and
 * check `canvas.json`. It ships with the skills, apart from the app, so it carries its own copy of the derivation:
 * kept equal to the one the canvas serves.
 */
const script = join(__dirname, '..', '..', '..', '..', 'skills', 'design', 'canvas.mjs')
type Script = { tokensToCss: (d: unknown) => string; check: (project: string) => string[] }
const load = async (): Promise<Script> => (await import(/* @vite-ignore */ script)) as Script

const tokens = {
  palette: { $type: 'color', sand: { 50: { $value: '#FAF6EE' } }, ink: { 950: { $value: { colorSpace: 'oklch', components: [0.2, 0.02, 250], alpha: 0.9 } } } },
  color: { $type: 'color', background: { $value: '{palette.sand.50}', $extensions: { mode: { dark: '{palette.ink.950}' } } }, surface: { $value: '{color.background}' } },
  space: { $type: 'dimension', 2: { $value: { value: 8, unit: 'px' } } },
  font: { body: { $type: 'fontFamily', $value: ['Inter Tight', 'sans-serif'] } },
  text: { body: { $type: 'typography', $value: { fontFamily: '{font.body}', fontSize: '16px', fontWeight: 400, lineHeight: 1.5 } } },
  shadow: { card: { $type: 'shadow', $value: { color: '#0000001a', offsetX: '0px', offsetY: '4px', blur: '12px', spread: '0px' } } },
  ease: { out: { $type: 'cubicBezier', $value: [0.2, 0, 0, 1] } },
}

describe('the design skill’s script', () => {
  it('derives tokens.css exactly as the canvas does', async () => {
    expect((await load()).tokensToCss(tokens)).toBe(tokensToCss(tokens))
  })

  it('writes tokens.css and names what the canvas would skip or miss', async () => {
    const project = mkdtempSync(join(tmpdir(), 'design-script-'))
    const dir = join(project, '.jarvis', 'design')
    mkdirSync(join(dir, 'screens'), { recursive: true })
    mkdirSync(join(dir, 'directions', 'tide'), { recursive: true })
    writeFileSync(join(dir, 'directions', 'tide', 'tokens.json'), JSON.stringify({ color: { $type: 'color', sea: { $value: '#0a4d68' } } }))
    writeFileSync(join(dir, 'tokens.json'), JSON.stringify(tokens))
    writeFileSync(join(dir, 'screens', 'home.html'), '<meta name="viewport" content="width=390"><link rel="stylesheet" href="../tokens.css"><img src="https://example.com/a.jpg"><img src="beach.jpg">')
    writeFileSync(join(dir, 'canvas.json'), JSON.stringify({ sections: [{ title: 'Écrans', frames: ['screens/home.html', 'screens/gone.html', '../x.html'] }, { title: 'Système', frames: [{ file: 'tokens.json' }, 'directions/tide/tokens.json'] }] }))
    const problems = (await load()).check(project)
    expect(readFileSync(join(dir, 'tokens.css'), 'utf8')).toBe(tokensToCss(tokens))
    expect(readFileSync(join(dir, 'directions', 'tide', 'tokens.css'), 'utf8')).toContain('--color-sea: #0a4d68;')
    expect(problems).toEqual([
      'screens/home.html: https://example.com/a.jpg — an image from the web: download it beside the page',
      "screens/home.html: beach.jpg doesn't exist",
      "canvas.json: screens/gone.html doesn't exist",
      'canvas.json: ../x.html is outside .jarvis/design/',
    ])
  })
})
