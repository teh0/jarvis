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

const FACTS: ReadyFacts = { declared: false, github: 'Acme/pol', env: {} }

const stateOf = (lines: ReturnType<typeof readyLines>, id: string) => lines.find((l) => l.id === id)?.state

describe('« Prêt pour un premier ticket »', () => {
  it('has one line per prerequisite, in order', () => {
    const ids = readyLines([], FACTS).map((l) => l.id)
    expect(ids).toEqual([
      'project',
      'github',
      'parts',
      'manifest',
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
    // Nothing proposed is no server to set up: optional, like Figma not asked yet.
    expect(stateOf(lines, 'mcp')).toBe('optional')
    expect(stateOf(lines, 'figma')).toBe('optional')
  })

  it('is all done for a project set up to the end', () => {
    const decisions = [
      part('apps-mobile', 'apps/mobile/'),
      ...['product', 'tech', 'structure', 'choices'].map((m) => d(`manifest.${m}`, 'texte')),
      d('mcp.supabase', 'supabase', { data: JSON.stringify({ vars: ['SUPABASE_ACCESS_TOKEN'], config: null, source: '' }) }),
      d('figma.none', 'aucune'),
    ]
    const lines = readyLines(decisions, { ...FACTS, declared: true, env: { SUPABASE_ACCESS_TOKEN: true } })
    expect(lines.filter((l) => l.state !== 'done')).toEqual([])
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
      { declared: false, github: null, env: {} },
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
  const written = [
    part('apps-mobile', 'apps/mobile/'),
    ...['product', 'tech', 'structure', 'choices'].map((m) => d(`manifest.${m}`, 'x')),
  ]

  it('the AI is not done while a part or the manifest is missing', () => {
    expect(aiDone(readyLines(written, FACTS))).toBe(true)
    expect(aiDone(readyLines([part('apps-mobile', 'apps/mobile/')], FACTS))).toBe(false)
  })
})
