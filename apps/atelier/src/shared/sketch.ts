/**
 * The project's map while it is set up (Theo, 2026-10-14): what its setup session declares with
 * `project_sketch`, as it learns it — the step of its workflow, the product, the stakes that
 * decide the technique, the parts and their stacks, the repo, what nobody knows yet. Free text
 * throughout: Jarvis draws it and decides nothing (the merge lives in src/mcp/server.mjs).
 */

export type SketchStake = { label: string; from: string; decided: string }
export type SketchPart = { name: string; role: string; stacks: string[]; decided: boolean }
/**
 * A line of the repo's tree. `planned`: the repo as it will be; `building` then `done` while the
 * skeleton is laid (scaffold) — the screen then shows the tree being built at its centre.
 */
export type SketchLine = { path: string; note: string; state: 'planned' | 'building' | 'done'; stack: string }

export type ProjectSketch = {
  /** the workflow the setup follows (`foundation`), and the path of the step it is at: the screen draws the flow's
   *  phases from them */
  flow: string
  step: string
  /** the steps the session passed, not applying to this project (no code to read, nothing to build): left out of the screen */
  passed: string[]
  /** the flow over, as the session declared it at its last step: the screen shows the end */
  done: boolean
  /** the last step done once per item (`each`): which, its items as the session listed them, the one at work */
  each: { step: string; items: string[]; at: string }
  product: { name: string; pitch: string; audience: string; source: string }
  stakes: SketchStake[]
  parts: SketchPart[]
  tree: SketchLine[]
  todo: string[]
  /**
   * Where the setup's branch goes once the person applies it (Theo, 2026-10-16: the session knew the
   * project's work lands on `dev`, the button went to `main`): the branch its pull request targets,
   * and why. Empty: the repository's default branch.
   */
  apply: { base: string; why: string }
}

export const EMPTY_SKETCH: ProjectSketch = {
  flow: '',
  step: '',
  passed: [],
  done: false,
  each: { step: '', items: [], at: '' },
  product: { name: '', pitch: '', audience: '', source: '' },
  stakes: [],
  parts: [],
  tree: [],
  todo: [],
  apply: { base: '', why: '' },
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '')
const list = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null) : []

/** The sketch as stored (JSON), never failing: what is missing or malformed reads as empty. */
export function sketchOf(json: string | null | undefined): ProjectSketch {
  let raw: Record<string, unknown> = {}
  try {
    raw = json ? (JSON.parse(json) as Record<string, unknown>) : {}
  } catch {
    raw = {}
  }
  const product = (typeof raw.product === 'object' && raw.product !== null ? raw.product : {}) as Record<string, unknown>
  return {
    // One workflow since 2026-11-05: a setup begun on one of the two it replaced goes on in it, its steps the same.
    flow: ['create-project', 'import-project'].includes(text(raw.flow)) ? 'foundation' : text(raw.flow),
    step: text(raw.step),
    passed: Array.isArray(raw.passed) ? raw.passed.filter((x): x is string => typeof x === 'string') : [],
    done: raw.done === true,
    each: (() => {
      const e = (typeof raw.each === 'object' && raw.each !== null ? raw.each : {}) as Record<string, unknown>
      return { step: text(e.step), items: Array.isArray(e.items) ? e.items.filter((x): x is string => typeof x === 'string') : [], at: text(e.at) }
    })(),
    product: { name: text(product.name), pitch: text(product.pitch), audience: text(product.audience), source: text(product.source) },
    stakes: list(raw.stakes).map((k) => ({ label: text(k.label), from: text(k.from), decided: text(k.decided) })),
    parts: list(raw.parts).map((p) => ({
      name: text(p.name),
      role: text(p.role),
      stacks: Array.isArray(p.stacks) ? p.stacks.filter((x): x is string => typeof x === 'string') : [],
      decided: p.decided === true,
    })),
    tree: list(raw.tree).map((l) => ({
      path: text(l.path),
      note: text(l.note),
      state: (['planned', 'building', 'done'].includes(text(l.state)) ? l.state : 'planned') as SketchLine['state'],
      stack: text(l.stack),
    })),
    todo: Array.isArray(raw.todo) ? raw.todo.filter((x): x is string => typeof x === 'string') : [],
    apply: (() => {
      const a = (typeof raw.apply === 'object' && raw.apply !== null ? raw.apply : {}) as Record<string, unknown>
      return { base: text(a.base).trim(), why: text(a.why) }
    })(),
  }
}

/** Whether the skeleton is being laid: a line of the tree is under way, or some laid and some not yet. */
export const skeletonLaying = (s: ProjectSketch): boolean =>
  s.tree.some((l) => l.state === 'building') || (s.tree.some((l) => l.state === 'done') && s.tree.some((l) => l.state === 'planned'))
