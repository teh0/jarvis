import { describe, expect, it } from 'vitest'
import { parseCorrection, type Decision } from './creation'
import type { FoundRow } from './setup'
import type { FolderNode } from './types'
import {
  MANIFEST_END,
  addedMessage,
  keptMessage,
  MANIFEST_START,
  choicesFromParts,
  importTreeOf,
  importedPartOf,
  manifestFile,
  manifestMarkdown,
  partIdOf,
  seedImport,
  serversToWrite,
} from './import'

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

const hit = (stack: string, evidence: string) => ({ stack, evidence, skill: '—', skillInstalled: false })
const row = (path: string, stack: string, evidence: string, more: Partial<FoundRow> = {}): FoundRow => ({
  path,
  stacks: [hit(stack, evidence)],
  kind: 'app',
  kindEvidence: null,
  kept: true,
  added: false,
  ...more,
})

/** A pol-like monorepo: two apps, a library, a tool unchecked by the detection. */
const POL_ROWS: FoundRow[] = [
  row('apps/mobile/', 'Flutter', 'pubspec.yaml'),
  row('apps/admin/', 'Next.js', 'next dans package.json'),
  row('packages/ui/', 'TypeScript', 'package.json', { kind: 'library', kindEvidence: 'sous packages/' }),
  row('scripts/seed/', 'Node.js', 'express dans package.json', { kind: 'tool', kindEvidence: 'sous scripts/', kept: false }),
]

const seeded = (): Decision[] =>
  seedImport({
    path: '/tmp/pol',
    name: 'pol',
    slug: 'Les-Ignobles/pol',
    rows: POL_ROWS,
    servers: { supabase: { type: 'http', url: 'https://mcp.supabase.com/mcp', headers: { Authorization: 'Bearer ${SUPABASE_ACCESS_TOKEN}' } } },
  }).map((s, i) => d(s.key, s.value, { ...s, position: i + 1 }))

describe('a part id from a sub-project path', () => {
  it('is short, lowercase, with dashes, and unique', () => {
    const taken = new Set<string>()
    expect(partIdOf('.', taken)).toBe('root')
    expect(partIdOf('apps/mobile/', taken)).toBe('apps-mobile')
    expect(partIdOf('Apps/Mobile/', taken)).toBe('apps-mobile-2')
    expect(partIdOf('services/payments_v2/', taken)).toBe('services-payments-v2')
  })
})

describe('seeding an imported project', () => {
  it('writes what the folder and the detection say, nothing more', () => {
    const all = seeded()
    const at = (k: string) => all.find((x) => x.key === k)
    expect(at('project.name')).toMatchObject({ value: 'pol', state: 'proposed' })
    // You chose the folder: it is kept, and it can't move.
    expect(at('project.location')).toMatchObject({ value: '/tmp/pol', state: 'kept', by: 'you' })
    expect(at('project.org')).toMatchObject({ value: 'Les-Ignobles' })
    expect(at('part.apps-mobile')).toMatchObject({ value: 'apps/mobile', label: 'mobile', why: 'pubspec.yaml' })
    expect(at('part.apps-mobile.stack')).toMatchObject({ value: 'Flutter' })
    expect(importedPartOf(at('part.scripts-seed')!)).toMatchObject({ scope: 'scripts/seed/', kept: false, kind: 'tool' })
    expect(importedPartOf(at('part.packages-ui')!)).toMatchObject({ kept: true, kind: 'library' })
    // The servers already in its .mcp.json, with their variables.
    expect(at('mcp.supabase')?.data).toContain('SUPABASE_ACCESS_TOKEN')
    expect(JSON.parse(at('mcp.supabase')!.data)).toMatchObject({ existing: true })
    // Nothing invented: no manifest, no sheet, no workflow.
    expect(all.some((x) => /^(manifest|sheet|choice)\./.test(x.key) || x.key === 'project.workflow')).toBe(false)
  })

  it('names a single-part project after its folder', () => {
    const all = seedImport({ path: '/tmp/site', name: 'site', slug: null, rows: [row('.', 'Next.js', 'next dans package.json')], servers: {} })
    expect(all.find((x) => x.key === 'part.root')).toMatchObject({ value: '.', label: 'site' })
    expect(all.some((x) => x.key === 'project.org')).toBe(false)
  })
})

describe('the sub-projects kept, as « Ce qu’on a trouvé » stores them', () => {
  it('come from the part decisions, kept or not, added by hand or not', () => {
    const all = seeded().map((x) =>
      x.key === 'part.scripts-seed' ? { ...x, data: JSON.stringify({ ...importedPartOf(x), kept: true }) } : x,
    )
    expect(choicesFromParts(all)).toEqual([
      { path: 'apps/mobile/', kept: true, kind: 'app', added: false },
      { path: 'apps/admin/', kept: true, kind: 'app', added: false },
      { path: 'packages/ui/', kept: true, kind: 'library', added: false },
      { path: 'scripts/seed/', kept: true, kind: 'tool', added: false },
    ])
  })
})

describe('what the session hears when you check a sub-project', () => {
  it('reads as a correction made on screen', () => {
    const part = seeded().find((x) => x.key === 'part.scripts-seed')!
    expect(parseCorrection(keptMessage(part, true))).toBe('sous-projet scripts/seed/ gardé')
    expect(parseCorrection(addedMessage('tools/x/', 'Node.js'))).toBe('sous-projet ajouté : tools/x/ (Node.js)')
  })
})

describe('the tree of an imported project', () => {
  const folders: FolderNode[] = [
    {
      path: 'apps/',
      name: 'apps',
      children: [
        { path: 'apps/admin/', name: 'admin', children: [{ path: 'apps/admin/src/', name: 'src', children: [] }] },
        { path: 'apps/mobile/', name: 'mobile', children: [] },
      ],
    },
    { path: 'docs/', name: 'docs', children: [] },
    { path: 'packages/', name: 'packages', children: [{ path: 'packages/ui/', name: 'ui', children: [] }] },
    { path: 'scripts/', name: 'scripts', children: [{ path: 'scripts/seed/', name: 'seed', children: [] }] },
  ]

  it('shows the folders as they are, the sub-projects checked, then the manifest, .mcp.json, Figma and the sheet', () => {
    const tree = importTreeOf(seeded(), folders)
    const ids = tree.map((n) => n.id)
    expect(ids).toEqual([
      'root',
      'folder:apps/',
      'part:apps-admin',
      'folder:apps/admin/src/',
      'part:apps-mobile',
      'folder:docs/',
      'folder:packages/',
      'part:packages-ui',
      'folder:scripts/',
      'part:scripts-seed',
      'agents',
      'mcp',
      'figma',
      'sheet',
    ])
    const at = (id: string) => tree.find((n) => n.id === id)!
    expect(at('root')).toMatchObject({ name: 'pol/', depth: 0 })
    expect(at('part:apps-mobile')).toMatchObject({ name: 'mobile/', depth: 2, checked: true, stack: 'Flutter', path: 'apps/mobile/' })
    expect(at('part:scripts-seed')).toMatchObject({ checked: false })
    expect(at('folder:docs/')).toMatchObject({ checked: false, decisions: [] })
    // A folder that holds a sub-project opens; one that doesn't stays closed.
    expect(at('folder:apps/').open).toBe(true)
    expect(at('folder:docs/').open).toBe(false)
    expect(at('agents')).toMatchObject({ name: 'AGENTS.md', file: true })
    expect(at('mcp').decisions.map((x) => x.key)).toEqual(['mcp.supabase'])
    expect(at('sheet')).toMatchObject({ inJarvis: true })
  })

  it('shows the root sub-project and a part outside the folders read', () => {
    const all = [
      d('project.name', 'x'),
      d('part.root', '.', { data: JSON.stringify({ scope: '.', kept: true, kind: 'app', added: false }) }),
      d('part.deep', 'a/b/c/d/e', { data: JSON.stringify({ scope: 'a/b/c/d/e/', kept: true, kind: 'app', added: true }) }),
    ]
    const ids = importTreeOf(all, []).map((n) => n.id)
    expect(ids.slice(0, 3)).toEqual(['root', 'part:root', 'part:deep'])
  })
})

describe('the manifest, written in the repo only if you say so', () => {
  const parts = [
    d('manifest.choices', '- Supabase : déjà en prod.'),
    d('manifest.product', 'Une app de coaching.'),
    d('manifest.tech', 'Flutter, Supabase.'),
  ]

  it('reads as Markdown in the manifest order', () => {
    const md = manifestMarkdown(parts)
    expect(md.indexOf('## Produit')).toBeLessThan(md.indexOf('## Technique'))
    expect(md.indexOf('## Technique')).toBeLessThan(md.indexOf('## Choix structurants'))
    expect(md).not.toContain('## Structure')
    expect(manifestMarkdown([])).toBe('')
  })

  it('makes a new AGENTS.md, or adds its block to the existing one, never erasing a line', () => {
    const md = manifestMarkdown(parts)
    const fresh = manifestFile(null, md)
    expect(fresh.startsWith(MANIFEST_START)).toBe(true)
    expect(fresh.trimEnd().endsWith(MANIFEST_END)).toBe(true)
    const existing = '# Pol\n\nNos règles.\n'
    const added = manifestFile(existing, md)
    expect(added.startsWith('# Pol\n\nNos règles.\n\n')).toBe(true)
    expect(added).toContain('Une app de coaching.')
    // Written again: the block is replaced, not repeated.
    const again = manifestFile(added, manifestMarkdown([d('manifest.product', 'Autre chose.')]))
    expect(again.split(MANIFEST_START)).toHaveLength(2)
    expect(again).toContain('Autre chose.')
    expect(again).not.toContain('Une app de coaching.')
    expect(again.startsWith('# Pol\n\nNos règles.\n')).toBe(true)
  })
})

describe('the servers written in .mcp.json', () => {
  it('adds the proposed ones to those already there, and never removes one', () => {
    const existing = { sentry: { type: 'http' as const, url: 'https://mcp.sentry.dev/mcp' } }
    const all = [
      d('mcp.supabase', 'supabase', { data: JSON.stringify({ vars: ['SUPABASE_ACCESS_TOKEN'], config: { type: 'http', url: 'https://mcp.supabase.com/mcp' }, source: '' }) }),
      d('mcp.unknown', 'unknown', { data: JSON.stringify({ vars: [], config: null, source: '' }) }),
    ]
    expect(serversToWrite(all, existing)).toEqual({
      sentry: { type: 'http', url: 'https://mcp.sentry.dev/mcp' },
      supabase: { type: 'http', url: 'https://mcp.supabase.com/mcp' },
    })
  })

  it('keeps a server already in the file as it is', () => {
    const existing = { supabase: { type: 'http' as const, url: 'https://old' } }
    const all = [d('mcp.supabase', 'supabase', { data: JSON.stringify({ vars: [], config: { type: 'http', url: 'https://new' }, source: '' }) })]
    expect(serversToWrite(all, existing)).toEqual(existing)
  })
})
