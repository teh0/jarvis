import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { sourceLine } from '../shared/flowSource.js'
import { tokensToCss } from './designTokens.js'
import { captureFile, parseGalleryList } from '../shared/designGallery.js'

/**
 * The design skill's script (skills/design/canvas.mjs): a session runs it in the project to write `tokens.css` and
 * check `canvas.json` and the diagrams. It ships with the skills, apart from the app, so it carries its own copy of the
 * derivation and of the error line: kept equal to the canvas's and the flow view's.
 */
const script = join(__dirname, '..', '..', '..', '..', 'skills', 'design', 'canvas.mjs')
type Script = { tokensToCss: (d: unknown) => string; sourceLine: (s: string, n: number) => number; check: (project: string, notes?: string[]) => Promise<string[]> }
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
    const problems = await (await load()).check(project)
    expect(readFileSync(join(dir, 'tokens.css'), 'utf8')).toBe(tokensToCss(tokens))
    expect(readFileSync(join(dir, 'directions', 'tide', 'tokens.css'), 'utf8')).toContain('--color-sea: #0a4d68;')
    expect(problems).toEqual([
      'screens/home.html: https://example.com/a.jpg — an image from the web: download it beside the page',
      "screens/home.html: beach.jpg doesn't exist",
      "canvas.json: screens/gone.html doesn't exist",
      'canvas.json: ../x.html is outside .jarvis/design/',
    ])
  })

  it('checks the gallery block, takes no section as fine, and leaves old entry frames unread with a note', async () => {
    const project = mkdtempSync(join(tmpdir(), 'design-script-'))
    const dir = join(project, '.jarvis', 'design')
    mkdirSync(join(dir, 'screens'), { recursive: true })
    const gallery = { build: 'flutter build ios --simulator --debug -t lib/main_gallery.dart', app: 'build/ios/iphonesimulator/Runner.app', bundle: 'com.example.coche' }
    writeFileSync(join(dir, 'canvas.json'), JSON.stringify({ gallery }))
    expect(await (await load()).check(project)).toEqual([])
    writeFileSync(join(dir, 'canvas.json'), JSON.stringify({ gallery: { ...gallery, bundle: '' } }))
    expect(await (await load()).check(project)).toEqual(['canvas.json: "gallery" needs "build", "app" and "bundle" (each a string)'])
    const frames = [{ file: 'screens/captures/1-0-aujourdhui-vide.png', entry: 'screens/1-0-aujourdhui/vide' }, { file: 'screens/captures/x.jpg', entry: 'Screens/Today' }]
    writeFileSync(join(dir, 'canvas.json'), JSON.stringify({ gallery, sections: [{ title: '1.0', deliverable: 'screens', frames }] }))
    const notes: string[] = []
    expect(await (await load()).check(project, notes)).toEqual([])
    expect(notes).toEqual(['canvas.json: 2 frame(s) with an "entry" are no longer read — the canvas takes the entries from the app\'s list (gallery.md): remove them'])
  })

  it('puts a capture where the canvas looks for it', async () => {
    const gallery = (await import(/* @vite-ignore */ join(__dirname, '..', '..', '..', '..', 'skills', 'design', 'gallery.mjs'))) as { captureFile: typeof captureFile; readList: (t: string) => unknown[] | null }
    const list = JSON.stringify([{ id: 'components/task-row/en-retard' }, { id: 'screens/1-0-aujourdhui/normal', mode: 'dark' }, { id: 'components/forms/field/error' }, { id: 'widgets/a/b' }])
    const read = parseGalleryList(list)
    if ('error' in read) throw new Error(read.error)
    expect(gallery.readList(list)?.map((e) => gallery.captureFile(e as Parameters<typeof captureFile>[0]))).toEqual(read.entries.map(captureFile))
  })

  it('reads the error line as the flow view does', async () => {
    const src = '%% title: x\n\n%% task: y\nflowchart LR\n\n  a --> b\n  %% note\n  b --> ((\n'
    for (const n of [1, 2, 3, 4]) expect((await load()).sourceLine(src, n)).toBe(sourceLine(src, n))
  })

  it('reads every diagram with Mermaid and holds the one numbering', async () => {
    const project = mkdtempSync(join(tmpdir(), 'design-script-'))
    const dir = join(project, '.jarvis', 'design')
    for (const d of ['sitemap', 'flows', 'wireframes']) mkdirSync(join(dir, d), { recursive: true })
    writeFileSync(join(dir, 'sitemap', 'sitemap.mmd'), '%% title: Plan\nflowchart LR\n  a["1.0 · Accueil"] --> b["1.1 · Fiche"]\n  class a,b screen\n')
    writeFileSync(join(dir, 'flows', 'ok.mmd'), '%% title: Voir\nflowchart LR\n  a["1.0 · Accueil"] --> b["1.1 · Fiche"]\n  b -.-> e["1.1 · Introuvable"]\n  class a,b screen\n  class e state\n')
    writeFileSync(join(dir, 'flows', 'bad.mmd'), 'flowchart LR\n  a["1.0 · Début"] --> c["1.2 · Panier"]\n  c --> d[oops\n  class a,c screen\n  classDef screen fill:#f00\n')
    writeFileSync(join(dir, 'wireframes', '1-1-fiche.html'), '<meta name="viewport" content="width=390">')
    writeFileSync(join(dir, 'wireframes', '2-0-profil.html'), '<meta name="viewport" content="width=390">')
    writeFileSync(join(dir, 'canvas.json'), JSON.stringify({ sections: [{ title: 'Plan', frames: ['sitemap/sitemap.mmd', 'flows/ok.mmd'] }] }))
    const problems = await (await load()).check(project)
    expect(problems[0]).toMatch(/^flows\/bad\.mmd: Mermaid can't read it \(line 3\)/)
    expect(problems.slice(1)).toEqual([
      'flows/bad.mmd: no `%% title: …` on its first line: the flow view has no name for it',
      "flows/bad.mmd: `classDef`: the look is Jarvis's, a file says only each node's kind",
      'flows/bad.mmd: 1.0 is « Accueil » in the sitemap, « Début » here',
      'flows/bad.mmd: 1.2 « Panier » is no screen of the sitemap',
      'wireframes/2-0-profil.html: 2.0 is no screen of the sitemap',
    ])
  })
})
