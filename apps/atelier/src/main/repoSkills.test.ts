import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { repoSkills } from './repoSkills.js'

const repo = (): string => mkdtempSync(join(tmpdir(), 'repo-skills-'))

const skill = (root: string, dir: string, text: string): void => {
  mkdirSync(join(root, dir), { recursive: true })
  writeFileSync(join(root, dir, 'SKILL.md'), text)
}

describe('repoSkills', () => {
  it('is empty for a repo without skills', () => {
    expect(repoSkills(repo())).toEqual([])
  })

  it('reads name and description from the front-matter, in both folders', () => {
    const r = repo()
    skill(r, '.agents/skills/dev-flutter', '---\nname: dev-flutter\ndescription: Les conventions Flutter du studio.\n---\n# Corps\n')
    skill(r, '.claude/skills/release', '---\nname: release\ndescription: "Publier: la marche à suivre"\n---\n')
    expect(repoSkills(r)).toEqual([
      { name: 'dev-flutter', description: 'Les conventions Flutter du studio.', path: '.agents/skills/dev-flutter' },
      { name: 'release', description: 'Publier: la marche à suivre', path: '.claude/skills/release' },
    ])
  })

  it('takes the folder name when the front-matter is missing or broken', () => {
    const r = repo()
    skill(r, '.claude/skills/bare', '# No front-matter\n')
    skill(r, '.claude/skills/broken', '---\nname: [unclosed\n---\n')
    expect(repoSkills(r)).toEqual([
      { name: 'bare', description: '', path: '.claude/skills/bare' },
      { name: 'broken', description: '', path: '.claude/skills/broken' },
    ])
  })

  it('skips a folder without SKILL.md, and a skill already read in .agents/skills', () => {
    const r = repo()
    mkdirSync(join(r, '.claude/skills/empty'), { recursive: true })
    skill(r, '.agents/skills/shared', '---\nname: shared\ndescription: a\n---\n')
    skill(r, '.claude/skills/shared', '---\nname: shared\ndescription: b\n---\n')
    expect(repoSkills(r)).toEqual([{ name: 'shared', description: 'a', path: '.agents/skills/shared' }])
  })
})
