/**
 * The project's map while it is set up (Theo, 2026-10-14): what its setup session declares with
 * `project_sketch`, as it learns it — the chapters of the interview, the product, the stakes that
 * decide the technique, the parts and their stacks, the repo, what nobody knows yet. Free text
 * throughout: Jarvis draws it and decides nothing (the merge lives in src/mcp/server.mjs).
 */

export type SketchChapter = { name: string; state: 'pending' | 'active' | 'done' | 'skipped'; note: string }
export type SketchStake = { label: string; from: string; decided: string }
/**
 * A box of a chapter's checklist: a heading of its piece's template (Theo, 2026-10-16: the same boxes
 * on every run, a question only for one the repo doesn't fill). `read` from the repo, `answered` by
 * the person, `todo` when nobody knows, `open` until then.
 */
export type SketchBox = { chapter: string; label: string; state: 'open' | 'read' | 'answered' | 'todo'; value: string; from: string }
export type SketchPart = { name: string; role: string; stacks: string[]; decided: boolean }
/**
 * A line of the repo's tree. `planned`: the repo as it will be; `building` then `done` while the
 * skeleton is laid (scaffold) — the screen then shows the tree being built at its centre.
 */
export type SketchLine = { path: string; note: string; state: 'planned' | 'building' | 'done'; stack: string }

export type ProjectSketch = {
  /** the workflow the setup follows (`create-project`, `import-project`), and the path of the step it is at: the
   *  screen draws the flow's phases from them; a revision declares chapters instead */
  flow: string
  step: string
  /** the flow over, as the session declared it at its last step: the screen shows the end */
  done: boolean
  /** the last step done once per item (`each`): which, its items as the session listed them, the one at work */
  each: { step: string; items: string[]; at: string }
  chapters: SketchChapter[]
  boxes: SketchBox[]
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
  /** each chapter declared done, and whether its piece is committed: Jarvis's check, not the session's word */
  proven?: Record<string, boolean>
}

export const EMPTY_SKETCH: ProjectSketch = {
  flow: '',
  step: '',
  done: false,
  each: { step: '', items: [], at: '' },
  chapters: [],
  boxes: [],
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
  const states = ['pending', 'active', 'done', 'skipped']
  return {
    flow: text(raw.flow),
    step: text(raw.step),
    done: raw.done === true,
    each: (() => {
      const e = (typeof raw.each === 'object' && raw.each !== null ? raw.each : {}) as Record<string, unknown>
      return { step: text(e.step), items: Array.isArray(e.items) ? e.items.filter((x): x is string => typeof x === 'string') : [], at: text(e.at) }
    })(),
    chapters: list(raw.chapters).map((c) => ({
      name: text(c.name),
      state: (states.includes(text(c.state)) ? c.state : 'pending') as SketchChapter['state'],
      note: text(c.note),
    })),
    boxes: list(raw.boxes).map((b) => ({
      chapter: text(b.chapter),
      label: text(b.label),
      state: (['open', 'read', 'answered', 'todo'].includes(text(b.state)) ? b.state : 'open') as SketchBox['state'],
      value: text(b.value),
      from: text(b.from),
    })),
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
