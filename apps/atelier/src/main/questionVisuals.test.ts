import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { pdfFileResponse, questionVisuals } from './questionVisuals.js'

// The design's deliverables, from the repo's skills (plugin.ts, pluginDir).
vi.mock('electron', () => ({ app: { getAppPath: () => process.cwd() } }))

const project = mkdtempSync(join(tmpdir(), 'question-visuals-'))
mkdirSync(join(project, '.git'), { recursive: true })
mkdirSync(join(project, 'docs'))
writeFileSync(join(project, '.git', 'config'), '[core]')
writeFileSync(join(project, 'docs', 'plan.md'), '# Le plan\n')
mkdirSync(join(project, '.jarvis', 'design', 'benchmark'), { recursive: true })
writeFileSync(join(project, '.jarvis', 'design', 'benchmark', 'board.html'), '<!doctype html><title>Planche</title>')
writeFileSync(join(project, 'shot.png'), Buffer.from('89504e470d0a1a0a0000000d49484452000000100000000808060000', 'hex'))
writeFileSync(join(project, 'app.bin'), Buffer.from([1, 0, 2, 0]))

const read = (paths: string[]) => questionVisuals(project, 'p', [project], paths).visuals

describe('what a question shows, read in its project', () => {
  it("reads a mission's picture in its worktree, by its absolute path or from the session's folder there", () => {
    const worktrees = mkdtempSync(join(tmpdir(), 'question-worktrees-'))
    const mission = join(worktrees, 'mission-2')
    mkdirSync(join(mission, '.jarvis', 'design', 'jeton'), { recursive: true })
    writeFileSync(join(mission, '.jarvis', 'design', 'jeton', 'planche.png'), Buffer.from('89504e470d0a1a0a0000000d49484452000000100000000808060000', 'hex'))
    writeFileSync(join(mission, 'notes.md'), '# notes')
    const absolute = join(mission, '.jarvis', 'design', 'jeton', 'planche.png')
    const v = questionVisuals(project, 'p', [project, worktrees], [absolute, `${mission}/notes.md`]).visuals
    expect(v[absolute].frame?.kind).toBe('image')
    expect(v[absolute].url).toMatch(new RegExp(`^atelier://picture/\\?path=${encodeURIComponent(absolute).replace(/[.]/g, '\\.')}&v=`))
    expect(v[`${mission}/notes.md`].problem).toBe('outside')
    const fromMission = questionVisuals(project, 'p', [project, mission], ['.jarvis/design/jeton/planche.png', 'shot.png']).visuals
    expect(fromMission['.jarvis/design/jeton/planche.png'].url).toMatch(/^atelier:\/\/picture\//)
    expect(fromMission['shot.png'].url).toMatch(/^atelier:\/\/project-file\/p\/shot\.png/)
  })
  it('reads a text file as a file to show, an image as its picture, and says why the rest cannot be', () => {
    const v = read(['docs/plan.md', `${project}/shot.png`, 'app.bin', 'docs', 'gone.md', '.git/config', '../x.md'])
    expect(v['docs/plan.md']).toEqual({ path: 'docs/plan.md', frame: null, url: '', file: true })
    expect(v[`${project}/shot.png`].frame?.kind).toBe('image')
    expect(v[`${project}/shot.png`].url).toMatch(/^atelier:\/\/project-file\/p\/shot\.png\?v=/)
    expect(v['app.bin'].problem).toBe('kind')
    expect(v['docs'].problem).toBe('missing')
    expect(v['gone.md'].problem).toBe('missing')
    expect(v['.git/config'].problem).toBe('outside')
    expect(v['../x.md'].problem).toBe('outside')
  })
  it('shows an image made elsewhere on the Mac from a copy, still there once the original is gone (Theo, 2026-12-19)', () => {
    const elsewhere = mkdtempSync(join(tmpdir(), 'question-elsewhere-'))
    const shot = join(elsewhere, 'step1.png')
    writeFileSync(shot, Buffer.from('89504e470d0a1a0a0000000d49484452000000100000000808060000', 'hex'))
    writeFileSync(join(elsewhere, 'notes.md'), '# notes')
    const kept = { dir: join(elsewhere, 'kept'), maxBytes: 1024 }
    const v = questionVisuals(project, 'p', [project], [shot, join(elsewhere, 'notes.md'), join(elsewhere, 'gone.png')], undefined, kept).visuals
    expect(v[shot].frame?.kind).toBe('image')
    const copy = decodeURIComponent(v[shot].url.match(/path=([^&]+)/)![1])
    expect(copy.startsWith(kept.dir)).toBe(true)
    rmSync(shot)
    expect(readFileSync(copy).subarray(0, 4).toString('hex')).toBe('89504e47')
    expect(v[join(elsewhere, 'notes.md')].problem).toBe('outside')
    expect(v[join(elsewhere, 'gone.png')].problem).toBe('outside')
  })
  it('draws a page of the design as the canvas does, and links to where the question lives even without pictures', () => {
    const board = read(['.jarvis/design/benchmark/board.html'])['.jarvis/design/benchmark/board.html']
    expect(board.frame?.kind).toBe('html')
    expect(board.url).toMatch(/^atelier:\/\/design\/p\/benchmark\/board\.html\?v=/)
    expect(questionVisuals(project, 'p', [project], [], { deliverable: 'benchmark' }).place).toMatchObject({ deliverable: 'benchmark', name: 'Benchmark' })
  })
})

describe('a PDF joined to a message', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pdf-'))
  writeFileSync(join(dir, 'devis.pdf'), '%PDF-1.4 a few pages')
  writeFileSync(join(dir, 'secret.txt'), 'not a pdf')
  mkdirSync(join(dir, '.git'))
  writeFileSync(join(dir, '.git', 'x.pdf'), '%PDF')
  const asked = (path: string, max = 1_000_000): Response => pdfFileResponse(new URL(`atelier://pdf/?path=${encodeURIComponent(path)}`), max)

  it('is served as a PDF, wherever it is', async () => {
    const r = asked(join(dir, 'devis.pdf'))
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type')).toBe('application/pdf')
    expect(await r.text()).toBe('%PDF-1.4 a few pages')
  })

  it('refuses anything else: another kind, a relative path, inside .git, too big; says one missing', () => {
    expect(asked(join(dir, 'secret.txt')).status).toBe(403)
    expect(asked('devis.pdf').status).toBe(403)
    expect(asked(join(dir, '.git', 'x.pdf')).status).toBe(403)
    expect(asked(join(dir, 'devis.pdf'), 5).status).toBe(403)
    expect(asked(join(dir, 'gone.pdf')).status).toBe(404)
  })
})
