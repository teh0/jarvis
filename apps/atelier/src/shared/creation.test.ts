import { describe, expect, it } from 'vitest'
import {
  CREATION_FOLDER_ID,
  CREATION_TERMINAL_KEY,
  applyEdit,
  commandsOf,
  correctionMessage,
  creationIdFromKey,
  invalidValue,
  isMono,
  keptCount,
  nodeOfKey,
  parseCorrection,
  parseKey,
  stateOfNode,
  treeOf,
  type Decision,
} from './creation'

const d = (key: string, value: string, more: Partial<Decision> = {}): Decision => ({
  key,
  label: '',
  value,
  why: '',
  state: 'proposed',
  by: 'ai',
  position: 0,
  updated_at: '',
  ...more,
})

const FITCOACH: Decision[] = [
  d('project.name', 'fitcoach'),
  d('project.location', '~/Sites/clients/fitcoach'),
  d('project.org', 'Les-Ignobles'),
  d('project.visibility', 'private'),
  d('project.workflow', 'superpowers'),
  d('part.landing', 'apps/landing', { label: 'Landing' }),
  d('part.mobile', 'apps/mobile', { label: 'App mobile' }),
  d('part.api', 'services/api', { label: 'API' }),
  d('part.landing.stack', 'Next.js'),
  d('part.landing.architecture', 'App Router, une section par dossier'),
  d('part.mobile.stack', 'Flutter', { state: 'kept' }),
  d('part.mobile.architecture', 'À concevoir'),
  d('part.api.stack', 'NestJS'),
  d('choice.payments', 'paiement sur la landing', { label: 'Stripe' }),
  d('mcp.stripe', 'stripe'),
  d('mcp.figma', 'figma'),
  d('manifest.product', 'Une app de coaching.'),
]

describe('the keys of a decision', () => {
  it('say what they hold', () => {
    expect(parseKey('project.name')).toEqual({ kind: 'project', field: 'name' })
    expect(parseKey('part.mobile')).toEqual({ kind: 'part', part: 'mobile' })
    expect(parseKey('part.mobile.stack')).toEqual({ kind: 'stack', part: 'mobile' })
    expect(parseKey('part.mobile.architecture')).toEqual({ kind: 'architecture', part: 'mobile' })
    expect(parseKey('choice.payments')).toEqual({ kind: 'choice', id: 'payments' })
    expect(parseKey('mcp.stripe')).toEqual({ kind: 'mcp', name: 'stripe' })
    expect(parseKey('manifest.tech')).toEqual({ kind: 'manifest', part: 'tech' })
    expect(parseKey('project.colour')).toBeNull()
    expect(parseKey('manifest.history')).toBeNull()
    expect(parseKey('nonsense')).toBeNull()
  })

  it('put machine values in mono', () => {
    expect(isMono('project.name')).toBe(true)
    expect(isMono('part.mobile')).toBe(true)
    expect(isMono('mcp.stripe')).toBe(true)
    expect(isMono('part.mobile.stack')).toBe(false)
    expect(isMono('choice.payments')).toBe(false)
  })

  it('belong to a node of the tree', () => {
    expect(nodeOfKey('project.org')).toBe('root')
    expect(nodeOfKey('part.mobile.stack')).toBe('part:mobile')
    expect(nodeOfKey('choice.payments')).toBe('agents')
    expect(nodeOfKey('manifest.product')).toBe('agents')
    expect(nodeOfKey('mcp.stripe')).toBe('mcp')
  })
})

describe('the session terminal and folder', () => {
  it('are named after the draft', () => {
    expect(CREATION_TERMINAL_KEY(3)).toBe('creation-3:creation')
    expect(CREATION_FOLDER_ID(3)).toBe('creation-3')
    expect(creationIdFromKey('creation-3:creation')).toBe(3)
    expect(creationIdFromKey('t123:workflow')).toBeNull()
  })
})

describe('the tree of the project', () => {
  it('starts with the project alone', () => {
    const tree = treeOf([])
    expect(tree.map((n) => n.id)).toEqual(['root'])
    expect(tree[0]).toMatchObject({ name: '', depth: 0, decisions: [] })
  })

  it('shows the folders that will exist, a part under its group', () => {
    const tree = treeOf(FITCOACH)
    expect(tree.map((n) => [n.id, n.name, n.depth])).toEqual([
      ['root', 'fitcoach/', 0],
      ['group:apps', 'apps/', 1],
      ['part:landing', 'landing/', 2],
      ['part:mobile', 'mobile/', 2],
      ['group:services', 'services/', 1],
      ['part:api', 'api/', 2],
      ['agents', 'AGENTS.md', 1],
      ['mcp', '.mcp.json', 1],
    ])
  })

  it('gives each part its stack and architecture, and the files their decisions', () => {
    const tree = treeOf(FITCOACH)
    const mobile = tree.find((n) => n.id === 'part:mobile')!
    expect(mobile.stack).toBe('Flutter')
    expect(mobile.meta).toBe('Flutter · À concevoir')
    expect(mobile.decisions.map((x) => x.key)).toEqual(['part.mobile', 'part.mobile.stack', 'part.mobile.architecture'])
    expect(tree.find((n) => n.id === 'part:api')!.meta).toBe('NestJS')
    expect(tree.find((n) => n.id === 'root')!.meta).toBe('Les-Ignobles/fitcoach · privé')
    expect(tree.find((n) => n.id === 'mcp')!.meta).toBe('stripe · figma')
    expect(tree.find((n) => n.id === 'agents')!.decisions.map((x) => x.key)).toEqual(['manifest.product', 'choice.payments'])
  })

  it('puts a part at the root, and a stack without a part nowhere', () => {
    const tree = treeOf([d('part.site', '.', { label: 'Site' }), d('part.site.stack', 'Next.js'), d('part.ghost.stack', 'Flutter')])
    expect(tree.map((n) => [n.id, n.name, n.depth])).toEqual([
      ['root', '', 0],
      ['part:site', './', 1],
    ])
  })

  it('reads a node as kept only when all its decisions are', () => {
    expect(stateOfNode([])).toBe('empty')
    expect(stateOfNode([d('a', 'x', { state: 'kept' }), d('b', 'y')])).toBe('proposed')
    expect(stateOfNode([d('a', 'x', { state: 'kept' })])).toBe('kept')
  })

  it('counts the decisions kept', () => {
    expect(keptCount(FITCOACH)).toEqual({ kept: 1, total: FITCOACH.length })
  })
})

describe('a value corrected by hand', () => {
  it('becomes kept, by you, and tells the session what changed', () => {
    const r = applyEdit(FITCOACH, 'part.mobile.architecture', 'Clean Architecture')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.decision).toMatchObject({ value: 'Clean Architecture', state: 'kept', by: 'you', why: '' })
    expect(r.message).toBe(
      "Correction à l'écran : « À concevoir » → « Clean Architecture » (architecture de mobile). C'est retenu ; revois ce qui en dépend et dis-le en une phrase.",
    )
    expect(parseCorrection(r.message)).toBe('« À concevoir » → « Clean Architecture » (architecture de mobile)')
    expect(parseCorrection('Bonjour')).toBeNull()
  })

  it('is refused when unchanged, unknown or malformed', () => {
    expect(applyEdit(FITCOACH, 'project.name', 'fitcoach')).toEqual({ ok: false, reason: 'unchanged' })
    expect(applyEdit(FITCOACH, 'project.nope', 'x')).toEqual({ ok: false, reason: 'unknown' })
    expect(applyEdit(FITCOACH, 'project.name', 'Fit Coach')).toEqual({ ok: false, reason: 'name' })
    expect(applyEdit(FITCOACH, 'part.mobile', '')).toEqual({ ok: false, reason: 'empty' })
  })

  it('names the field in words the session reads', () => {
    expect(correctionMessage(d('project.name', 'a'), 'b')).toContain('(nom du projet)')
    expect(correctionMessage(d('part.mobile', 'apps/mobile', { label: 'App mobile' }), 'apps/app')).toContain('(dossier de App mobile)')
    expect(correctionMessage(d('choice.payments', 'x', { label: 'Stripe' }), 'y')).toContain('(choix « Stripe »)')
  })
})

describe('the values a decision takes', () => {
  it('checks names, folders, organisations, locations and visibility', () => {
    expect(invalidValue('project.name', 'fitcoach-2')).toBeNull()
    expect(invalidValue('project.name', 'FitCoach')).toBe('name')
    expect(invalidValue('part.mobile', 'apps/mobile')).toBeNull()
    expect(invalidValue('part.mobile', '.')).toBeNull()
    expect(invalidValue('part.mobile', '../ailleurs')).toBe('folder')
    expect(invalidValue('part.mobile', '/abs')).toBe('folder')
    expect(invalidValue('project.org', 'Les-Ignobles')).toBeNull()
    expect(invalidValue('project.org', 'les ignobles')).toBe('org')
    expect(invalidValue('project.location', '~/Sites/fitcoach')).toBeNull()
    expect(invalidValue('project.location', 'Sites/fitcoach')).toBe('location')
    expect(invalidValue('project.visibility', 'public')).toBeNull()
    expect(invalidValue('project.visibility', 'secret')).toBe('visibility')
    expect(invalidValue('choice.x', '  ')).toBe('empty')
  })
})

describe('the commands that would create the project', () => {
  it('lay out the folder, each part by its official command, then the repo', () => {
    expect(commandsOf(FITCOACH).map((c) => c.command)).toEqual([
      'mkdir -p ~/Sites/clients/fitcoach && cd ~/Sites/clients/fitcoach && git init',
      'npx create-next-app@16 apps/landing --yes --ts --tailwind --eslint --app --src-dir --use-pnpm --skip-install --disable-git',
      'flutter create --org com.lesignobles --project-name mobile --platforms ios,android --empty apps/mobile',
      'npx @nestjs/cli@11 new api --directory services/api --package-manager pnpm --skip-install --skip-git --strict',
      'pnpm install',
      'AGENTS.md ← le manifeste ; .mcp.json ← stripe, figma',
      'git add -A && git commit -m "Squelette"',
      'gh repo create Les-Ignobles/fitcoach --private --source=. --push',
    ])
  })

  it('leaves to you what needs an account, and says what is missing', () => {
    const c = commandsOf([
      d('part.backend', 'backend/firebase', { label: 'Backend' }),
      d('part.backend.stack', 'Firebase'),
      d('part.db', 'backend/supabase', { label: 'Base' }),
      d('part.db.stack', 'Supabase'),
      d('part.docs', 'docs', { label: 'Docs' }),
    ])
    expect(c.map((x) => [x.command, x.manual ?? false])).toEqual([
      ['mkdir -p <emplacement> && cd <emplacement> && git init', false],
      ['firebase init (dans backend/firebase)', true],
      ['supabase init --workdir backend', false],
      ['mkdir -p docs', false],
      ['git add -A && git commit -m "Squelette"', false],
      ['gh repo create <organisation>/<nom> --private --source=. --push', false],
    ])
  })

  it('names an app identifier Flutter accepts', () => {
    const c = commandsOf([d('part.app-mobile', 'apps/app-mobile'), d('part.app-mobile.stack', 'Flutter')])
    expect(c[1].command).toContain('--project-name app_mobile')
  })
})
