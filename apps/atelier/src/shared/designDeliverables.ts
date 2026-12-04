/**
 * A project's design deliverables (docs/design/canvas.md): the registry `skills/design/deliverables.yaml` declares
 * them — phases in order, each deliverable its folder in `.jarvis/design/` —, and the Design page draws its index from
 * it: each deliverable, done or not, its state, a picture of it. The registry declares, the screen draws: no list of
 * deliverables in the code. Pure: main reads the folder, git and the registry, this reads the facts.
 */

import { parse } from 'yaml'
import { defaultSize, kindOf, stampOf, type AssetFile, type CanvasFrame, type CanvasScope, type Skip } from './canvas.js'

export type Deliverable = {
  id: string
  /** said on screen, in French */
  name: string
  /** from `.jarvis/design/`: a folder ends with `/`, else a file */
  paths: string[]
  support: string
  skill: string
  /** what it is, for the AI */
  what: string
  /** the small picture the index draws of it while it is to do (its `art`), empty for a page */
  art: string
  /** what the project moves past it by, once it is done (its `stale`): none, it never goes stale */
  stale: StaleRule[]
}
export type Phase = { id: string; name: string; deliverables: Deliverable[] }

/** The two groups beside the phases: the written decisions at the folder's root, what no deliverable holds. */
export const NOTES = 'notes'
export const OTHERS = 'others'

/**
 * `todo`: nothing yet; `wip`: a file of it not committed (changed or new); `done`: all committed; `skipped`: the session
 * declared it left out (canvas.json's `deliverables`), and nothing of it is there.
 */
export type DeliverableState = 'todo' | 'wip' | 'done' | 'skipped'

/**
 * What makes a done deliverable stale (the registry's `stale`), read in git, never declared by a session: `code`, the
 * app's screen code committed after its last commit (a decision made before the code, the code now telling it);
 * `changed`, a file of `.jarvis/design/` committed after it — its `keys` only, when it names some, compared as they
 * were at the deliverable's last commit and as they are now.
 */
export type StaleRule = { kind: 'code' } | { kind: 'changed'; file: string; keys: string[] }
/** Why a deliverable is stale: the rule that found it, its file for `changed`. */
export type StaleWhy = { kind: 'code' } | { kind: 'changed'; file: string }

export type DeliverableCard = {
  id: string
  name: string
  state: DeliverableState
  /** why it was left out, when it was */
  why?: string
  /** its files, from `.jarvis/design/`, sorted */
  files: string[]
  /** its picture: its first page, image, token sheet or diagram */
  thumb: CanvasFrame | null
  /** the picture of what it will be, while it is to do: the registry's `art` */
  art?: string
  /** done, but the project moved past it since: why */
  stale?: StaleWhy
}

export type DesignIndex = {
  phases: { id: string; name: string; deliverables: DeliverableCard[] }[]
  /** null when empty */
  notes: DeliverableCard | null
  others: DeliverableCard | null
  /** canvas.json could not be read: why */
  error?: string
}

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const ID = /^[a-z][a-z0-9-]*$/
/** A path from `.jarvis/design/` that stays inside it. */
const inside = (x: string): boolean => !!x && !x.startsWith('/') && !x.split('/').includes('..')

/** A deliverable's `stale` read: `code`, or `{ changed: <file>, keys: [...] }`; anything else is left out. */
function staleRules(v: unknown): StaleRule[] {
  if (!Array.isArray(v)) return []
  return v.flatMap((r): StaleRule[] => {
    if (r === 'code') return [{ kind: 'code' }]
    const file = text((r as { changed?: unknown } | null)?.changed)
    if (!inside(file) || file.endsWith('/')) return []
    const keys = (r as { keys?: unknown }).keys
    return [{ kind: 'changed', file, keys: Array.isArray(keys) ? keys.map(text).filter(Boolean) : [] }]
  })
}

/** The registry read: its phases in order, each deliverable with an id and a place; an entry without them is left out. */
export function parseRegistry(source: string): Phase[] {
  let data: unknown
  try {
    data = parse(source)
  } catch {
    return []
  }
  const phases = (data as { phases?: unknown })?.phases
  if (!Array.isArray(phases)) return []
  return phases.flatMap((p): Phase[] => {
    if (!ID.test(text(p?.id)) || !Array.isArray(p?.deliverables)) return []
    const deliverables = (p.deliverables as Record<string, unknown>[]).flatMap((d): Deliverable[] => {
      const paths = Array.isArray(d?.paths) ? d.paths.map(text).filter(inside) : []
      if (!ID.test(text(d?.id)) || paths.length === 0 || d.id === NOTES || d.id === OTHERS) return []
      return [{ id: text(d.id), name: text(d.name) || text(d.id), paths, support: text(d.support), skill: text(d.skill), what: text(d.what), art: text(d.art), stale: staleRules(d.stale) }]
    })
    return [{ id: text(p.id), name: text(p.name) || text(p.id), deliverables }]
  })
}

/** Files the folder holds for the canvas itself, not design: the manifest, the stylesheet derived from the tokens. */
const PLUMBING = new Set(['canvas.json', 'tokens.css'])

/** The deliverable a path of `.jarvis/design/` is part of: its id, NOTES, OTHERS, or null for the canvas's own files. */
export function ownerOf(phases: Phase[], file: string): string | null {
  for (const p of phases) for (const d of p.deliverables) if (d.paths.some((at) => (at.endsWith('/') ? file.startsWith(at) : file === at))) return d.id
  if (PLUMBING.has(file)) return null
  if (!file.includes('/') && kindOf(file) === 'markdown') return NOTES
  return OTHERS
}

/** What a deliverable's canvas draws: its files, each under its folder said from the deliverable's (`moodboard/world` → `world`). */
export function scopeOf(phases: Phase[], id: string): CanvasScope {
  const roots = phases.flatMap((p) => p.deliverables).find((d) => d.id === id)?.paths.filter((at) => at.endsWith('/')) ?? []
  return {
    id,
    owns: (file) => ownerOf(phases, file) === id,
    folder: (file) => {
      const dir = file.split('/').slice(0, -1).join('/')
      const root = roots.find((r) => `${dir}/`.startsWith(r))
      return root ? dir.slice(root.length) : dir
    },
  }
}

/** A deliverable's picture: its first page, image, token sheet or diagram, sized as the canvas sizes it. */
function thumbOf(id: string, files: AssetFile[], deps: number): CanvasFrame | null {
  const f = files.find((x) => ['html', 'image', 'tokens', 'diagram'].includes(kindOf(x.path) ?? ''))
  if (!f) return null
  const kind = kindOf(f.path)!
  return { id: `thumb:${id}`, file: f.path, kind, title: f.path.split('/').pop()!, ...defaultSize(kind, f.natural), x: 0, y: 0, missing: false, stamp: stampOf(kind, f.mtime, deps) }
}

/**
 * The index: every deliverable of the registry in its phase, done or not, its files and its state; the notes at the
 * root and what no deliverable holds after, when there are some. `files`: every file of the folder; `dirty`: those git
 * says are changed or new, from `.jarvis/design/`; `listed`: per deliverable drawn from the app's gallery, the entries
 * its last build listed — some, and it is there even without a file.
 */
export function designIndex(phases: Phase[], files: AssetFile[], dirty: Set<string>, skipped: Record<string, Skip>, deps = 0, listed: Record<string, number> = {}): DesignIndex {
  const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path))
  const by = new Map<string, AssetFile[]>()
  for (const f of sorted) {
    const owner = ownerOf(phases, f.path)
    if (owner) by.set(owner, [...(by.get(owner) ?? []), f])
  }
  const card = (id: string, name: string, art = ''): DeliverableCard => {
    const own = by.get(id) ?? []
    const there = own.length > 0 || (listed[id] ?? 0) > 0
    const state: DeliverableState = !there ? (skipped[id] ? 'skipped' : 'todo') : own.some((f) => dirty.has(f.path)) ? 'wip' : 'done'
    return { id, name, state, ...(state === 'skipped' && skipped[id].why && { why: skipped[id].why }), files: own.map((f) => f.path), thumb: thumbOf(id, own, deps), ...(art && { art }) }
  }
  const group = (id: string): DeliverableCard | null => (by.has(id) ? card(id, id) : null)
  return {
    phases: phases.map((p) => ({ id: p.id, name: p.name, deliverables: p.deliverables.map((d) => card(d.id, d.name, d.art)) })),
    notes: group(NOTES),
    others: group(OTHERS),
  }
}

/** The index with the deliverables main found stale (main/designStale.ts): a done one only, the others as they are. */
export function markStale(index: DesignIndex, stale: Record<string, StaleWhy>): DesignIndex {
  const mark = (c: DeliverableCard): DeliverableCard => (c.state === 'done' && stale[c.id] ? { ...c, stale: stale[c.id] } : c)
  return { ...index, phases: index.phases.map((p) => ({ ...p, deliverables: p.deliverables.map(mark) })) }
}

/**
 * The paths `git status --porcelain -z -uall` says changed or new, from the folder `prefix` names (`git rev-parse
 * --show-prefix` there, `.jarvis/design/`). A rename's old path, which follows it, is skipped.
 */
export function dirtyPaths(status: string, prefix: string): Set<string> {
  const out = new Set<string>()
  const parts = status.split('\0')
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i]
    if (entry.length < 4) continue
    const path = entry.slice(3)
    if (path.startsWith(prefix)) out.add(path.slice(prefix.length))
    if (/[RC]/.test(entry[0])) i++
  }
  return out
}
