import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { t } from '../shared/i18n/index.js'
import { isFigmaLink } from '../shared/figma.js'
import { parseKey, type Decision } from '../shared/creation.js'
import {
  commitOf,
  firstTicketsOf,
  manifestOf,
  mcpServersOf,
  proofsOf,
  repoUrlOf,
  stepProof,
  workspaceOf,
  type PlanStep,
} from '../shared/creationPlan.js'
import {
  addFigmaFile,
  figmaAccountOfData,
  declareProject,
  markDecisionsCreated,
  putTicket,
  setScopeChoices,
  setSetupStep,
  setWorkflowChoice,
  writeBody,
} from './db.js'
import { detectedScopes, slugOf } from './projects.js'

/**
 * Creating the project for real (ticket 16): the main process runs the plan
 * you validated (shared/creationPlan.ts), step by step — the AI session takes
 * no part. A step that fails stops the run, and says so; what was done stays
 * listed. A run can resume at the step that failed.
 */

export type StepOutcome = { state: 'done' | 'failed' | 'skipped'; code: number | null; output: string }

/** Runs a program in a folder; never through a shell. */
export type Runner = (argv: string[], cwd: string) => Promise<{ code: number; output: string }>

export type RunDeps = {
  run: Runner
  /** the draft's decisions, read when a file is written */
  decisions: () => Decision[]
  /** Jarvis's side, once the disk is done: the project, then its first tickets; each returns its proof line */
  declare: (outputs: Record<string, StepOutcome>) => string
  tickets: () => string
  /** each step as it starts and ends */
  report: (position: number, r: { state: 'running' | StepOutcome['state']; code: number | null; output: string }) => void
}

/** The output kept for a step: its end, where the error is. */
const tail = (s: string): string => (s.length > 20000 ? `…${s.slice(-20000)}` : s)

/** The real runner: the user's environment, no input (a question would hang it), 15 minutes at most. */
export const spawnRunner: Runner = (argv, cwd) =>
  new Promise((resolve) => {
    let output = ''
    const p = spawn(argv[0], argv.slice(1), { cwd, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] })
    const timer = setTimeout(() => p.kill('SIGTERM'), 15 * 60 * 1000)
    const add = (b: Buffer): void => {
      output = tail(output + b.toString('utf8'))
    }
    p.stdout.on('data', add)
    p.stderr.on('data', add)
    p.on('error', (e) => {
      clearTimeout(timer)
      resolve({ code: 127, output: `${output}${e.message}\n` })
    })
    p.on('close', (code) => {
      clearTimeout(timer)
      resolve({ code: code ?? 1, output })
    })
  })

const readIf = (path: string): string | null => {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}

/** One step, on disk or through its command. */
async function runStep(step: PlanStep, root: string, deps: RunDeps, outputs: Record<string, StepOutcome>): Promise<StepOutcome> {
  const ok = (output: string): StepOutcome => ({ state: 'done', code: 0, output })
  switch (step.kind) {
    case 'folder': {
      // Never on top of something: an existing folder must be empty.
      if (existsSync(root) && readdirSync(root).length > 0)
        return { state: 'failed', code: 1, output: t('creation.run.notEmpty', { path: root }) }
      mkdirSync(root, { recursive: true })
      return ok(root)
    }
    case 'mkdir': {
      for (const p of step.paths) {
        mkdirSync(join(root, p), { recursive: true })
        if (step.keep && readdirSync(join(root, p)).length === 0) writeFileSync(join(root, p, '.gitkeep'), '')
      }
      return ok(step.paths.join('\n'))
    }
    case 'run': {
      const cwd = join(root, step.cwd)
      mkdirSync(cwd, { recursive: true })
      const r = await deps.run(step.argv, cwd)
      return { state: r.code === 0 ? 'done' : 'failed', code: r.code, output: r.output }
    }
    case 'workspace': {
      // A scaffold's own pnpm-workspace.yaml would make its app a workspace of its own.
      const nested: string[] = []
      for (const p of step.paths) {
        const file = join(root, p, 'pnpm-workspace.yaml')
        const text = readIf(file)
        if (text !== null) {
          nested.push(text)
          rmSync(file)
        }
      }
      const written: string[] = []
      if (!existsSync(join(root, 'package.json'))) {
        const name = deps.decisions().find((x) => x.key === 'project.name')?.value ?? ''
        writeFileSync(join(root, 'package.json'), `${JSON.stringify({ name, private: true }, null, 2)}\n`)
        written.push('package.json')
      }
      writeFileSync(join(root, 'pnpm-workspace.yaml'), workspaceOf(step.paths, nested))
      written.push('pnpm-workspace.yaml')
      const ignore = readIf(join(root, '.gitignore')) ?? ''
      if (!/^\/?node_modules\/?$/m.test(ignore)) {
        writeFileSync(join(root, '.gitignore'), `${ignore}${ignore && !ignore.endsWith('\n') ? '\n' : ''}node_modules/\n`)
        written.push('.gitignore')
      }
      return ok(written.join('\n'))
    }
    case 'manifest': {
      // What a scaffold left in a part's own AGENTS.md is folded into the one manifest.
      const nested: Record<string, string> = {}
      for (const p of step.paths) {
        const text = readIf(join(root, p, 'AGENTS.md'))
        if (text === null) continue
        nested[p] = text
        if (p !== '.') {
          rmSync(join(root, p, 'AGENTS.md'))
          const claude = readIf(join(root, p, 'CLAUDE.md'))
          if (claude !== null && claude.trim() === '@AGENTS.md') rmSync(join(root, p, 'CLAUDE.md'))
        }
      }
      writeFileSync(join(root, 'AGENTS.md'), manifestOf(deps.decisions(), nested))
      // Claude Code reads CLAUDE.md: it points at the manifest.
      const claude = readIf(join(root, 'CLAUDE.md'))
      if (claude === null) writeFileSync(join(root, 'CLAUDE.md'), '@AGENTS.md\n')
      else if (!claude.includes('@AGENTS.md')) writeFileSync(join(root, 'CLAUDE.md'), `@AGENTS.md\n\n${claude}`)
      return ok(['AGENTS.md', 'CLAUDE.md', ...Object.keys(nested).map((p) => `${p}/AGENTS.md → AGENTS.md`)].join('\n'))
    }
    case 'mcp': {
      const text = `${JSON.stringify({ mcpServers: mcpServersOf(deps.decisions()) }, null, 2)}\n`
      writeFileSync(join(root, '.mcp.json'), text)
      return ok(text)
    }
    case 'declare':
      return ok(deps.declare(outputs))
    case 'tickets':
      return ok(deps.tickets())
  }
}

/**
 * Run the steps from `from` (0, or the step that failed). Returns where it
 * stopped: null when every step went through.
 */
export async function execute(steps: PlanStep[], root: string, from: number, deps: RunDeps, previous: Record<string, StepOutcome> = {}): Promise<{ failed: number | null }> {
  const outputs: Record<string, StepOutcome> = { ...previous }
  for (let i = from; i < steps.length; i++) {
    const step = steps[i]
    if (step.skipped) {
      deps.report(i, { state: 'skipped', code: null, output: '' })
      continue
    }
    deps.report(i, { state: 'running', code: null, output: '' })
    let r: StepOutcome
    try {
      r = await runStep(step, root, deps, outputs)
    } catch (e) {
      r = { state: 'failed', code: null, output: e instanceof Error ? e.message : String(e) }
    }
    outputs[step.id] = r
    deps.report(i, r)
    if (r.state === 'failed') return { failed: i }
  }
  return { failed: null }
}

/**
 * Jarvis's side of a created project, like an import: declared, its
 * sub-projects (the parts, as the detection sees them now), its workflow, its
 * Figma files; its set-up resumes at the sheet. Then the decisions pass
 * « créées », each with its proof.
 */
export function declareCreated(
  creationId: number,
  root: string,
  decisions: Decision[],
  steps: PlanStep[],
  outputs: Record<string, StepOutcome>,
  workflowNames: string[],
): string {
  const value = (key: string): string => decisions.find((x) => x.key === key)?.value.trim() ?? ''
  const slug = slugOf(root)
  declareProject(root, slug, value('project.name') || slug)

  const parts = decisions.filter((x) => parseKey(x.key)?.kind === 'part').map((x) => x.value)
  const detected = detectedScopes(root)
  setScopeChoices(root, [
    ...detected.map((s) => ({ path: s.path, kept: parts.includes(s.path), kind: s.kind, added: false })),
    ...parts.filter((p) => !detected.some((s) => s.path === p)).map((p) => ({ path: p, kept: true, kind: 'app' as const, added: true })),
  ])
  const workflow = value('project.workflow')
  if (workflow && workflowNames.includes(workflow)) setWorkflowChoice(root, { enabled: [workflow], byDefault: workflow })
  const figma: string[] = []
  for (const f of decisions.filter((x) => parseKey(x.key)?.kind === 'figma' && x.key !== 'figma.none' && isFigmaLink(x.value))) {
    addFigmaFile(root, f.label, f.value, figmaAccountOfData(f.data))
    figma.push(f.key)
  }
  setSetupStep(root, 'sheets')

  const byId = Object.fromEntries(steps.map((s) => [s.id, s]))
  const stepProofs: Record<string, string> = {}
  for (const [id, r] of Object.entries(outputs))
    if (id.startsWith('part:') && r.state === 'done' && byId[id]) stepProofs[id] = stepProof(byId[id].command, r.code ?? 0)
  markDecisionsCreated(
    creationId,
    proofsOf(decisions, {
      root,
      commit: commitOf(outputs['commit']?.output ?? ''),
      repoUrl: outputs['github']?.state === 'done' ? repoUrlOf(outputs['github'].output) || `https://github.com/${slug}` : '',
      steps: stepProofs,
      // Proved by their first ticket, made next.
      tickets: {},
      figma,
    }),
  )
  return t('creation.proof.declared', { slug })
}

/**
 * A first ticket per part, ready to launch; each architecture decision is
 * proved by its ticket. Returns the proof line.
 */
export function createFirstTickets(creationId: number, root: string, decisions: Decision[]): string {
  const slug = slugOf(root)
  const base = Date.now().toString(36)
  const tickets = firstTicketsOf(decisions)
  const proofs: Record<string, string> = {}
  tickets.forEach((x, i) => {
    const id = `t${base}${i}`
    putTicket({ id, project: root, slug, type: 'feature', title: x.title, phase: 'ready' })
    writeBody(id, x.body, x.title)
    proofs[`part.${x.part}.architecture`] = t('creation.proof.ticket', { title: x.title })
  })
  markDecisionsCreated(creationId, proofs)
  return t('creation.proof.tickets', { count: tickets.length })
}
