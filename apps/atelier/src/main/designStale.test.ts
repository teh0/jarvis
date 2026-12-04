import { execFile, execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { beforeEach, describe, expect, it } from 'vitest'
import { parseRegistry } from '../shared/designDeliverables.js'
import { staleDeliverables, type Git } from './designStale.js'

/** Which done deliverables a project has moved past, read in a real git repository made for each case. */
const registry = parseRegistry(readFileSync(join(__dirname, '../../../../skills/design/deliverables.yaml'), 'utf8')).flatMap((p) => p.deliverables)
const run = promisify(execFile)
const git: Git = async (cwd, args) => (await run('git', args, { cwd })).stdout

let project: string
const g = (...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: project, encoding: 'utf8' })
/** Writes these files from the project's root and commits them. */
const commit = (files: Record<string, string>): void => {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(project, path)), { recursive: true })
    writeFileSync(join(project, path), text)
  }
  g('add', '-A')
  g('commit', '-qm', Object.keys(files).join(' '))
}
const tokens = (palette: Record<string, string>, extra: Record<string, unknown> = {}): string => JSON.stringify({ palette, font: { body: 'Inter' }, ...extra })
const ALL = new Set(registry.map((d) => d.id))
const stale = (done = ALL): ReturnType<typeof staleDeliverables> => staleDeliverables(git, project, registry, done)

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), 'design-stale-'))
  g('init', '-q', '-b', 'main')
})

describe('a stale deliverable', () => {
  it('none while nothing came after: the plan, the wireframes and the brand as they were made', async () => {
    commit({ '.jarvis/design/tokens.json': tokens({ coral: '#f60' }), '.jarvis/design/brand/couleur.html': '<p>coral</p>' })
    commit({ '.jarvis/design/sitemap/sitemap.mmd': 'flowchart', '.jarvis/design/wireframes/1-0-accueil.html': '<p>' })
    expect(await stale()).toEqual({})
  })

  it('the plan and the wireframes once the app’s screens are committed after them, whatever the stack', async () => {
    commit({ '.jarvis/design/sitemap/sitemap.mmd': 'flowchart', '.jarvis/design/wireframes/1-0-accueil.html': '<p>' })
    // A readme, a config, a design note: not the screens.
    commit({ 'README.md': '# app', 'package.json': '{}', '.jarvis/design/design.md': 'x' })
    expect(await stale()).toEqual({})
    commit({ 'lib/screens/home.dart': 'class Home {}' })
    expect(await stale()).toEqual({ sitemap: { kind: 'code' }, wireframes: { kind: 'code' } })
  })

  it('not the wireframes redrawn after the code: only what came before it', async () => {
    commit({ '.jarvis/design/sitemap/sitemap.mmd': 'flowchart', '.jarvis/design/wireframes/1-0-accueil.html': '<p>' })
    commit({ 'Sources/App/HomeView.swift': 'struct HomeView {}' })
    commit({ '.jarvis/design/wireframes/1-0-accueil.html': '<p>again' })
    expect(await stale()).toEqual({ sitemap: { kind: 'code' } })
  })

  it('the brand once the tokens’ palette or fonts change after it; their roles changing leave it true', async () => {
    commit({ '.jarvis/design/tokens.json': tokens({ coral: '#f60' }), '.jarvis/design/brand/couleur.html': '<p>coral</p>' })
    commit({ '.jarvis/design/tokens.json': tokens({ coral: '#f60' }, { color: { primary: '{palette.coral}' } }) })
    expect(await stale()).toEqual({})
    commit({ '.jarvis/design/tokens.json': tokens({ coral: '#e50' }, { color: { primary: '{palette.coral}' } }) })
    expect(await stale()).toEqual({ brand: { kind: 'changed', file: 'tokens.json' } })
  })

  it('only among the done ones, and none outside a repo or before any commit', async () => {
    commit({ '.jarvis/design/sitemap/sitemap.mmd': 'flowchart' })
    commit({ 'src/app/page.tsx': 'export default 1' })
    expect(await stale(new Set(['wireframes']))).toEqual({})
    expect(await stale()).toEqual({ sitemap: { kind: 'code' } })
    project = mkdtempSync(join(tmpdir(), 'design-stale-none-'))
    expect(await stale()).toEqual({})
    g('init', '-q')
    expect(await stale()).toEqual({})
  })
})
