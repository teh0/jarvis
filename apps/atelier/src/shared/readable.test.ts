import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readEvents, linkSubagent, newThreadState, type ThreadEvent } from './thread.js'
import { stageLabel, structureChapters, type SubagentCard, type Chapter } from './readable.js'

const readFixture = (n: string): string[] =>
  readFileSync(join(import.meta.dirname, '__fixtures__', n), 'utf8').split('\n').filter(Boolean)
const meta = JSON.parse(readFileSync(join(import.meta.dirname, '__fixtures__', 'agent-implementer.meta.json'), 'utf8')) as {
  toolUseId: string
}

const STAGE_LABELS = { brainstorming: 'Entretien', 'writing-plans': 'Plan', 'subagent-driven-development': 'Code' }

/** The real ticket's thread (fixture), as the main process serves it. */
function thread(): ThreadEvent[] {
  const e = newThreadState('/Users/moi/.acme/worktrees/appli/tmv2mwp98')
  const out = readEvents(readFixture('session.jsonl'), e)
  linkSubagent(e, 'a8586ee19847a7bbb', meta.toolUseId)
  return [...out, ...readEvents(readFixture('agent-implementer.jsonl'), e)]
}
const cards = (c: Chapter): SubagentCard[] => c.cards

describe('structureChapters, on the real session', () => {
  const chapters = structureChapters(thread(), { stageLabels: STAGE_LABELS })

  it('one chapter per main session skill, labeled by the workflow sheet', () => {
    expect(chapters.map((c) => [c.label, c.skill])).toEqual([
      ['Entretien', 'superpowers:brainstorming'],
      ['Plan', 'superpowers:writing-plans'],
      ['Code', 'superpowers:subagent-driven-development'],
    ])
    // Each ends where the next starts; the last, at its last event.
    expect(chapters[0].endedAt).toBe(chapters[1].startedAt)
    expect(chapters[2].endedAt > chapters[2].startedAt).toBe(true)
    expect(chapters.every((c) => !c.inProgress)).toBe(true)
  })

  it('without a stage table, the skill name without its prefix', () => {
    expect(structureChapters(thread()).map((c) => c.label)).toEqual([
      'brainstorming',
      'writing-plans',
      'subagent-driven-development',
    ])
  })

  it('subagents as cards, in the chapter where they were launched', () => {
    expect(chapters.map((c) => cards(c).map((x) => x.name))).toEqual([[], [], ['implement·1', 'review·1']])
    const [impl, review] = cards(chapters[2])
    expect(impl).toMatchObject({
      model: 'sonnet',
      description: 'Implement Task 1: provider fix',
      duration: 53457,
      tokens: 42351,
    })
    expect(impl.endedAt).not.toBeNull()
    expect(review).toMatchObject({ model: 'opus' })
  })
})

describe('structureChapters, edge cases', () => {
  const ev = (at: string, agent: string, kind: ThreadEvent['kind'], text: string, extra: Partial<ThreadEvent> = {}): ThreadEvent => ({
    at: `2026-10-10T10:00:${at}Z`,
    agent,
    kind,
    text,
    ...extra,
  })

  it('what comes before the first skill goes into "Préparation"', () => {
    const c = structureChapters([ev('01', 'main', 'bash', 'ls'), ev('02', 'main', 'skill', 'x:un')])
    expect(c.map((x) => x.label)).toEqual(['Préparation', 'un'])
    expect(c[0].endedAt).toBe(c[1].startedAt)
  })

  it('a working subagent keeps its chapter in progress, even a past one', () => {
    const c = structureChapters([
      ev('01', 'main', 'skill', 'x:un'),
      ev('02', 'impl·1', 'launched', 'lancé', { description: 'Implement A' }),
      ev('03', 'main', 'skill', 'x:deux'),
      ev('04', 'impl·1', 'bash', 'npm test'),
    ])
    expect(cards(c[0]).map((x) => x.name)).toEqual(['impl·1'])
    expect(c.map((x) => x.inProgress)).toEqual([true, false])
    expect(structureChapters([ev('01', 'main', 'skill', 'x:un')], { busy: true })[0].inProgress).toBe(true)
  })

  it('a ticket: a phase is a skill — loaded by the session, or by the fresh eyes it sends', () => {
    const stageLabels = { plan: 'Plan', implement: 'Code', review: 'Relecture', 'foundation-update': 'Relecture', demo: 'Démo' }
    const c = structureChapters(
      [
        ev('01', 'main', 'skill', 'jarvis:ticket'),
        ev('02', 'main', 'skill', 'jarvis:plan'),
        ev('03', 'main', 'skill', 'jarvis:implement'),
        // an implementer without a skill: it works for the phase it was sent in
        ev('04', 'implement·1', 'launched', 'lancé', { description: 'Implement task 1' }),
        ev('05', 'review·1', 'launched', 'lancé', { description: 'Relecture' }),
        ev('05', 'review·1', 'skill', 'jarvis:review'),
        // the same phase: no new one
        ev('06', 'foundation·1', 'launched', 'lancé', { description: 'Fondation' }),
        ev('06', 'foundation·1', 'skill', 'jarvis:foundation-update'),
        ev('07', 'scenario·1', 'launched', 'lancé', { description: 'Scénario' }),
        ev('07', 'scenario·1', 'skill', 'jarvis:demo'),
        // a tool skill, during the demo: it helps the phase at work
        ev('08', 'fix·1', 'launched', 'lancé', { description: 'Correction' }),
        ev('08', 'fix·1', 'skill', 'jarvis:implement'),
        // fresh eyes again after the person's test: back to the review
        ev('09', 'review·2', 'launched', 'lancé', { description: 'Relecture' }),
        ev('09', 'review·2', 'skill', 'jarvis:review'),
      ],
      { stageLabels, phases: true },
    )
    expect(c.map((x) => x.label)).toEqual(['ticket', 'Plan', 'Code', 'Relecture', 'Démo', 'Relecture'])
    expect(cards(c[2]).map((x) => x.name)).toEqual(['implement·1'])
    expect(cards(c[3]).map((x) => x.name)).toEqual(['review·1', 'foundation·1'])
    expect(cards(c[4]).map((x) => x.name)).toEqual(['scenario·1', 'fix·1'])
  })

  it('the orchestrator skill opens no phase: what it does before the plan belongs to the plan', () => {
    const c = structureChapters(
      [
        ev('01', 'main', 'skill', 'jarvis:ticket'),
        ev('02', 'main', 'bash', 'git log'),
        ev('03', 'main', 'skill', 'jarvis:plan'),
        ev('04', 'main', 'bash', 'flutter test'),
      ],
      { stageLabels: { plan: 'Plan' }, orchestrators: ['jarvis:ticket'] },
    )
    expect(c.map((x) => [x.label, x.startedAt, x.endedAt])).toEqual([['Plan', '2026-10-10T10:00:02Z', '2026-10-10T10:00:04Z']])
  })

  it('a stage label from the workflow sheet', () => {
    expect(stageLabel('superpowers:writing-plans', STAGE_LABELS)).toBe('Plan')
  })
})
