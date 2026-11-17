import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { addFigmaAccount, dbPath, declareProject, figmaFileAccounts, legacyFigmaFiles, open } from './db.js'
import { addProjectFigmaFile, chooseFigmaAccount, migrateAllFigmaLinks, projectFigmaFiles, removeProjectFigmaFile } from './figmaLinks.js'

const UI = 'https://www.figma.com/design/Tp0FigmaUi8/Tidepool-UI'
const LOGO = 'https://www.figma.com/design/LoGo1/Logo'
const OLD = 'https://www.figma.com/design/OlD9/Ancien'

function project(yaml: string | null): string {
  const dir = mkdtempSync(join(tmpdir(), 'figma-links-'))
  if (yaml !== null) {
    mkdirSync(join(dir, '.jarvis'))
    writeFileSync(join(dir, '.jarvis', 'jarvis.yaml'), yaml)
  }
  declareProject(dir, dir.split('/').at(-1)!, 'Tidepool')
  return dir
}
const yamlOf = (dir: string): string => readFileSync(join(dir, '.jarvis', 'jarvis.yaml'), 'utf8')
/** A link Jarvis kept in its base before jarvis.yaml held them. */
const legacy = (dir: string, name: string, link: string, account: number | null): void => {
  open(dbPath()).prepare('insert into figma_file (project, name, link, added_at, account) values (?, ?, ?, ?, ?)').run(dir, name, link, '2026-10-11', account)
}

describe('a project’s Figma links, in its jarvis.yaml', () => {
  process.env['ATELIER_BASE'] = ':memory:'

  it('lists the yaml’s entries with the account the person chose for each', () => {
    const dir = project(`name: Tidepool\nfigma:\n  - name: UI\n    url: ${UI}\n    note: Fait foi\n`)
    const [acme] = addFigmaAccount('Acme')
    chooseFigmaAccount(UI, acme.id)
    expect(projectFigmaFiles(dir)).toEqual([{ name: 'UI', link: UI, note: 'Fait foi', account: acme.id }])
  })

  it('adds and removes in the yaml, the account kept in Jarvis', () => {
    const dir = project('name: Tidepool # le nom\n')
    const acme = addFigmaAccount('Studio').at(-1)!
    expect(addProjectFigmaFile(dir, '', LOGO, acme.id)).toEqual([{ name: 'Logo', link: LOGO, note: '', account: acme.id }])
    expect(yamlOf(dir)).toBe(`name: Tidepool # le nom\nfigma:\n  - name: Logo\n    url: ${LOGO}\n`)
    expect(figmaFileAccounts().get('LoGo1')).toBe(acme.id)
    expect(() => addProjectFigmaFile(dir, '', 'https://evil.com/design/x', null)).toThrow()
    expect(removeProjectFigmaFile(dir, LOGO)).toEqual([])
    expect(yamlOf(dir)).toBe('name: Tidepool # le nom\n')
  })

  it('refuses to link a file to a project without jarvis.yaml, rather than make one', () => {
    const dir = project(null)
    expect(() => addProjectFigmaFile(dir, '', LOGO, null)).toThrow(/jarvis\.yaml/)
  })

  it('copies the links of before into jarvis.yaml once, with their account, never losing one', () => {
    const acme = addFigmaAccount('Ancien').at(-1)!
    const dir = project(`name: Tidepool\nfigma:\n  - name: UI\n    url: ${UI}\n`)
    legacy(dir, 'UI', UI, null)
    legacy(dir, 'Écran', `${UI}?node-id=1-2`, null)
    legacy(dir, 'Ancien', OLD, acme.id)
    const lines: string[] = []
    migrateAllFigmaLinks((l) => lines.push(l))
    expect(yamlOf(dir)).toBe(`name: Tidepool\nfigma:\n  - name: UI\n    url: ${UI}\n  - name: Écran\n    url: ${UI}?node-id=1-2\n  - name: Ancien\n    url: ${OLD}\n`)
    expect(figmaFileAccounts().get('OlD9')).toBe(acme.id)
    expect(legacyFigmaFiles(dir)).toEqual([])
    expect(lines.join('\n')).toMatch(/copied into .jarvis\/jarvis.yaml: Écran, Ancien/)
    // Once: nothing left to copy.
    const before = yamlOf(dir)
    migrateAllFigmaLinks((l) => lines.push(l))
    expect(yamlOf(dir)).toBe(before)
  })

  it('keeps the links of a project without jarvis.yaml in the base, shown as waiting', () => {
    const dir = project(null)
    legacy(dir, 'Logo', LOGO, null)
    migrateAllFigmaLinks(() => undefined)
    expect(projectFigmaFiles(dir)).toMatchObject([{ name: 'Logo', link: LOGO, pending: true }])
    // Its foundation written later: the next read takes them in.
    mkdirSync(join(dir, '.jarvis'))
    writeFileSync(join(dir, '.jarvis', 'jarvis.yaml'), 'name: Tidepool\n')
    expect(projectFigmaFiles(dir)).toMatchObject([{ name: 'Logo', link: LOGO, note: '' }])
    expect(projectFigmaFiles(dir)[0].pending).toBeUndefined()
    expect(yamlOf(dir)).toContain(`url: ${LOGO}`)
    // Removed while waiting: gone from the base.
    const other = project(null)
    legacy(other, 'Logo', LOGO, null)
    expect(removeProjectFigmaFile(other, LOGO)).toEqual([])
  })

  it('leaves a jarvis.yaml that doesn’t read untouched, the links kept in the base', () => {
    const dir = project('figma: [\n')
    legacy(dir, 'Logo', LOGO, null)
    const lines: string[] = []
    migrateAllFigmaLinks((l) => lines.push(l))
    expect(yamlOf(dir)).toBe('figma: [\n')
    expect(legacyFigmaFiles(dir)).toHaveLength(1)
    expect(lines.join('\n')).toMatch(/stay in the base/)
  })
})
