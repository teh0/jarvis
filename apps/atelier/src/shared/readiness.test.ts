import { describe, expect, it } from 'vitest'
import type { Decision } from './creation'
import { aiDone, leftToYou, readyLines, readyCount, type ReadyFacts } from './readiness'

const d = (key: string, value: string, more: Partial<Decision> = {}): Decision => ({
  key,
  label: '',
  value,
  why: '',
  state: 'proposed',
  by: 'ai',
  position: 0,
  updated_at: '',
  data: '',
  proof: '',
  ...more,
})

const part = (id: string, scope: string, kept = true): Decision =>
  d(`part.${id}`, scope.replace(/\/$/, ''), { data: JSON.stringify({ scope, kept, kind: 'app', added: false }) })

const IMPORT: ReadyFacts = { mode: 'import', declared: false, github: 'Les-Ignobles/pol', sheet: null, env: {} }

const stateOf = (lines: ReturnType<typeof readyLines>, id: string) => lines.find((l) => l.id === id)?.state

describe('« Prêt pour un premier ticket »', () => {
  it('has one line per prerequisite, in order', () => {
    const ids = readyLines([], IMPORT).map((l) => l.id)
    expect(ids).toEqual([
      'project',
      'github',
      'parts',
      'manifest',
      'sheet.launch',
      'sheet.view',
      'sheet.sign_in',
      'sheet.verify',
      'sheet.guardrails',
      'sheet.release_process',
      'workflow',
      'mcp',
      'figma',
    ])
  })

  it('says what is missing for an import just started', () => {
    const lines = readyLines([part('apps-mobile', 'apps/mobile/')], IMPORT)
    expect(stateOf(lines, 'project')).toBe('todo')
    expect(stateOf(lines, 'github')).toBe('done')
    expect(stateOf(lines, 'parts')).toBe('done')
    expect(stateOf(lines, 'manifest')).toBe('todo')
    expect(stateOf(lines, 'sheet.launch')).toBe('todo')
    expect(stateOf(lines, 'workflow')).toBe('todo')
    // Nothing proposed is no server to set up: optional, like Figma not asked yet.
    expect(stateOf(lines, 'mcp')).toBe('optional')
    expect(stateOf(lines, 'figma')).toBe('optional')
  })

  it('counts only the sub-projects kept', () => {
    expect(stateOf(readyLines([part('tools', 'tools/', false)], IMPORT), 'parts')).toBe('todo')
  })

  it('is all done for an imported project set up to the end', () => {
    const decisions = [
      part('apps-mobile', 'apps/mobile/'),
      ...['product', 'tech', 'structure', 'choices'].map((m) => d(`manifest.${m}`, 'texte')),
      ...['launch', 'view', 'sign_in', 'verify', 'guardrails', 'release_process'].map((p) => d(`sheet.${p}`, 'texte', { state: 'kept' })),
      d('project.workflow', 'superpowers'),
      d('mcp.supabase', 'supabase', { data: JSON.stringify({ vars: ['SUPABASE_ACCESS_TOKEN'], config: null, source: '' }) }),
      d('figma.none', 'aucune'),
    ]
    const lines = readyLines(decisions, { ...IMPORT, declared: true, env: { SUPABASE_ACCESS_TOKEN: true } })
    expect(lines.filter((l) => l.state !== 'done')).toEqual([])
    expect(readyCount(lines)).toEqual({ done: lines.length, total: lines.length })
  })

  it('reads the sheet a project already has, and a part only proposed is still to accept', () => {
    const sheet = { launch: 'flutter run', view: '', sign_in: '', verify: '', guardrails: '', release_process: '' }
    const lines = readyLines([d('sheet.view', 'Le simulateur iOS')], { ...IMPORT, sheet })
    expect(stateOf(lines, 'sheet.launch')).toBe('done')
    const view = lines.find((l) => l.id === 'sheet.view')!
    expect(view.state).toBe('todo')
    expect(view.detail).toMatch(/accepter/i)
  })

  it('names the tokens left to set, never their value', () => {
    const decisions = [
      d('mcp.supabase', 'supabase', { data: JSON.stringify({ vars: ['SUPABASE_ACCESS_TOKEN'], config: null, source: '' }) }),
      d('mcp.stripe', 'stripe', { data: JSON.stringify({ vars: ['STRIPE_SECRET_KEY'], config: null, source: '' }) }),
    ]
    const lines = readyLines(decisions, { ...IMPORT, env: { SUPABASE_ACCESS_TOKEN: true } })
    expect(stateOf(lines, 'mcp.supabase')).toBe('done')
    const stripe = lines.find((l) => l.id === 'mcp.stripe')!
    expect(stripe.state).toBe('todo')
    expect(stripe.detail).toContain('STRIPE_SECRET_KEY')
    expect(lines.some((l) => l.id === 'mcp')).toBe(false)
  })

  it('works for a creation too: the project and its repo come with « Créer le projet »', () => {
    const lines = readyLines(
      [d('project.name', 'fitcoach'), d('project.org', 'Les-Ignobles'), d('part.mobile', 'apps/mobile'), d('figma.abc', 'https://www.figma.com/design/abc/x', { label: 'App' })],
      { mode: 'create', declared: false, github: null, sheet: null, env: {} },
    )
    expect(stateOf(lines, 'project')).toBe('todo')
    const github = lines.find((l) => l.id === 'github')!
    expect(github.state).toBe('todo')
    expect(github.detail).toContain('Les-Ignobles/fitcoach')
    expect(stateOf(lines, 'parts')).toBe('done')
    expect(stateOf(lines, 'figma')).toBe('done')
  })
})

describe('what is left to you, once the AI has written its part', () => {
  const sheetAll = (state: 'proposed' | 'kept') =>
    ['launch', 'view', 'sign_in', 'verify', 'guardrails', 'release_process'].map((p) => d(`sheet.${p}`, 'x', { state }))
  const written = [
    part('apps-mobile', 'apps/mobile/'),
    ...['product', 'tech', 'structure', 'choices'].map((m) => d(`manifest.${m}`, 'x')),
  ]

  it('the AI is not done while a part, the manifest or a sheet proposal is missing', () => {
    expect(aiDone(readyLines(written, IMPORT))).toBe(false)
    expect(aiDone(readyLines([...written, ...sheetAll('proposed')], IMPORT))).toBe(true)
    expect(aiDone(readyLines([part('apps-mobile', 'apps/mobile/'), ...sheetAll('proposed')], IMPORT))).toBe(false)
  })

  it('groups what is yours: the sheet to accept, the workflow, the tokens; never the project itself', () => {
    const server = d('mcp.stripe', 'stripe', { data: JSON.stringify({ vars: ['STRIPE_SECRET_KEY'], config: { type: 'http', url: 'https://x' }, source: '' }) })
    const left = leftToYou(readyLines([...written, ...sheetAll('proposed'), server], IMPORT))
    expect(left.map((l) => [l.id, l.target])).toEqual([
      ['sheet', 'sheet'],
      ['workflow', 'root'],
      ['tokens', 'mcp'],
    ])
    expect(left[0].label).toContain('6')
    expect(left[2].label).toContain('STRIPE_SECRET_KEY')
  })

  it('is empty when everything is accepted and chosen', () => {
    const lines = readyLines([...written, ...sheetAll('kept'), d('project.workflow', 'superpowers')], IMPORT)
    expect(leftToYou(lines)).toEqual([])
  })

  it('asks to push a repo without a GitHub remote', () => {
    const lines = readyLines([...written, ...sheetAll('kept'), d('project.workflow', 'superpowers')], { ...IMPORT, github: null })
    expect(leftToYou(lines).map((l) => l.id)).toEqual(['github'])
  })
})
