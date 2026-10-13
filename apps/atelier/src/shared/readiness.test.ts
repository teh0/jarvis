import { describe, expect, it } from 'vitest'
import type { Decision } from './creation'
import { aiDone, readyLines, type ReadyFacts } from './readiness'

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

const part = (id: string, folder: string): Decision => d(`part.${id}`, folder)

const FACTS: ReadyFacts = { declared: false, github: 'Acme/pol', sheet: null, env: {} }

const stateOf = (lines: ReturnType<typeof readyLines>, id: string) => lines.find((l) => l.id === id)?.state

describe('« Prêt pour un premier ticket »', () => {
  it('has one line per prerequisite, in order', () => {
    const ids = readyLines([], FACTS).map((l) => l.id)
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
      'mcp',
      'figma',
    ])
  })

  it('says what is missing for a draft just started', () => {
    const lines = readyLines([part('apps-mobile', 'apps/mobile/')], FACTS)
    expect(stateOf(lines, 'project')).toBe('todo')
    expect(stateOf(lines, 'github')).toBe('done')
    expect(stateOf(lines, 'parts')).toBe('done')
    expect(stateOf(lines, 'manifest')).toBe('todo')
    expect(stateOf(lines, 'sheet.launch')).toBe('todo')
    // Nothing proposed is no server to set up: optional, like Figma not asked yet.
    expect(stateOf(lines, 'mcp')).toBe('optional')
    expect(stateOf(lines, 'figma')).toBe('optional')
  })

  it('is all done for a project set up to the end', () => {
    const decisions = [
      part('apps-mobile', 'apps/mobile/'),
      ...['product', 'tech', 'structure', 'choices'].map((m) => d(`manifest.${m}`, 'texte')),
      ...['launch', 'view', 'sign_in', 'verify', 'guardrails', 'release_process'].map((p) => d(`sheet.${p}`, 'texte', { state: 'kept' })),
      d('mcp.supabase', 'supabase', { data: JSON.stringify({ vars: ['SUPABASE_ACCESS_TOKEN'], config: null, source: '' }) }),
      d('figma.none', 'aucune'),
    ]
    const lines = readyLines(decisions, { ...FACTS, declared: true, env: { SUPABASE_ACCESS_TOKEN: true } })
    expect(lines.filter((l) => l.state !== 'done')).toEqual([])
      })

  it('reads the sheet a project already has, and a part only proposed is still to accept', () => {
    const sheet = { launch: 'flutter run', view: '', sign_in: '', verify: '', guardrails: '', release_process: '' }
    const lines = readyLines([d('sheet.view', 'Le simulateur iOS')], { ...FACTS, sheet })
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
    const lines = readyLines(decisions, { ...FACTS, env: { SUPABASE_ACCESS_TOKEN: true } })
    expect(stateOf(lines, 'mcp.supabase')).toBe('done')
    const stripe = lines.find((l) => l.id === 'mcp.stripe')!
    expect(stripe.state).toBe('todo')
    expect(stripe.detail).toContain('STRIPE_SECRET_KEY')
    expect(lines.some((l) => l.id === 'mcp')).toBe(false)
  })

  it('works for a creation too: the project and its repo come with « Créer le projet »', () => {
    const lines = readyLines(
      [d('project.name', 'fitcoach'), d('project.org', 'Acme'), d('part.mobile', 'apps/mobile'), d('figma.abc', 'https://www.figma.com/design/abc/x', { label: 'App' })],
      { declared: false, github: null, sheet: null, env: {} },
    )
    expect(stateOf(lines, 'project')).toBe('todo')
    const github = lines.find((l) => l.id === 'github')!
    expect(github.state).toBe('todo')
    expect(github.detail).toContain('Acme/fitcoach')
    expect(stateOf(lines, 'parts')).toBe('done')
    expect(stateOf(lines, 'figma')).toBe('done')
  })
})

describe('the AI has written its part', () => {
  const sheetAll = (state: 'proposed' | 'kept') =>
    ['launch', 'view', 'sign_in', 'verify', 'guardrails', 'release_process'].map((p) => d(`sheet.${p}`, 'x', { state }))
  const written = [
    part('apps-mobile', 'apps/mobile/'),
    ...['product', 'tech', 'structure', 'choices'].map((m) => d(`manifest.${m}`, 'x')),
  ]

  it('the AI is not done while a part, the manifest or a sheet proposal is missing', () => {
    expect(aiDone(readyLines(written, FACTS))).toBe(false)
    expect(aiDone(readyLines([...written, ...sheetAll('proposed')], FACTS))).toBe(true)
    expect(aiDone(readyLines([part('apps-mobile', 'apps/mobile/'), ...sheetAll('proposed')], FACTS))).toBe(false)
  })
})
