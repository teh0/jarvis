import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Decision } from '../shared/creation.js'
import { MANIFEST_START } from '../shared/import.js'
import { addImportedProject, repoWrites, writeRepo } from './importProject.js'
import { declaredProjects, figmaFiles, openCreation, scopeChoices, seedDecisions, setCreationProject, workflowChoice } from './db.js'
import { existsSync } from 'node:fs'

const d = (key: string, value: string, more: Partial<Decision> = {}): Decision => ({
  key,
  label: '',
  value,
  why: '',
  state: 'proposed',
  by: 'ai',
  position: 0,
  updated_at: '',
  data: '',
  proof: '',
  ...more,
})

const SUPABASE = d('mcp.supabase', 'supabase', {
  data: JSON.stringify({ vars: ['SUPABASE_ACCESS_TOKEN'], config: { type: 'http', url: 'https://mcp.supabase.com/mcp' }, source: '' }),
})

describe('what « Ajouter le projet » may write in the repo', () => {
  it('shows the exact AGENTS.md and .mcp.json, keeping what they hold, and writes them as shown', () => {
    const repo = mkdtempSync(join(tmpdir(), 'import-repo-'))
    writeFileSync(join(repo, 'AGENTS.md'), '# Nos règles\n')
    writeFileSync(join(repo, '.mcp.json'), JSON.stringify({ mcpServers: { sentry: { type: 'http', url: 'https://mcp.sentry.dev/mcp' } } }))
    const writes = repoWrites(repo, [d('manifest.product', 'Une app de coaching.'), SUPABASE])
    expect(writes.map((w) => [w.file, w.exists])).toEqual([
      ['AGENTS.md', true],
      ['.mcp.json', true],
    ])
    expect(writes[0].content.startsWith('# Nos règles\n\n' + MANIFEST_START)).toBe(true)
    expect(JSON.parse(writes[1].content).mcpServers).toHaveProperty('sentry')
    expect(JSON.parse(writes[1].content).mcpServers).toHaveProperty('supabase')

    writeRepo(repo, writes)
    expect(readFileSync(join(repo, 'AGENTS.md'), 'utf8')).toBe(writes[0].content)
    // Written: nothing left to write.
    expect(repoWrites(repo, [d('manifest.product', 'Une app de coaching.'), SUPABASE])).toEqual([])
  })

  it('writes nothing it has nothing for, and never overwrites a .mcp.json that doesn’t parse', () => {
    const repo = mkdtempSync(join(tmpdir(), 'import-repo-'))
    expect(repoWrites(repo, [])).toEqual([])
    writeFileSync(join(repo, '.mcp.json'), '{ broken')
    expect(repoWrites(repo, [SUPABASE])).toEqual([])
    expect(repoWrites(repo, [d('manifest.tech', 'Flutter.')]).map((w) => [w.file, w.exists])).toEqual([['AGENTS.md', false]])
  })
})

describe('« Ajouter le projet »', () => {
  const draft = (repo: string) => {
    process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-import-')), 'atelier.db')
    const c = openCreation('import')
    setCreationProject(c.id, repo)
    seedDecisions(c.id, [
      { key: 'project.name', label: '', value: 'pol', why: '', state: 'proposed', by: 'ai', data: '' },
      { key: 'project.workflow', label: '', value: 'superpowers', why: '', state: 'proposed', by: 'ai', data: '' },
      { key: 'part.apps-mobile', label: 'mobile', value: 'apps/mobile', why: '', state: 'proposed', by: 'ai', data: JSON.stringify({ scope: 'apps/mobile/', kept: true, kind: 'app', added: false }) },
      { key: 'part.scripts', label: 'scripts', value: 'scripts', why: '', state: 'kept', by: 'you', data: JSON.stringify({ scope: 'scripts/', kept: false, kind: 'tool', added: false }) },
      { key: 'figma.abc', label: 'App', value: 'https://www.figma.com/design/abc/App', why: '', state: 'proposed', by: 'ai', data: '' },
      { key: 'manifest.product', label: '', value: 'Une app.', why: '', state: 'proposed', by: 'ai', data: '' },
    ])
    return openCreation('import')
  }

  it('declares the project with its sub-projects, workflow and Figma files, and writes nothing in the repo unless asked', () => {
    const repo = mkdtempSync(join(tmpdir(), 'import-repo-'))
    const c = draft(repo)
    expect(addImportedProject(c.id, { slug: 'Les-Ignobles/pol', workflows: ['superpowers', 'matt'], writeInRepo: false })).toEqual({ ok: true, written: [] })
    expect(declaredProjects().find((x) => x.path === repo)).toMatchObject({ slug: 'Les-Ignobles/pol', name: 'pol' })
    expect(scopeChoices(repo)).toEqual([
      { path: 'apps/mobile/', kept: true, kind: 'app', added: false },
      { path: 'scripts/', kept: false, kind: 'tool', added: false },
    ])
    expect(workflowChoice(repo)).toEqual({ enabled: ['superpowers', 'matt'], byDefault: 'superpowers' })
    expect(figmaFiles(repo).map((f) => f.link)).toEqual(['https://www.figma.com/design/abc/App'])
    expect(existsSync(join(repo, 'AGENTS.md'))).toBe(false)
    // The draft is closed; the manifest stays in it.
    expect(openCreation('import').id).not.toBe(c.id)
    expect(addImportedProject(c.id, { slug: 'x', workflows: [], writeInRepo: false }).ok).toBe(false)
  })

  it('writes the manifest in the repo when you tick it', () => {
    const repo = mkdtempSync(join(tmpdir(), 'import-repo-'))
    const c = draft(repo)
    expect(addImportedProject(c.id, { slug: 'Les-Ignobles/pol', workflows: [], writeInRepo: true })).toEqual({ ok: true, written: ['AGENTS.md'] })
    expect(readFileSync(join(repo, 'AGENTS.md'), 'utf8')).toContain('Une app.')
  })
})
