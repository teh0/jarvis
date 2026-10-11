import { describe, expect, it } from 'vitest'
import type { Decision } from './creation'
import {
  commitOf,
  firstTicketsOf,
  manifestOf,
  mcpServersOf,
  planOf,
  proofsOf,
  repoUrlOf,
  shown,
  workspaceOf,
} from './creationPlan'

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

const STRIPE = d('mcp.stripe', 'stripe', {
  why: 'Lire les produits.',
  data: JSON.stringify({ vars: ['STRIPE_SECRET_KEY'], config: { type: 'http', url: 'https://mcp.stripe.com' }, source: 'https://docs.stripe.com/mcp' }),
})

const FITCOACH: Decision[] = [
  d('project.name', 'fitcoach'),
  d('project.location', '~/Sites/clients/fitcoach'),
  d('project.org', 'Les-Ignobles'),
  d('project.visibility', 'private'),
  d('project.workflow', 'superpowers'),
  d('part.landing', 'apps/landing', { label: 'Landing', position: 1 }),
  d('part.mobile', 'apps/mobile', { label: 'App mobile', position: 2 }),
  d('part.api', 'services/api', { label: 'API', position: 3 }),
  d('part.landing.stack', 'Next.js'),
  d('part.landing.architecture', 'App Router, une section par dossier', { why: 'Simple pour une landing.' }),
  d('part.mobile.stack', 'Flutter', { state: 'kept' }),
  d('part.mobile.architecture', 'À concevoir'),
  d('part.api.stack', 'NestJS'),
  d('choice.payments', 'paiement sur la landing', { label: 'Stripe', why: 'pas de commission des stores' }),
  STRIPE,
  d('mcp.figma', 'figma'),
  d('manifest.product', 'Une app de coaching.'),
  d('figma.app', 'https://www.figma.com/design/abc123/Fitcoach-App', { label: 'Fitcoach App' }),
]

describe('the steps that create the project', () => {
  it('lay out the folder, each part by its official command, the files, the commit, the repo, then Jarvis', () => {
    const plan = planOf(FITCOACH, { github: true, home: '/Users/theo' })
    expect(plan.root).toBe('/Users/theo/Sites/clients/fitcoach')
    expect(plan.missing).toEqual([])
    expect(plan.steps.map((s) => s.command)).toEqual([
      'mkdir -p ~/Sites/clients/fitcoach',
      'git init',
      'mkdir -p apps',
      'npx --yes create-next-app@16 apps/landing --yes --ts --tailwind --eslint --app --src-dir --use-pnpm --skip-install --disable-git',
      'flutter create --org com.lesignobles --project-name mobile --platforms ios,android --empty --no-pub apps/mobile',
      'mkdir -p services',
      'npx --yes @nestjs/cli@11 new api --directory services/api --package-manager pnpm --skip-install --skip-git --strict',
      'package.json, pnpm-workspace.yaml ← apps/landing, services/api',
      'npx --yes pnpm@10 install',
      'AGENTS.md ← le manifeste ; CLAUDE.md → @AGENTS.md',
      '.mcp.json ← stripe',
      'git add -A',
      'git commit -m Squelette',
      'gh repo create Les-Ignobles/fitcoach --private --source=. --remote=origin --push',
      'Jarvis ← le projet, son workflow, ses fichiers Figma, ses sous-projets',
      'Jarvis ← 3 tickets, un par partie',
    ])
    // A step that runs is a program and its arguments, never a shell line.
    const next = plan.steps.find((s) => s.id === 'part:landing')!
    expect(next).toMatchObject({ kind: 'run', cwd: '.' })
    expect(next.argv.slice(0, 3)).toEqual(['npx', '--yes', 'create-next-app@16'])
    expect(plan.steps.find((s) => s.id === 'workspace')?.paths).toEqual(['apps/landing', 'services/api'])
    expect(plan.steps.find((s) => s.id === 'manifest')?.paths).toEqual(['apps/landing', 'apps/mobile', 'services/api'])
  })

  it('keep the GitHub step in the list, skipped, when you uncheck it; it becomes yours', () => {
    const plan = planOf(FITCOACH, { github: false })
    const gh = plan.steps.find((s) => s.id === 'github')!
    expect(gh.skipped).toBe(true)
    expect(plan.steps.filter((s) => s.skipped)).toHaveLength(1)
    expect(plan.todos.map((x) => x.id)).toContain('github')
    expect(planOf(FITCOACH, { github: true }).todos.map((x) => x.id)).not.toContain('github')
  })

  it('leave to you what needs an account, and lay the folder for it', () => {
    const plan = planOf(
      [
        d('project.name', 'x'),
        d('project.location', '/tmp/x'),
        d('part.mobile', 'apps/mobile'),
        d('part.mobile.stack', 'Flutter'),
        d('part.backend', 'backend/firebase', { label: 'Backend' }),
        d('part.backend.stack', 'Firebase'),
        d('part.db', 'backend/supabase', { label: 'Base' }),
        d('part.db.stack', 'Supabase'),
        d('part.docs', 'docs', { label: 'Docs' }),
      ],
      { github: false },
    )
    const cmds = plan.steps.map((s) => s.command)
    expect(cmds).toContain('mkdir -p backend/firebase && touch backend/firebase/.gitkeep')
    expect(cmds).toContain('mkdir -p backend')
    expect(cmds).toContain('supabase init --workdir backend')
    expect(cmds).toContain('mkdir -p docs && touch docs/.gitkeep')
    expect(cmds.some((c) => c.startsWith('firebase'))).toBe(false)
    // No JS part: no workspace, no install.
    expect(cmds).not.toContain('npx --yes pnpm@10 install')
    expect(plan.todos.map((x) => x.id)).toEqual(['firebase:backend', 'flutterfire:backend', 'supabase:db', 'github', 'sheet'])
  })

  it('name an app identifier Flutter accepts', () => {
    const plan = planOf([d('part.app-mobile', 'apps/app-mobile'), d('part.app-mobile.stack', 'Flutter')], { github: true })
    expect(plan.steps.find((x) => x.id === 'part:app-mobile')?.argv).toContain('app_mobile')
  })

  it('say what is missing before anything can run', () => {
    expect(planOf([], { github: true }).missing).toEqual(['name', 'location', 'org'])
    expect(planOf([d('project.name', 'x'), d('project.location', '/tmp/x')], { github: false }).missing).toEqual([])
  })

  it('ask for the tokens that are not set, and for the servers without a configuration', () => {
    const plan = planOf(FITCOACH, { github: true, env: {} })
    expect(plan.todos.map((x) => x.id)).toEqual(['mcp:figma', 'token:STRIPE_SECRET_KEY', 'sheet'])
    expect(planOf(FITCOACH, { github: true, env: { STRIPE_SECRET_KEY: true } }).todos.map((x) => x.id)).not.toContain('token:STRIPE_SECRET_KEY')
  })

  it('a one-part JS project lives at the root: no workspace of its own', () => {
    const plan = planOf([d('project.name', 'site'), d('project.location', '/tmp/site'), d('part.web', '.'), d('part.web.stack', 'Next.js')], { github: true })
    expect(plan.steps.map((s) => s.id)).not.toContain('workspace')
    expect(plan.steps.map((s) => s.id)).toContain('install')
  })
})

describe('the files Jarvis writes', () => {
  it('the manifest: four parts, the parts listed, the choices, what a scaffold left folded in', () => {
    const text = manifestOf(FITCOACH, { 'apps/landing': '# Next.js\n\nRead the docs in node_modules/next.\n' })
    expect(text).toContain('# fitcoach\n\n## Produit\n\nUne app de coaching.\n\n## Technique\n\nÀ écrire.\n\n## Structure\n')
    expect(text).toContain('- `apps/mobile` — App mobile · Flutter · À concevoir')
    expect(text).toContain('### `apps/landing`')
    expect(text).toContain('### Next.js\n\nRead the docs in node_modules/next.')
    expect(text).toContain('## Choix structurants\n\n- **Stripe** : paiement sur la landing — pas de commission des stores\n')
  })

  it('.mcp.json: the servers with a configuration', () => {
    expect(mcpServersOf(FITCOACH)).toEqual({ stripe: { type: 'http', url: 'https://mcp.stripe.com' } })
  })

  it('the workspace: the JS parts, and what a nested one held, merged once', () => {
    const next = 'ignoredBuiltDependencies:\n  - sharp\n  - unrs-resolver\n'
    expect(workspaceOf(['apps/landing', 'services/api'], [next, 'packages:\n  - "."\nignoredBuiltDependencies:\n  - sharp\n'])).toBe(
      'packages:\n  - apps/landing\n  - services/api\nignoredBuiltDependencies:\n  - sharp\n  - unrs-resolver\n',
    )
  })
})

describe('after the creation', () => {
  it('reads the commit and the repo in the commands’ output', () => {
    expect(commitOf('[main (root-commit) 1a2b3c4] Squelette\n 12 files changed')).toBe('1a2b3c4')
    expect(repoUrlOf('✓ Created repository Les-Ignobles/fitcoach on github.com\n  https://github.com/Les-Ignobles/fitcoach\n')).toBe(
      'https://github.com/Les-Ignobles/fitcoach',
    )
    expect(commitOf('nothing')).toBe('')
  })

  it('proves each decision with what made it exist', () => {
    const p = proofsOf(FITCOACH, {
      root: '/Users/theo/Sites/clients/fitcoach',
      commit: '1a2b3c4',
      repoUrl: 'https://github.com/Les-Ignobles/fitcoach',
      steps: { 'part:mobile': 'flutter create … → 0' },
      tickets: { mobile: 'Concevoir l’architecture de apps/mobile' },
      figma: ['figma.app'],
    })
    expect(p['project.name']).toBe('/Users/theo/Sites/clients/fitcoach')
    expect(p['project.org']).toBe('https://github.com/Les-Ignobles/fitcoach')
    expect(p['part.mobile.stack']).toBe('flutter create … → 0')
    expect(p['part.mobile.architecture']).toBe('ticket « Concevoir l’architecture de apps/mobile »')
    expect(p['choice.payments']).toBe('AGENTS.md · commit 1a2b3c4')
    expect(p['mcp.stripe']).toBe('.mcp.json · commit 1a2b3c4')
    expect(p['mcp.figma']).toBeUndefined()
    expect(p['figma.app']).toBe('rattaché au projet dans Jarvis')
    // Without the repo, the organisation proves nothing yet.
    expect(proofsOf(FITCOACH, { root: '/r', commit: '', repoUrl: '', steps: {}, tickets: {}, figma: [] })['project.org']).toBeUndefined()
  })

  it('one first ticket per part: lay its architecture, or design it', () => {
    const tickets = firstTicketsOf(FITCOACH)
    expect(tickets.map((x) => x.title)).toEqual([
      'Poser l’architecture de apps/landing (App Router, une section par dossier)',
      'Concevoir l’architecture de apps/mobile',
      'Poser l’architecture de services/api (NestJS)',
    ])
    expect(tickets[0].body).toMatch(/^# Poser l’architecture de apps\/landing/)
    expect(tickets[0].body).toContain('Simple pour une landing.')
    expect(tickets[1].body).toContain('« À concevoir »')
  })

  it('shows a command as a shell would read it', () => {
    expect(shown(['git', 'commit', '-m', 'Le squelette'])).toBe('git commit -m "Le squelette"')
  })
})
