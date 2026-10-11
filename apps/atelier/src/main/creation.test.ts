import { describe, expect, it, vi } from 'vitest'
import { creationRole, importRole, CREATION_ALLOWED_TOOLS, CREATION_DENIED_TOOLS } from './creation.js'

// The method is read from the plugin, which only Electron can locate.
vi.mock('./plugin.js', () => ({ method: (name: string) => ['', '═══ TA MÉTHODE ═══', '', `methods/${name}.md`] }))

describe('the creation role', () => {
  it('carries the method, the tools, and the rule common to every project', () => {
    const r = creationRole()
    expect(r).toContain('methods/creation.md')
    expect(r).toContain('creation_part_set')
    expect(r).toContain('creation_read')
    expect(r).toContain('creation_figma_set')
    expect(r).toMatch(/supabase .*SUPABASE_ACCESS_TOKEN/)
    expect(r).toMatch(/ceux qui l'utilisent déjà/)
    expect(r).toMatch(/À concevoir/)
  })

  it('imports a project as it is: it reads the repo first, describes it, proposes the sheet', () => {
    const r = importRole()
    expect(r).toContain('methods/creation.md')
    expect(r).toMatch(/lis-le d’abord/)
    expect(r).toContain('creation_sheet_propose')
    expect(r).toMatch(/kept/)
    expect(r).not.toContain('creation_part_remove')
    expect(r).toMatch(/supabase .*SUPABASE_ACCESS_TOKEN/)
    expect(r).toMatch(/ceux qui l'utilisent déjà/)
    expect(creationRole()).toContain('creation_sheet_propose')
  })

  it('creates nothing: it reads and searches, it neither writes nor runs', () => {
    expect(CREATION_ALLOWED_TOOLS.split(',')).toEqual(expect.arrayContaining(['Read', 'Grep', 'Glob', 'WebFetch', 'WebSearch']))
    for (const tool of ['Write', 'Edit', 'Bash']) {
      expect(CREATION_ALLOWED_TOOLS.split(',')).not.toContain(tool)
      expect(CREATION_DENIED_TOOLS.split(',')).toContain(tool)
    }
  })
})
