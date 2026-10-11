import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Decision } from '../shared/creation.js'
import { planOf } from '../shared/creationPlan.js'
import { createFirstTickets, declareCreated, execute, type Runner, type RunDeps, type StepOutcome } from './creationRun.js'
import { creationDecisions, declaredProjects, figmaFiles, localTickets, open, openCreation, dbPath, scopeChoices, setupOf, workflowChoice } from './db.js'

/**
 * The run, in a temporary folder, with the commands SIMULATED: no flutter, no
 * nest, no create-next-app, no gh. Each fake leaves what the real one leaves
 * (Next.js 16: its own AGENTS.md and pnpm-workspace.yaml).
 */

const d = (key: string, value: string, more: Partial<Decision> = {}): Decision => ({
  key, label: '', value, why: '', state: 'proposed', by: 'ai', position: 0, updated_at: '', data: '', proof: '', ...more,
})

const decisionsFor = (location: string): Decision[] => [
  d('project.name', 'fitcoach'),
  d('project.location', location),
  d('project.org', 'Les-Ignobles'),
  d('project.workflow', 'superpowers'),
  d('part.landing', 'apps/landing', { label: 'Landing', position: 1 }),
  d('part.mobile', 'apps/mobile', { label: 'App mobile', position: 2 }),
  d('part.landing.stack', 'Next.js', { position: 3 }),
  d('part.landing.architecture', 'App Router', { position: 4 }),
  d('part.mobile.stack', 'Flutter', { position: 5 }),
  d('part.mobile.architecture', 'À concevoir', { position: 6 }),
  d('manifest.product', 'Une app de coaching.', { position: 7 }),
  d('mcp.stripe', 'stripe', { position: 8, data: JSON.stringify({ vars: ['STRIPE_SECRET_KEY'], config: { type: 'http', url: 'https://mcp.stripe.com' } }) }),
  d('figma.app', 'https://www.figma.com/design/abc123/Fitcoach-App', { label: 'Fitcoach App', position: 9 }),
]

/** What each fake command leaves on disk, and the calls it saw. */
function fakeRunner(fail: (argv: string[]) => boolean = () => false): { run: Runner; calls: string[][] } {
  const calls: string[][] = []
  const run: Runner = async (argv, cwd) => {
    calls.push(argv)
    if (fail(argv)) return { code: 1, output: 'boom\n' }
    const [bin, ...args] = argv
    if (bin === 'git' && args[0] === 'init') mkdirSync(join(cwd, '.git'), { recursive: true })
    if (args.includes('create-next-app@16')) {
      const dir = join(cwd, args[args.indexOf('create-next-app@16') + 1])
      mkdirSync(join(dir, 'src/app'), { recursive: true })
      writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'landing', dependencies: { next: '16.4.0' } }))
      writeFileSync(join(dir, 'AGENTS.md'), '# Next.js\n\nThis is NOT the Next.js you know.\n')
      writeFileSync(join(dir, 'CLAUDE.md'), '@AGENTS.md\n')
      writeFileSync(join(dir, 'pnpm-workspace.yaml'), 'ignoredBuiltDependencies:\n  - sharp\n')
    }
    if (bin === 'flutter') {
      const dir = join(cwd, args.at(-1)!)
      mkdirSync(join(dir, 'lib'), { recursive: true })
      writeFileSync(join(dir, 'pubspec.yaml'), 'name: mobile\ndependencies:\n  flutter:\n    sdk: flutter\n')
    }
    if (bin === 'git' && args[0] === 'commit') return { code: 0, output: '[main (root-commit) 1a2b3c4] Squelette\n' }
    if (bin === 'gh') return { code: 0, output: 'https://github.com/Les-Ignobles/fitcoach\n' }
    return { code: 0, output: '' }
  }
  return { run, calls }
}

let base = ''
beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), 'jarvis-creation-'))
  process.env['ATELIER_BASE'] = ':memory:'
})
afterEach(() => {
  delete process.env['ATELIER_BASE']
})

/** A draft in the database, as the creation session would have written it. */
function draftOf(decisions: Decision[]): number {
  const c = openCreation()
  const row = open(dbPath()).prepare(
    `insert or replace into creation_decision (creation, key, label, value, why, state, by, position, updated_at, data)
     values (?, ?, ?, ?, ?, ?, ?, ?, '', ?)`,
  )
  for (const x of decisions) row.run(c.id, x.key, x.label, x.value, x.why, x.state, x.by, x.position, x.data)
  return c.id
}

function depsFor(id: number, root: string, run: Runner, steps: ReturnType<typeof planOf>['steps'], reports: [number, string][]): RunDeps {
  return {
    run,
    decisions: () => creationDecisions(id),
    declare: (outputs: Record<string, StepOutcome>) => declareCreated(id, root, creationDecisions(id), steps, outputs, ['superpowers']),
    tickets: () => createFirstTickets(id, root, creationDecisions(id)),
    report: (i, r) => reports.push([i, r.state]),
  }
}

describe('creating the project', () => {
  it('runs every step, writes the manifest and .mcp.json, and declares the project in Jarvis', async () => {
    const root = join(base, 'fitcoach')
    const decisions = decisionsFor(root)
    const id = draftOf(decisions)
    const plan = planOf(decisions, { github: true })
    const { run, calls } = fakeRunner()
    const reports: [number, string][] = []

    const r = await execute(plan.steps, root, 0, depsFor(id, root, run, plan.steps, reports))

    expect(r.failed).toBeNull()
    expect(calls.map((c) => c[0])).toEqual(['git', 'npx', 'flutter', 'pnpm', 'git', 'git', 'gh'])
    expect(reports.filter(([, s]) => s === 'done')).toHaveLength(plan.steps.length)
    // One workspace at the root; Next's own folded in and removed.
    expect(existsSync(join(root, 'apps/landing/pnpm-workspace.yaml'))).toBe(false)
    expect(readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8')).toBe('packages:\n  - apps/landing\nignoredBuiltDependencies:\n  - sharp\n')
    expect(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))).toEqual({ name: 'fitcoach', private: true })
    expect(readFileSync(join(root, '.gitignore'), 'utf8')).toBe('node_modules/\n')
    // One manifest, at the root; Claude Code reads it through CLAUDE.md.
    const manifest = readFileSync(join(root, 'AGENTS.md'), 'utf8')
    expect(manifest).toContain('## Produit\n\nUne app de coaching.')
    expect(manifest).toContain('This is NOT the Next.js you know.')
    expect(existsSync(join(root, 'apps/landing/AGENTS.md'))).toBe(false)
    expect(existsSync(join(root, 'apps/landing/CLAUDE.md'))).toBe(false)
    expect(readFileSync(join(root, 'CLAUDE.md'), 'utf8')).toBe('@AGENTS.md\n')
    expect(JSON.parse(readFileSync(join(root, '.mcp.json'), 'utf8'))).toEqual({ mcpServers: { stripe: { type: 'http', url: 'https://mcp.stripe.com' } } })

    // In Jarvis, like an import: the project, its parts, its workflow, its Figma file; the sheet is left.
    expect(declaredProjects().filter((p) => p.path === root)).toEqual([expect.objectContaining({ name: 'fitcoach' })])
    expect(scopeChoices(root).filter((c) => c.kept).map((c) => c.path).sort()).toEqual(['apps/landing', 'apps/mobile'])
    expect(workflowChoice(root)).toEqual({ enabled: ['superpowers'], byDefault: 'superpowers' })
    expect(figmaFiles(root).map((f) => f.name)).toEqual(['Fitcoach App'])
    expect(setupOf(root)).toEqual({ step: 'sheets', finished: false })
    // A first ticket per part.
    expect(localTickets().filter((x) => x.project === root).map((x) => x.title).sort()).toEqual([
      'Concevoir l’architecture de apps/mobile',
      'Poser l’architecture de apps/landing (App Router)',
    ])
    // The decisions are created, with their proof.
    const after = Object.fromEntries(creationDecisions(id).map((x) => [x.key, x]))
    expect(after['project.org']).toMatchObject({ state: 'created', proof: 'https://github.com/Les-Ignobles/fitcoach' })
    expect(after['part.mobile.stack'].proof).toMatch(/^flutter create .* → 0$/)
    expect(after['part.mobile.architecture'].proof).toBe('ticket « Concevoir l’architecture de apps/mobile »')
    expect(after['manifest.product'].proof).toBe('AGENTS.md · commit 1a2b3c4')
  })

  it('stops at the step that fails, says so, and leaves what was done listed', async () => {
    const root = join(base, 'fitcoach')
    const decisions = decisionsFor(root)
    const id = draftOf(decisions)
    const plan = planOf(decisions, { github: true })
    const { run, calls } = fakeRunner((argv) => argv[0] === 'flutter')
    const reports: [number, string][] = []

    const r = await execute(plan.steps, root, 0, depsFor(id, root, run, plan.steps, reports))

    const at = plan.steps.findIndex((s) => s.id === 'part:mobile')
    expect(r.failed).toBe(at)
    expect(reports.at(-1)).toEqual([at, 'failed'])
    expect(calls.some((c) => c[0] === 'gh')).toBe(false)
    expect(declaredProjects().some((p) => p.path === root)).toBe(false)
    // What ran before stays on disk.
    expect(existsSync(join(root, 'apps/landing/package.json'))).toBe(true)

    // Resuming at the failed step goes to the end.
    const again = fakeRunner()
    const r2 = await execute(plan.steps, root, at, depsFor(id, root, again.run, plan.steps, []))
    expect(r2.failed).toBeNull()
    expect(again.calls[0][0]).toBe('flutter')
  })

  it('skips the GitHub step when you unchecked it: nothing is pushed', async () => {
    const root = join(base, 'fitcoach')
    const decisions = decisionsFor(root)
    const id = draftOf(decisions)
    const plan = planOf(decisions, { github: false })
    const { run, calls } = fakeRunner()
    const reports: [number, string][] = []

    expect((await execute(plan.steps, root, 0, depsFor(id, root, run, plan.steps, reports))).failed).toBeNull()

    expect(calls.some((c) => c[0] === 'gh')).toBe(false)
    expect(reports).toContainEqual([plan.steps.findIndex((s) => s.id === 'github'), 'skipped'])
    // No repo: the organisation is not proved.
    expect(creationDecisions(id).find((x) => x.key === 'project.org')?.state).toBe('proposed')
  })

  it('never creates on top of a folder that holds something', async () => {
    const root = join(base, 'taken')
    mkdirSync(root)
    writeFileSync(join(root, 'notes.txt'), 'à moi')
    const decisions = decisionsFor(root)
    const id = draftOf(decisions)
    const plan = planOf(decisions, { github: true })
    const { run, calls } = fakeRunner()
    const reports: [number, string][] = []

    expect((await execute(plan.steps, root, 0, depsFor(id, root, run, plan.steps, reports))).failed).toBe(0)
    expect(calls).toEqual([])
  })
})
