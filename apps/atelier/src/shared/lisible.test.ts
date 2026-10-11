import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readEvents, linkSubagent, newThreadState, type ThreadEvent } from './fil.js'
import { stageLabel, role, structureChapters, type SubagentCard, type Chapter } from './lisible.js'

const readFixture = (n: string): string[] =>
  readFileSync(join(import.meta.dirname, '__fixtures__', n), 'utf8').split('\n').filter(Boolean)
const meta = JSON.parse(readFileSync(join(import.meta.dirname, '__fixtures__', 'agent-implementer.meta.json'), 'utf8')) as {
  toolUseId: string
}

const STAGE_LABELS = { brainstorming: 'Entretien', 'writing-plans': 'Plan', 'subagent-driven-development': 'Code' }
const PLAN = { pattern: 'docs/superpowers/plans/*.md', label: 'Plan', countPattern: '^#{2,4}\\s+Task\\s+(\\d+)\\s*:' }
const SPEC = { pattern: 'docs/superpowers/specs/*.md', label: 'Spec' }

/** Le fil du vrai ticket (fixture), comme le processus principal le sert. */
function thread(documents = [PLAN, SPEC]): ThreadEvent[] {
  const e = newThreadState('/Users/moi/.ignobles/worktrees/appli/tmv2mwp98')
  e.documents = documents
  const markers = [{ pattern: '^Ruling:', label: 'décision' }]
  const out = readEvents(readFixture('session.jsonl'), markers, e)
  linkSubagent(e, 'a8586ee19847a7bbb', meta.toolUseId)
  return [...out, ...readEvents(readFixture('agent-implementer.jsonl'), markers, e)]
}
const cards = (c: Chapter): SubagentCard[] => c.highlights.flatMap((f) => (f.kind === 'carte' ? [f.card] : []))

describe('structurer, sur la vraie session', () => {
  const chapters = structureChapters(thread(), { stageLabels: STAGE_LABELS })

  it('un chapitre par skill de la session principale, libellé par la fiche', () => {
    expect(chapters.map((c) => [c.label, c.skill])).toEqual([
      ['Entretien', 'superpowers:brainstorming'],
      ['Plan', 'superpowers:writing-plans'],
      ['Code', 'superpowers:subagent-driven-development'],
    ])
    // Chacun finit où le suivant commence ; le dernier, à son dernier événement.
    expect(chapters[0].endedAt).toBe(chapters[1].startedAt)
    expect(chapters[2].endedAt > chapters[2].startedAt).toBe(true)
    expect(chapters.every((c) => !c.inProgress)).toBe(true)
  })

  it('sans table d’étapes, le nom de la skill sans son préfixe', () => {
    expect(structureChapters(thread()).map((c) => c.label)).toEqual([
      'brainstorming',
      'writing-plans',
      'subagent-driven-development',
    ])
  })

  it('les sous-agents en cartes, dans le chapitre où ils ont été lancés', () => {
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
    expect(review).toMatchObject({ role: 'relecture', model: 'opus' })
  })

  it('le résumé d’une carte : fichiers écrits, tests, commits', () => {
    const [impl] = cards(chapters[2])
    expect(impl.files).toEqual(['app/test/session_creation_provider_test.dart'])
    expect(impl.tests).toBe('ok')
    expect(impl.commits).toEqual(['a6e2b4dc'])
    // Son détail, replié : ce qu'il a fait, à son nom seulement.
    expect(impl.actions.length).toBeGreaterThan(0)
    expect(impl.actions.every((a) => a.agent === 'implement·1')).toBe(true)
  })

  it('remontent sans déplier : la question et sa réponse, les documents, les décisions', () => {
    expect(chapters[0].highlights.map((f) => f.kind)).toEqual(['document', 'question'])
    expect(chapters[0].highlights[0]).toMatchObject({ label: 'Spec' })
    expect(chapters[0].highlights[1]).toMatchObject({ text: 'Spec', answer: 'Oui, go' })
    expect(chapters[1].highlights).toMatchObject([{ kind: 'document', label: 'Plan' }])
    expect(chapters[2].decisions).toHaveLength(3)
  })

  it('le reste de la session principale est replié dans son chapitre', () => {
    const kinds = new Set(chapters.flatMap((c) => c.actions.map((a) => a.kind)))
    expect([...kinds].every((g) => ['bash', 'ecrit', 'texte'].includes(g))).toBe(true)
    expect(chapters.flatMap((c) => c.actions).every((a) => a.agent === 'main')).toBe(true)
    expect(chapters[0].lastText).toMatch(/^Je tiens la cause/)
  })

  it('sans documents dans la fiche, rien ne manque d’autre', () => {
    const c = structureChapters(thread([]))
    expect(c.flatMap((x) => x.highlights).some((f) => f.kind === 'document')).toBe(false)
    expect(c.flatMap(cards)).toHaveLength(2)
  })
})

describe('structurer, cas limites', () => {
  const ev = (at: string, agent: string, kind: ThreadEvent['kind'], text: string, extra: Partial<ThreadEvent> = {}): ThreadEvent => ({
    at: `2026-10-10T10:00:${at}Z`,
    agent,
    kind: kind,
    text: text,
    ...extra,
  })

  it('ce qui précède la première skill va dans « Préparation »', () => {
    const c = structureChapters([ev('01', 'main', 'bash', 'ls'), ev('02', 'main', 'skill', 'x:un')])
    expect(c.map((x) => x.label)).toEqual(['Préparation', 'un'])
    expect(c[0].actions).toHaveLength(1)
  })

  it('un sous-agent qui travaille met son chapitre en cours, même un chapitre passé', () => {
    const c = structureChapters([
      ev('01', 'main', 'skill', 'x:un'),
      ev('02', 'impl·1', 'lance', 'lancé', { description: 'Implement A' }),
      ev('03', 'main', 'skill', 'x:deux'),
      ev('04', 'impl·1', 'bash', 'npm test'),
    ])
    expect(cards(c[0]).map((x) => x.name)).toEqual(['impl·1'])
    expect(cards(c[0])[0].actions.map((a) => a.text)).toEqual(['npm test'])
    expect(c.map((x) => x.inProgress)).toEqual([true, false])
    expect(structureChapters([ev('01', 'main', 'skill', 'x:un')], { busy: true })[0].inProgress).toBe(true)
  })

  it('un test en échec laisse le résumé neutre', () => {
    const c = structureChapters([
      ev('01', 'a·1', 'lance', 'lancé'),
      ev('02', 'a·1', 'test', 'npm test', { ok: true }),
      ev('03', 'a·1', 'test', 'npm test', { ok: false }),
    ])
    expect(cards(c[0])[0].tests).toBe('neutre')
  })

  it('le rôle se lit dans la sorte ou la description', () => {
    expect(role('code-reviewer', '')).toBe('relecture')
    expect(role('general-purpose', 'Implement Task 2')).toBe('implementation')
    expect(role('Explore', 'Find the router')).toBe('autre')
    expect(stageLabel('superpowers:writing-plans', STAGE_LABELS)).toBe('Plan')
  })
})

describe('structurer, sur une session de démo', () => {
  const toolCall = (id: string, name: string, input: Record<string, unknown>, at: string): string =>
    JSON.stringify({ type: 'assistant', timestamp: at, message: { content: [{ type: 'tool_use', id, name, input }] } })
  const lines = [
    toolCall('a1', 'mcp__atelier__demo_plan', { etapes: [{}, {}, {}] }, '2026-10-10T10:00:00Z'),
    toolCall('a2', 'mcp__atelier__demo_etape', { n: 1, statut: 'ok', note: 'la liste est juste' }, '2026-10-10T10:01:00Z'),
    toolCall('a3', 'mcp__atelier__demo_etape', { n: 2, statut: 'echec', note: 'une ligne à 0\nencore' }, '2026-10-10T10:02:00Z'),
  ]

  it('le plan de vérification et chaque étape remontent, sans déplier', () => {
    const [c] = structureChapters(readEvents(lines), {})
    expect(c.highlights).toEqual([
      { kind: 'verification', at: '2026-10-10T10:00:00Z', n: 0, status: '', text: 'Plan de vérification', stepCount: 3 },
      { kind: 'verification', at: '2026-10-10T10:01:00Z', n: 1, status: 'ok', text: 'la liste est juste', stepCount: 0 },
      { kind: 'verification', at: '2026-10-10T10:02:00Z', n: 2, status: 'echec', text: 'une ligne à 0', stepCount: 0 },
    ])
  })
})
