import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkFlow, parseFlow } from '../shared/flow'
import { TICKET_STEPS } from '../shared/entities'

/**
 * Every `flow.yaml` of Jarvis's skills names only what exists (docs/manifeste-des-workflows.md): a
 * renamed agent or a typo fails here, instead of drawing a wrong organigram.
 */
const ROOT = join(__dirname, '..', '..', '..', '..')

describe("Jarvis's workflows", () => {
  const skills = readdirSync(join(ROOT, 'skills')).filter((n) => existsSync(join(ROOT, 'skills', n, 'SKILL.md')))
  const agents = readdirSync(join(ROOT, 'agents')).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3))
  // A workflow can be drawn before its skill is written: its folder holds only its flow.yaml.
  const flows = readdirSync(join(ROOT, 'skills')).filter((n) => existsSync(join(ROOT, 'skills', n, 'flow.yaml')))

  it('mission and the ways a project comes in have theirs', () => {
    expect(flows).toEqual(expect.arrayContaining(['mission', 'add-project', 'create-project', 'import-project']))
  })

  // One vocabulary: a ticket's step on the map (mission_ticket, the mission page) is a step of the flow's ticket, and
  // every step of it but « learn » (the foundation's, not the ticket's) is one a ticket can be at.
  it("names a mission ticket's steps as the map and the screen do", () => {
    const mission = parseFlow(readFileSync(join(ROOT, 'skills', 'mission', 'flow.yaml'), 'utf8'))
    const ticket = mission.steps.find((s) => s.id === 'ticket')
    expect(ticket?.steps.map((s) => s.id).filter((id) => id !== 'learn')).toEqual([...TICKET_STEPS])
    const server = readFileSync(join(ROOT, 'apps', 'atelier', 'src', 'mcp', 'server.mjs'), 'utf8')
    expect([...server.matchAll(/step: \{ type: 'string', enum: \[([^\]]*)\]/g)].map((m) => m[1].replace(/'/g, '').split(', '))).toContainEqual([...TICKET_STEPS])
  })

  it.each(flows)('%s names only steps, agents and skills that exist', (name) => {
    expect(checkFlow(readFileSync(join(ROOT, 'skills', name, 'flow.yaml'), 'utf8'), agents, skills, flows)).toEqual([])
  })
})
