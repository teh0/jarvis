import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkFlow } from '../shared/flow'

/**
 * Every `flow.yaml` of Jarvis's skills names only what exists (docs/manifeste-des-workflows.md): a
 * renamed agent or a typo fails here, instead of drawing a wrong organigram.
 */
const ROOT = join(__dirname, '..', '..', '..', '..')

describe("Jarvis's workflows", () => {
  const skills = readdirSync(join(ROOT, 'skills')).filter((n) => existsSync(join(ROOT, 'skills', n, 'SKILL.md')))
  const agents = readdirSync(join(ROOT, 'agents')).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3))
  const flows = skills.filter((n) => existsSync(join(ROOT, 'skills', n, 'flow.yaml')))

  it('brain and mission have theirs', () => {
    expect(flows).toEqual(expect.arrayContaining(['brain', 'mission']))
  })

  it.each(flows)('%s names only steps, agents and skills that exist', (name) => {
    expect(checkFlow(readFileSync(join(ROOT, 'skills', name, 'flow.yaml'), 'utf8'), agents, skills, flows)).toEqual([])
  })
})
