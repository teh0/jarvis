import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildCanvas, type AssetFile } from './canvas.js'
import { designIndex, dirtyPaths, markStale, NOTES, OTHERS, ownerOf, parseRegistry, scopeOf } from './designDeliverables.js'

const registry = parseRegistry(readFileSync(join(__dirname, '../../../../skills/design/deliverables.yaml'), 'utf8'))
const at = (path: string, mtime = 1): AssetFile => ({ path, mtime })
// As an older skill left a project's folder: notes at the root, a moodboard in two folders, a logo, tokens, odd ones.
const files: AssetFile[] = [
  'design.md', 'brand.md', 'design.op', 'canvas.json', 'tokens.css',
  'moodboard/world/b.jpg', 'moodboard/world/a.jpg', 'moodboard/screens/c.png',
  'logo/a.svg', 'logo/board.html', 'logo/build.py',
  'directions/beton.tokens.json', 'tokens/palette.tokens.json', 'tokens.json',
  'gems/preview.html', 'apps/notion/onboarding/1.png', 'apps/notion/paywall/1.png', 'benchmark/compare.html',
].map((p) => at(p))

describe('the design deliverables', () => {
  it('reads the registry: five phases in order, each deliverable its skill and its place', () => {
    expect(registry.map((p) => p.id)).toEqual(['research', 'architecture', 'direction', 'identity', 'system'])
    const all = registry.flatMap((p) => p.deliverables)
    expect(all).toHaveLength(12)
    for (const d of all) {
      expect(d.skill).toBe(`design-${d.id}`)
      expect(d.name && d.what && d.art && d.paths.length).toBeTruthy()
    }
    expect(all.find((d) => d.id === 'tokens')?.paths).toEqual(['tokens.json', 'tokens/'])
  })

  it('keeps the system in the app’s code, there once its gallery lists it; its captures in the folder; no screens', () => {
    const all = registry.flatMap((p) => p.deliverables)
    expect(all.find((d) => d.id === 'system')).toMatchObject({ paths: ['system/'], support: 'code', skill: 'design-system' })
    // The screens are the app's own, built where they live: no deliverable draws them apart.
    expect(all.find((d) => d.id === 'screens' || d.skill === 'design-screens')).toBeUndefined()
    // The gallery's captures (out of git) are the deliverable's files, its picture a capture when one was taken; the
    // entries the app's last build listed say it is there, a file or not.
    const shot = [at('system/captures/task-row-en-retard.png')]
    const by = (files: AssetFile[], listed: Record<string, number>): { state: string } =>
      designIndex(registry, files, new Set(), {}, 0, listed).phases.flatMap((p) => p.deliverables).find((d) => d.id === 'system')!
    expect(by(shot, { system: 3 })).toMatchObject({ state: 'done', thumb: { file: 'system/captures/task-row-en-retard.png', kind: 'image' } })
    expect([by([], { system: 2 }).state, by([], { system: 0 }).state, by([], {}).state]).toEqual(['done', 'todo', 'todo'])
  })

  it('leaves out an entry without an id or a place, a path leaving the folder, a registry that does not read', () => {
    const phases = parseRegistry(`phases:
  - id: a
    name: A
    deliverables:
      - { id: ok, name: Ok, paths: [ok/] }
      - { name: No id, paths: [x/] }
      - { id: up, paths: [../x/] }
      - { id: notes, paths: [n/] }
  - name: no id
`)
    expect(phases.map((p) => p.deliverables.map((d) => d.id))).toEqual([['ok']])
    expect(parseRegistry(': nope :')).toEqual([])
    expect(parseRegistry('phases: 3')).toEqual([])
  })

  it('gives each file its deliverable, the root notes to Notes, the canvas files to none, the rest to Autres', () => {
    const owners = Object.fromEntries(files.map((f) => [f.path, ownerOf(registry, f.path)]))
    expect(owners).toMatchObject({
      'design.md': NOTES,
      'design.op': OTHERS,
      'canvas.json': null,
      'tokens.css': null,
      'moodboard/world/a.jpg': 'moodboard',
      'logo/build.py': 'logo',
      'directions/beton.tokens.json': 'directions',
      'tokens/palette.tokens.json': 'tokens',
      'tokens.json': 'tokens',
      'gems/preview.html': OTHERS,
      'apps/notion/paywall/1.png': 'benchmark',
      'benchmark/compare.html': 'benchmark',
    })
  })

  it('says each deliverable done, in progress, to do or skipped, with its files and its picture', () => {
    const index = designIndex(registry, files, new Set(['logo/a.svg']), { persona: { why: 'one user, the team' }, moodboard: {} })
    const by = Object.fromEntries(index.phases.flatMap((p) => p.deliverables).map((d) => [d.id, d]))
    expect(index.phases).toHaveLength(5)
    expect(by.journey).toMatchObject({ state: 'todo', files: [], thumb: null, art: 'journey' })
    expect(by.persona).toMatchObject({ state: 'skipped', why: 'one user, the team' })
    // Declared skipped, but there: its files say what it is.
    expect(by.moodboard.state).toBe('done')
    expect(by.logo.state).toBe('wip')
    expect(by.moodboard.files).toEqual(['moodboard/screens/c.png', 'moodboard/world/a.jpg', 'moodboard/world/b.jpg'])
    expect(by.moodboard.thumb).toMatchObject({ file: 'moodboard/screens/c.png', kind: 'image' })
    expect(by.tokens.thumb).toMatchObject({ file: 'tokens.json', kind: 'tokens' })
    expect(index.notes?.files).toEqual(['brand.md', 'design.md'])
    expect(index.others?.files).toEqual(['design.op', 'gems/preview.html'])
    expect(designIndex(registry, [], new Set(), {})).toMatchObject({ notes: null, others: null })
  })

  it('lays a deliverable out one section per sub-folder, named from its own folder, never one mosaic', () => {
    const canvas = buildCanvas(null, files, 0, 1.6, scopeOf(registry, 'moodboard'))
    expect(canvas.sections.map((s) => [s.title, s.frames.map((f) => f.file)])).toEqual([
      ['screens', ['moodboard/screens/c.png']],
      ['world', ['moodboard/world/a.jpg', 'moodboard/world/b.jpg']],
    ])
    expect(buildCanvas(null, files, 0, 1.6, scopeOf(registry, 'logo')).sections.map((s) => s.title)).toEqual([''])
    expect(buildCanvas(null, files, 0, 1.6, scopeOf(registry, OTHERS)).sections.map((s) => s.title)).toEqual(['gems'])
    // A deliverable of several folders: its own pages, then one section per app an analysis copied, per flow.
    expect(buildCanvas(null, files, 0, 1.6, scopeOf(registry, 'benchmark')).sections.map((s) => s.title)).toEqual(['', 'notion/onboarding', 'notion/paywall'])
  })

  it('says what each deliverable goes stale by: the plan and the wireframes by the code, the brand by the tokens’ palette and fonts', () => {
    const stale = Object.fromEntries(registry.flatMap((p) => p.deliverables).map((d) => [d.id, d.stale]))
    expect(stale.sitemap).toEqual([{ kind: 'code' }])
    expect(stale.wireframes).toEqual([{ kind: 'code' }])
    expect(stale.brand).toEqual([{ kind: 'changed', file: 'tokens.json', keys: ['palette', 'font'] }])
    // The research, the direction, the logo, the tokens themselves and the system drawn from the code: never stale.
    for (const id of ['benchmark', 'persona', 'journey', 'flows', 'moodboard', 'directions', 'logo', 'tokens', 'system']) expect(stale[id]).toEqual([])
    // A rule that doesn't read, or a file leaving the folder, is left out.
    const [phase] = parseRegistry(`phases:
  - id: a
    deliverables:
      - { id: x, paths: [x/], stale: [code, other, { changed: ../up.json }, { changed: t.json }, { keys: [a] }] }
`)
    expect(phase.deliverables[0].stale).toEqual([{ kind: 'code' }, { kind: 'changed', file: 't.json', keys: [] }])
  })

  it('marks stale a done deliverable only', () => {
    const index = designIndex(registry, [at('sitemap/sitemap.mmd'), at('wireframes/1-0.html')], new Set(['wireframes/1-0.html']), {})
    const marked = markStale(index, { sitemap: { kind: 'code' }, wireframes: { kind: 'code' }, logo: { kind: 'code' } })
    const card = (id: string) => marked.phases.flatMap((p) => p.deliverables).find((d) => d.id === id)!
    expect(card('sitemap').stale).toEqual({ kind: 'code' })
    // In progress or to do: nothing to be stale yet.
    expect(card('wireframes').stale).toBeUndefined()
    expect(card('logo').stale).toBeUndefined()
  })

  it('reads git: what is changed or new under the folder, a rename by its new path', () => {
    const status = [' M .jarvis/design/logo/a.svg', '?? .jarvis/design/moodboard/world/a.jpg', 'R  .jarvis/design/new.md', '.jarvis/design/old.md', ' M src/app.ts', ''].join('\0')
    expect([...dirtyPaths(status, '.jarvis/design/')]).toEqual(['logo/a.svg', 'moodboard/world/a.jpg', 'new.md'])
  })
})
