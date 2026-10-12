import { describe, expect, it, vi } from 'vitest'
import { creationRole, importRole, workflowsNote, CREATION_ALLOWED_TOOLS, CREATION_DENIED_TOOLS } from './creation.js'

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

  it('asks for the Figma designs right after the description, and reads them before proposing the parts', () => {
    for (const r of [creationRole(), importRole()]) {
      expect(r).toContain('LES MAQUETTES D’ABORD')
      expect(r).toMatch(/Juste après la description/)
      expect(r).toContain('get_figma_data')
      expect(r).toMatch(/AVANT de proposer les parties/)
    }
  })

  it('creates nothing: it reads and searches, it neither writes nor runs', () => {
    expect(CREATION_ALLOWED_TOOLS.split(',')).toEqual(expect.arrayContaining(['Read', 'Grep', 'Glob', 'WebFetch', 'WebSearch']))
    for (const tool of ['Write', 'Edit', 'Bash']) {
      expect(CREATION_ALLOWED_TOOLS.split(',')).not.toContain(tool)
      expect(CREATION_DENIED_TOOLS.split(',')).toContain(tool)
    }
  })
})

describe('the workflows told to a creation session', () => {
  it('names them, superpowers first and as the default', () => {
    const note = workflowsNote(['matt', 'superpowers'])
    expect(note).toContain('superpowers, matt')
    expect(note).toContain(': superpowers, sauf')
    expect(workflowsNote([])).toBe('')
  })
})
