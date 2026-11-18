import { describe, expect, it } from 'vitest'
import { parseFlow } from './flow'
import { flowStages, shownPhases } from './flowTimeline'

const flow = parseFlow(`f:
  title: La mise en place
  steps:
    repo:
      title: Le dépôt
      steps:
        read: { title: La lecture, by: jarvis, next: understood }
        understood: { title: Ce que j'ai compris, by: human }
    tech:
      title: La technique
      steps:
        parts: { title: Les parties, by: jarvis }
        layers: { title: L'organisation du code, by: architect, each: part }
        ok: { title: Ta validation, by: human, next: { oui: code, à revoir: layers } }
        code:
          title: Le code
          steps:
            task: { title: Une tâche, by: implementer, each: task }
    tidy: { title: La remise en ordre, by: jarvis }
`)

describe('a workflow on the step timeline', () => {
  it('draws its phases as stages and the steps under each, lit from the step declared', () => {
    const stages = flowStages(flow, { at: 'tech/layers' })
    expect(stages.map((s) => `${s.id}:${s.state}`)).toEqual(['repo:done', 'tech:current', 'tidy:todo'])
    expect(stages[1].steps.map((l) => `${l.id}:${l.state}`)).toEqual(['tech/parts:done', 'tech/layers:current', 'tech/ok:todo', 'tech/code/task:todo'])
    expect(stages[2].steps).toEqual([])
  })
  it('marks a person’s steps, a choice included, and no one else’s', () => {
    const stages = flowStages(flow, { at: 'tech/layers' })
    expect(stages.flatMap((s) => s.steps).filter((l) => l.human).map((l) => l.id)).toEqual(['repo/understood', 'tech/ok'])
  })
  it('says the block a deeper step belongs to', () => {
    expect(flowStages(flow).find((s) => s.id === 'tech')?.steps.at(-1)?.group).toBe('Le code')
  })
  it('puts the items of the step done one by one on it, in their states', () => {
    const tech = flowStages(flow, { at: 'tech/layers', each: { step: 'tech/layers', items: ['App iOS', 'Serveur IA'], at: 'Serveur IA' } })[1]
    expect(tech.steps[1].items).toEqual([{ label: 'App iOS', state: 'done' }, { label: 'Serveur IA', state: 'current' }])
    expect(tech.steps[0].items).toBeUndefined()
  })
  it('leaves out the steps passed, and a phase whose every step was passed', () => {
    const passed = ['repo/read', 'repo/understood', 'tech/parts']
    expect(shownPhases(flow, passed).map((p) => p.id)).toEqual(['tech', 'tidy'])
    expect(flowStages(flow, { at: 'tech/layers', passed })[0].steps.map((l) => l.id)).not.toContain('tech/parts')
  })
  it('is all done once declared over, all to come when described rather than run', () => {
    expect(flowStages(flow, { at: 'tidy', over: true }).every((s) => s.state === 'done' && s.steps.every((l) => l.state === 'done'))).toBe(true)
    expect(flowStages(flow, { at: 'tech/layers', map: true }).every((s) => s.state === 'todo')).toBe(true)
  })
  it('takes the fact a host gives each step', () => {
    const stages = flowStages(flow, { map: true, fact: (s) => (s.by && !['human', 'jarvis'].includes(s.by) ? s.by : undefined) })
    expect(stages[1].steps.map((l) => l.fact)).toEqual([undefined, 'architect', undefined, 'implementer'])
  })
})
