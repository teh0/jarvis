/**
 * The project's map while it is set up (Theo, 2026-10-14): what its setup session declares with
 * `project_sketch`, as it learns it — the chapters of the interview, the product, the stakes that
 * decide the technique, the parts and their stacks, the repo, what nobody knows yet. Free text
 * throughout: Jarvis draws it and decides nothing (the merge lives in src/mcp/server.mjs).
 */

export type SketchChapter = { name: string; state: 'pending' | 'active' | 'done' | 'skipped'; note: string }
export type SketchStake = { label: string; from: string; decided: string }
export type SketchPart = { name: string; role: string; stacks: string[]; decided: boolean }
export type SketchLine = { path: string; note: string }

export type ProjectSketch = {
  chapters: SketchChapter[]
  product: { name: string; pitch: string; audience: string; source: string }
  stakes: SketchStake[]
  parts: SketchPart[]
  tree: SketchLine[]
  todo: string[]
}

export const EMPTY_SKETCH: ProjectSketch = {
  chapters: [],
  product: { name: '', pitch: '', audience: '', source: '' },
  stakes: [],
  parts: [],
  tree: [],
  todo: [],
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
    chapters: list(raw.chapters).map((c) => ({
      name: text(c.name),
      state: (states.includes(text(c.state)) ? c.state : 'pending') as SketchChapter['state'],
      note: text(c.note),
    })),
    product: { name: text(product.name), pitch: text(product.pitch), audience: text(product.audience), source: text(product.source) },
    stakes: list(raw.stakes).map((k) => ({ label: text(k.label), from: text(k.from), decided: text(k.decided) })),
    parts: list(raw.parts).map((p) => ({
      name: text(p.name),
      role: text(p.role),
      stacks: Array.isArray(p.stacks) ? p.stacks.filter((x): x is string => typeof x === 'string') : [],
      decided: p.decided === true,
    })),
    tree: list(raw.tree).map((l) => ({ path: text(l.path), note: text(l.note) })),
    todo: Array.isArray(raw.todo) ? raw.todo.filter((x): x is string => typeof x === 'string') : [],
  }
}

/** Whether the session declared anything yet: before that, the map shows where it will draw. */
export const sketchStarted = (s: ProjectSketch): boolean =>
  s.chapters.length > 0 || s.product.name !== '' || s.stakes.length > 0 || s.parts.length > 0
