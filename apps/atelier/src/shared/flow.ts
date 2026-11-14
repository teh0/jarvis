/**
 * A workflow as a tree of steps (docs/manifeste-des-workflows.md): everything is a step, a step can
 * hold steps. Read from a skill's `flow.yaml`, never guessed from its text; described, never run.
 * `by` is always an agent of `agents/` (or `human`, `jarvis`), `uses` always skills of `skills/`.
 */
import { parse } from 'yaml'

/** The seven keys, and no more: a new one must explain itself in one sentence and answer a real case. */
export const FLOW_KEYS = ['title', 'steps', 'by', 'uses', 'next', 'each', 'when', 'command'] as const
/** Who does a step when it isn't an agent. */
export const ACTORS = ['human', 'jarvis'] as const

export type Step = {
  id: string
  title: string
  by?: string
  uses: string[]
  /** Where it goes after: one step, or one per outcome when it is a choice. */
  next: { label: string; to: string }[]
  each?: string
  when?: string
  /** Its own steps, in the file's order: a composed step. */
  steps: Step[]
  /** A top step only: its workflow is launched by its command even where another plugs it in (`command: true`). */
  command?: boolean
  /** The workflow its steps come from, when `steps` names another skill's `flow.yaml`. */
  flow?: string
}

/** A skill's `flow.yaml`: one top step, its id the workflow's name. Other skills' flows are resolved by `load`. */
export function parseFlow(text: string, load: (skill: string) => string | null = () => null, seen: string[] = []): Step {
  const doc = parse(text) as Record<string, unknown>
  const [id, body] = Object.entries(doc ?? {})[0] ?? []
  if (!id || !body || typeof body !== 'object') throw new Error('a flow.yaml holds one top step')
  return step(id, body as Record<string, unknown>, load, seen)
}

function step(id: string, raw: Record<string, unknown>, load: (skill: string) => string | null, seen: string[]): Step {
  const out: Step = {
    id,
    title: typeof raw.title === 'string' ? raw.title : id,
    by: typeof raw.by === 'string' ? raw.by : undefined,
    uses: Array.isArray(raw.uses) ? raw.uses.map(String) : [],
    next: nextOf(raw.next),
    each: typeof raw.each === 'string' ? raw.each : undefined,
    when: typeof raw.when === 'string' ? raw.when : undefined,
    ...(raw.command === true && { command: true }),
    steps: [],
  }
  if (typeof raw.steps === 'string') {
    // Another workflow, plugged in whole: its steps are drawn here, its file stays the one source.
    out.flow = raw.steps
    const text = seen.includes(raw.steps) ? null : load(raw.steps)
    if (text) out.steps = parseFlow(text, load, [...seen, raw.steps]).steps
  } else if (raw.steps && typeof raw.steps === 'object') {
    out.steps = Object.entries(raw.steps as Record<string, unknown>).map(([k, v]) => step(k, (v ?? {}) as Record<string, unknown>, load, seen))
  }
  return out
}

function nextOf(raw: unknown): Step['next'] {
  if (typeof raw === 'string') return [{ label: '', to: raw }]
  if (raw && typeof raw === 'object') return Object.entries(raw as Record<string, unknown>).map(([label, to]) => ({ label, to: String(to) }))
  return []
}

/** What's wrong in a flow file, in words: unknown keys, agents or skills, a `next` that leads nowhere. */
export function checkFlow(text: string, agents: string[], skills: string[], flows: string[]): string[] {
  const problems: string[] = []
  const doc = parse(text) as Record<string, unknown>
  const visit = (id: string, raw: Record<string, unknown>, siblings: string[]): void => {
    for (const k of Object.keys(raw)) if (!(FLOW_KEYS as readonly string[]).includes(k)) problems.push(`${id}: unknown key « ${k} »`)
    if (typeof raw.by === 'string' && !(ACTORS as readonly string[]).includes(raw.by) && !agents.includes(raw.by))
      problems.push(`${id}: by « ${raw.by} » is neither human, jarvis nor an agent`)
    if (Array.isArray(raw.uses)) for (const s of raw.uses) if (!skills.includes(String(s))) problems.push(`${id}: uses « ${s} », no such skill`)
    for (const n of nextOf(raw.next)) if (!siblings.includes(n.to)) problems.push(`${id}: next « ${n.to} » is no step beside it`)
    if (typeof raw.steps === 'string' && !flows.includes(raw.steps)) problems.push(`${id}: steps « ${raw.steps} », no such flow.yaml`)
    if (raw.steps && typeof raw.steps === 'object') {
      const kids = raw.steps as Record<string, unknown>
      for (const [k, v] of Object.entries(kids)) visit(k, (v ?? {}) as Record<string, unknown>, Object.keys(kids))
    }
  }
  const entries = Object.entries(doc ?? {})
  if (entries.length !== 1) problems.push('a flow.yaml holds one top step')
  for (const [k, v] of entries) visit(k, (v ?? {}) as Record<string, unknown>, [k])
  return problems
}

/** An agent, as its file says: what Jarvis's skills page shows of who does a step. */
export type AgentFacts = { name: string; description: string; model?: string; skills: string[]; text: string }
/** Jarvis's workflows (every skill with a `flow.yaml`, each one's top step), its agents and its skills: the skills page's whole map. */
export type Workflows = { flows: Step[]; agents: AgentFacts[]; skills: { name: string; description: string }[] }

/** A step's place in the tree: its ids from the root, e.g. ['brain', 'mission', 'ticket', 'review']. */
export type StepPath = string[]

/** Every step of the tree with its path, depth first, in the files' order. */
export function walkSteps(root: Step): { step: Step; path: StepPath }[] {
  const out: { step: Step; path: StepPath }[] = []
  const go = (s: Step, path: StepPath): void => {
    out.push({ step: s, path })
    for (const c of s.steps) go(c, [...path, c.id])
  }
  go(root, [root.id])
  return out
}

/** Where each agent (`by`) and each skill (`uses`) serves: the steps that name it. Derived from the flows, never kept. */
export function usages(roots: Step[]): { agents: Map<string, StepPath[]>; skills: Map<string, StepPath[]> } {
  const agents = new Map<string, StepPath[]>()
  const skills = new Map<string, StepPath[]>()
  const add = (m: Map<string, StepPath[]>, k: string, p: StepPath): void => void m.set(k, [...(m.get(k) ?? []), p])
  for (const { step, path } of roots.flatMap(walkSteps)) {
    if (step.by && !(ACTORS as readonly string[]).includes(step.by)) add(agents, step.by, path)
    for (const s of step.uses) add(skills, s, path)
  }
  return { agents, skills }
}

/**
 * The bricks: workflows plugged whole into at least two others (`steps: <name>`), each with the workflows that
 * plug it in directly — a brick's own bricks are its business, not the workflow above it.
 */
export function bricks(flows: Step[]): Map<string, string[]> {
  const plugs = new Map<string, string[]>()
  const visit = (owner: string, s: Step): void => {
    for (const c of s.steps) {
      if (c.flow) {
        if (!(plugs.get(c.flow) ?? []).includes(owner)) plugs.set(c.flow, [...(plugs.get(c.flow) ?? []), owner])
      } else visit(owner, c)
    }
  }
  for (const f of flows) visit(f.id, f)
  return new Map([...plugs].filter(([, by]) => by.length > 1))
}

/** A workflow the person launches from the chat, by its command (`@mission`): its name, its title, when it's for. */
export type FlowCommand = { name: string; title: string; description: string }

/**
 * The workflows one launches by a command (Theo, 2026-11-04: brain suggests them, the person types them): every
 * workflow at the top — written as a skill, plugged into no other, or saying `command: true` (an app's analysis: alone,
 * or inside @copycat) —, read from the files, never a list kept by hand.
 */
export function flowCommands(w: Workflows): FlowCommand[] {
  const plugged = new Set(w.flows.flatMap((f) => walkSteps(f).map(({ step }) => step.flow).filter((x): x is string => !!x)))
  return w.flows
    .filter((f) => !plugged.has(f.id) || f.command)
    .flatMap((f) => {
      const skill = w.skills.find((s) => s.name === f.id)
      return skill ? [{ name: f.id, title: f.title, description: skill.description }] : []
    })
}

/** The command a message starts with (`@mission` and what follows), if it names one of `names`; else null. */
export function commandOf(text: string, names: readonly string[]): { name: string; rest: string } | null {
  const m = /^@([a-z][a-z-]*)(?:\s+([\s\S]*))?$/.exec(text.trim())
  return m && names.includes(m[1]) ? { name: m[1], rest: (m[2] ?? '').trim() } : null
}
