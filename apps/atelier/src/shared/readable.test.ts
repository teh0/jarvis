import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readEvents, linkSubagent, newThreadState, type ThreadEvent } from './thread.js'
import { stageLabel, role, structureChapters, type SubagentCard, type Chapter } from './readable.js'

const readFixture = (n: string): string[] =>
  readFileSync(join(import.meta.dirname, '__fixtures__', n), 'utf8').split('\n').filter(Boolean)
const meta = JSON.parse(readFileSync(join(import.meta.dirname, '__fixtures__', 'agent-implementer.meta.json'), 'utf8')) as {
  toolUseId: string
}

const STAGE_LABELS = { brainstorming: 'Entretien', 'writing-plans': 'Plan', 'subagent-driven-development': 'Code' }
const PLAN = { pattern: 'docs/superpowers/plans/*.md', label: 'Plan', countPattern: '^#{2,4}\\s+Task\\s+(\\d+)\\s*:' }
const SPEC = { pattern: 'docs/superpowers/specs/*.md', label: 'Spec' }

/** The real ticket's thread (fixture), as the main process serves it. */
function thread(documents = [PLAN, SPEC]): ThreadEvent[] {
  const e = newThreadState('/Users/moi/.ignobles/worktrees/appli/tmv2mwp98')
  e.documents = documents
  const markers = [{ pattern: '^Ruling:', label: 'décision' }]
  const out = readEvents(readFixture('session.jsonl'), markers, e)
  linkSubagent(e, 'a8586ee19847a7bbb', meta.toolUseId)
  return [...out, ...readEvents(readFixture('agent-implementer.jsonl'), markers, e)]
}
const cards = (c: Chapter): SubagentCard[] => c.highlights.flatMap((f) => (f.kind === 'card' ? [f.card] : []))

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
      role: 'implementation',
      model: 'sonnet',
      description: 'Implement Task 1: provider fix',
      duration: 53457,
      tokens: 42351,
    })
    expect(impl.endedAt).not.toBeNull()
    expect(review).toMatchObject({ role: 'review', model: 'opus' })
  })

  it('a card’s summary: files written, tests, commits', () => {
    const [impl] = cards(chapters[2])
    expect(impl.files).toEqual(['app/test/session_creation_provider_test.dart'])
    expect(impl.tests).toBe('ok')
    expect(impl.commits).toEqual(['a6e2b4dc'])
    // Its detail, collapsed: what it did, under its name only.
    expect(impl.actions.length).toBeGreaterThan(0)
    expect(impl.actions.every((a) => a.agent === 'implement·1')).toBe(true)
  })

  it('surface without expanding: the question and its answer, documents, decisions', () => {
    expect(chapters[0].highlights.map((f) => f.kind)).toEqual(['document', 'question'])
    expect(chapters[0].highlights[0]).toMatchObject({ label: 'Spec' })
    expect(chapters[0].highlights[1]).toMatchObject({ text: 'Spec', answer: 'Oui, go' })
    expect(chapters[1].highlights).toMatchObject([{ kind: 'document', label: 'Plan' }])
    expect(chapters[2].decisions).toHaveLength(3)
  })

  it('the rest of the main session is collapsed in its chapter', () => {
    const kinds = new Set(chapters.flatMap((c) => c.actions.map((a) => a.kind)))
    expect([...kinds].every((g) => ['bash', 'wrote', 'text'].includes(g))).toBe(true)
    expect(chapters.flatMap((c) => c.actions).every((a) => a.agent === 'main')).toBe(true)
    expect(chapters[0].lastText).toMatch(/^Je tiens la cause/)
  })

  it('without documents in the workflow sheet, nothing else is missing', () => {
    const c = structureChapters(thread([]))
    expect(c.flatMap((x) => x.highlights).some((f) => f.kind === 'document')).toBe(false)
    expect(c.flatMap(cards)).toHaveLength(2)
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
    expect(c[0].actions).toHaveLength(1)
  })

  it('a working subagent keeps its chapter in progress, even a past one', () => {
    const c = structureChapters([
      ev('01', 'main', 'skill', 'x:un'),
      ev('02', 'impl·1', 'launched', 'lancé', { description: 'Implement A' }),
      ev('03', 'main', 'skill', 'x:deux'),
      ev('04', 'impl·1', 'bash', 'npm test'),
    ])
    expect(cards(c[0]).map((x) => x.name)).toEqual(['impl·1'])
    expect(cards(c[0])[0].actions.map((a) => a.text)).toEqual(['npm test'])
    expect(c.map((x) => x.inProgress)).toEqual([true, false])
    expect(structureChapters([ev('01', 'main', 'skill', 'x:un')], { busy: true })[0].inProgress).toBe(true)
  })

  it('a ticket carried by jarvis:ticket: a step skill and a named subagent open their phase', () => {
    const stageLabels = { plan: 'Plan', implement: 'Code' }
    const subagentStages = { Relecture: 'Relecture', Fondation: 'Fondation', Scénario: 'Démo' }
    const c = structureChapters(
      [
        ev('01', 'main', 'skill', 'jarvis:ticket'),
        ev('02', 'main', 'skill', 'jarvis:plan'),
        ev('03', 'main', 'skill', 'jarvis:implement'),
        ev('04', 'implement·1', 'launched', 'lancé', { description: 'Implement task 1' }),
        ev('05', 'review·1', 'launched', 'lancé', { description: 'Relecture' }),
        ev('06', 'foundation·1', 'launched', 'lancé', { description: 'Fondation' }),
        ev('07', 'scenario·1', 'launched', 'lancé', { description: 'Scénario' }),
      ],
      { stageLabels, subagentStages },
    )
    expect(c.map((x) => x.label)).toEqual(['ticket', 'Plan', 'Code', 'Relecture', 'Fondation', 'Démo'])
    expect(cards(c[2]).map((x) => x.name)).toEqual(['implement·1'])
    expect(cards(c[5]).map((x) => x.name)).toEqual(['scenario·1'])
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
    expect(c.map((x) => x.label)).toEqual(['Plan'])
    expect(c[0].actions.map((a) => a.text)).toEqual(['git log', 'flutter test'])
  })

  it('a failing test leaves the summary neutral', () => {
    const c = structureChapters([
      ev('01', 'a·1', 'launched', 'lancé'),
      ev('02', 'a·1', 'test', 'npm test', { ok: true }),
      ev('03', 'a·1', 'test', 'npm test', { ok: false }),
    ])
    expect(cards(c[0])[0].tests).toBe('neutre')
  })

  it('the role is read from the type or the description', () => {
    expect(role('code-reviewer', '')).toBe('review')
    expect(role('general-purpose', 'Implement Task 2')).toBe('implementation')
    expect(role('Explore', 'Find the router')).toBe('other')
    expect(stageLabel('superpowers:writing-plans', STAGE_LABELS)).toBe('Plan')
  })
})

describe('structureChapters, on a demo session', () => {
  const toolCall = (id: string, name: string, input: Record<string, unknown>, at: string): string =>
    JSON.stringify({ type: 'assistant', timestamp: at, message: { content: [{ type: 'tool_use', id, name, input }] } })
  const lines = [
    toolCall('a1', 'mcp__atelier__demo_plan', { etapes: [{}, {}, {}] }, '2026-10-10T10:00:00Z'),
    toolCall('a2', 'mcp__atelier__demo_etape', { n: 1, statut: 'ok', note: 'la liste est juste' }, '2026-10-10T10:01:00Z'),
    toolCall('a3', 'mcp__atelier__demo_etape', { n: 2, statut: 'echec', note: 'une ligne à 0\nencore' }, '2026-10-10T10:02:00Z'),
  ]

  it('the verification plan and each step surface, without expanding', () => {
    const [c] = structureChapters(readEvents(lines), {})
    expect(c.highlights).toEqual([
      { kind: 'verification', at: '2026-10-10T10:00:00Z', n: 0, status: '', text: 'Plan de vérification', stepCount: 3 },
      { kind: 'verification', at: '2026-10-10T10:01:00Z', n: 1, status: 'ok', text: 'la liste est juste', stepCount: 0 },
      { kind: 'verification', at: '2026-10-10T10:02:00Z', n: 2, status: 'echec', text: 'une ligne à 0', stepCount: 0 },
    ])
  })
})

describe('structureChapters, in a ticket session (decision 021)', () => {
  const line = (o: object): string => JSON.stringify(o)
  const at = (s: number): string => new Date(Date.UTC(2026, 9, 12, 20, 0, s)).toISOString()
  const lines = [
    line({ type: 'user', timestamp: at(0), message: { role: 'user', content: 'Étape : Plan, par toi. Lis le ticket…' } }),
    line({ type: 'assistant', timestamp: at(1), message: { content: [{ type: 'tool_use', id: 'k1', name: 'Skill', input: { skill: 'jarvis:plan' } }] } }),
    line({ type: 'user', timestamp: at(30), message: { role: 'user', content: [{ type: 'text', text: 'Étape : Relecture, par un sous-agent neuf.\nLance l’outil Agent…' }] } }),
  ]
  const chapters = structureChapters(readEvents(lines))

  it('opens a stage on each step Jarvis hands it, named by the step, the skill beside it', () => {
    expect(chapters.map((c) => [c.label, c.skill])).toEqual([
      ['Plan', 'jarvis:plan'],
      ['Relecture', null],
    ])
  })
})
