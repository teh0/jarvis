// The renderer's import graph from its entry point: which files the app reaches, and which exports nobody imports.
// Taken from the hygiene audit's scripts (.scratch/hygiene/graph.mjs and sym.mjs).
import type { Source } from './measure'

export const RENDERER = 'apps/atelier/src/renderer/src/'
const ENTRY = `${RENDERER}main.tsx`
// The clause stops at a statement's marks (`(`, `=`, `;`): a lazy match must not run from an `export function` to the
// `from` of a later re-export.
const IMPORT = /(?:import|export)\s+(?:type\s+)?([^;()=]*?)\s*from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g
const isTest = (path: string): boolean => /\.test\.tsx?$/.test(path)
const isCode = (path: string): boolean => /\.tsx?$/.test(path) && !path.endsWith('.d.ts')

/** A specifier as the renderer's bundler resolves it (aliases of tsconfig.web.json); null for a package. */
function resolve(from: string, spec: string, known: Set<string>): string | null {
  spec = spec.replace(/\?.*$/, '')
  let base: string
  if (spec.startsWith('@/')) base = RENDERER + spec.slice(2)
  else if (spec === 'cn') base = `${RENDERER}lib/cn`
  else if (spec.startsWith('.')) {
    const parts = from.split('/').slice(0, -1)
    for (const p of spec.split('/')) p === '..' ? parts.pop() : p !== '.' && parts.push(p)
    base = parts.join('/')
  } else return null
  for (const ext of ['', '.tsx', '.ts', '/index.tsx', '/index.ts']) if (known.has(base + ext)) return base + ext
  return null
}

type Edge = { to: string; names: Set<string> }

/** What each file imports, and by which names ('*' for a namespace or a bare import, 'default'). */
function edgesOf(sources: Source[]): Map<string, Edge[]> {
  const known = new Set(sources.map((s) => s.path))
  const edges = new Map<string, Edge[]>()
  for (const s of sources) {
    if (!s.path.startsWith(RENDERER) || !isCode(s.path)) continue
    const list: Edge[] = []
    for (const m of s.text.matchAll(IMPORT)) {
      const to = resolve(s.path, m[2] ?? m[3] ?? m[4], known)
      if (!to) continue
      const names = new Set<string>()
      const clause = m[1] ?? ''
      if (m[3] || m[4] || clause.includes('*')) names.add('*')
      else {
        if (/^[A-Za-z_$][\w$]*\s*(,|$)/.test(clause)) names.add('default')
        const braces = /\{([\s\S]*)\}/.exec(clause)
        for (const n of braces?.[1].split(',') ?? []) {
          const name = n.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim()
          if (name) names.add(name)
        }
      }
      list.push({ to, names })
    }
    edges.set(s.path, list)
  }
  return edges
}

function reached(sources: Source[], edges: Map<string, Edge[]>): Set<string> {
  const seen = new Set<string>()
  const queue = sources.some((s) => s.path === ENTRY) ? [ENTRY] : []
  while (queue.length) {
    const f = queue.pop() as string
    if (seen.has(f)) continue
    seen.add(f)
    for (const e of edges.get(f) ?? []) queue.push(e.to)
  }
  return seen
}

/** The renderer's code files the entry point no longer reaches (tests and type declarations aside). */
export function unreachableFiles(sources: Source[]): string[] {
  const seen = reached(sources, edgesOf(sources))
  return sources.filter((s) => s.path.startsWith(RENDERER) && isCode(s.path) && !isTest(s.path) && !seen.has(s.path)).map((s) => s.path)
}

/**
 * Exports of reached renderer files that no reached file imports and their own file does not use: `file: name`.
 * shared/ is left out: the main process imports it too.
 */
export function deadExports(sources: Source[]): string[] {
  const edges = edgesOf(sources)
  const seen = reached(sources, edges)
  const used = new Map<string, Set<string>>()
  for (const f of seen) {
    if (isTest(f)) continue
    for (const e of edges.get(f) ?? []) {
      const set = used.get(e.to) ?? new Set<string>()
      e.names.forEach((n) => set.add(n))
      used.set(e.to, set)
    }
  }
  const dead: string[] = []
  for (const s of sources) {
    if (!seen.has(s.path) || !s.path.startsWith(RENDERER) || s.path === ENTRY || isTest(s.path) || !isCode(s.path)) continue
    const names = used.get(s.path) ?? new Set<string>()
    if (names.has('*')) continue
    for (const m of s.text.matchAll(/^export\s+(default\s+)?(?:async\s+)?(?:function|const|let|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/gm)) {
      const name = m[2]
      if (m[1] ? names.has('default') : names.has(name)) continue
      if ((s.text.match(new RegExp(`\\b${name.replace(/\$/g, '\\$')}\\b`, 'g')) ?? []).length > 1) continue
      dead.push(`${s.path}: ${name}`)
    }
  }
  return dead
}
