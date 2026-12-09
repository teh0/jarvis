import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { questionVisuals } from './questionVisuals.js'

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
  it('draws a page of the design as the canvas does, and links to where the question lives even without pictures', () => {
    const board = read(['.jarvis/design/benchmark/board.html'])['.jarvis/design/benchmark/board.html']
    expect(board.frame?.kind).toBe('html')
    expect(board.url).toMatch(/^atelier:\/\/design\/p\/benchmark\/board\.html\?v=/)
    expect(questionVisuals(project, 'p', [project], [], { deliverable: 'benchmark' }).place).toMatchObject({ deliverable: 'benchmark', name: 'Benchmark' })
  })
})
