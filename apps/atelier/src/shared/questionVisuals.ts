/**
 * What a question shows of what it asks about (Theo, 2026-11-18: « aucun lien entre la conv et les ressources pour
 * lesquelles on demande mon avis »): the thing it asks a verdict on (`shows`, Theo 2026-12-04: « une console pour me
 * demander quelque chose sur un truc qu'il ne me montre même pas ») and each option's pictures — files of the project,
 * an image anywhere in it, a page of its `.jarvis/design/`, a text file — and where they live on the Design page. Pure: main checks the paths and reads the files
 * (main/questionVisuals.ts), the card draws what comes back (question/visuals.tsx).
 */
import type { CanvasFrame } from './canvas.js'
import { kindOf } from './canvas.js'

/** The design folder, from the project's root. */
export const DESIGN_DIR = '.jarvis/design/'

/** The most pictures read for one question: a few options, a few screens each. */
export const MAX_VISUALS = 24

/** The most things a question shows above its choices. */
export const MAX_SHOWN = 3

/** Where on the Design page the question's pictures live: the deliverable, the section that holds them, its frames. */
export type QuestionPlace = { deliverable: string; name: string; section?: string; frames: string[] }

/** Why a picture can't be shown: its file isn't there, it lies outside the project, or it is no image nor design page. */
export type VisualProblem = 'missing' | 'outside' | 'kind'

/**
 * One picture as the card draws it: the canvas's frame for it and its address, or why it can't be. `file`: no picture
 * but a file of the project the card reads as text (a copy, a plan, code).
 */
export type QuestionVisual = { path: string; frame: CanvasFrame | null; url: string; problem?: VisualProblem; file?: true }

/** A question's pictures, by the path the session gave, and where they live. */
export type QuestionVisuals = { slug: string; visuals: Record<string, QuestionVisual>; place: QuestionPlace | null }

/** The paths in a list the session gave, trimmed, the empty ones and what isn't a path left out. */
const pathsIn = (list: unknown): string[] => (Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map((v) => v.trim()) : [])

/** What the question is about, shown above its choices: its `shows`, once each, the first `MAX_SHOWN`. */
export const shownPaths = (q: { shows?: unknown }): string[] => [...new Set(pathsIn(q.shows))].slice(0, MAX_SHOWN)

/** The files a question asks to show: what it is about, then every option's `visuals`, once each, the first `MAX_VISUALS`. */
export function visualPaths(q: { shows?: unknown; options?: { visuals?: unknown }[] }): string[] {
  return [...new Set([...shownPaths(q), ...(q.options ?? []).flatMap((o) => pathsIn(o.visuals))])].slice(0, MAX_VISUALS)
}

/**
 * A path the session gave, from the project's root: `./` dropped; an absolute one only under one of `roots` (the
 * project, the session's working folder); never a way up nor into its `.git`. Null when it leads outside.
 */
export function projectPath(raw: string, roots: string[]): string | null {
  let p = raw.trim().replace(/\\/g, '/')
  if (p.startsWith('/')) {
    const root = roots.map((r) => r.replace(/\/+$/, '')).find((r) => r && p.startsWith(`${r}/`))
    if (!root) return null
    p = p.slice(root.length + 1)
  }
  p = p.replace(/^(\.\/)+/, '')
  if (!p || p.split('/').some((s) => s === '..' || s === '') || p.split('/')[0] === '.git') return null
  return p
}

/** The path from `.jarvis/design/` when the file is in it, else null. */
export const designPath = (path: string): string | null => (path.startsWith(DESIGN_DIR) ? path.slice(DESIGN_DIR.length) : null)

/** What a picture is: an image anywhere in the project, a page only from its design; null for anything else. */
export function visualKind(path: string): 'image' | 'html' | null {
  const kind = kindOf(path)
  if (kind === 'image') return 'image'
  if (kind === 'html' && designPath(path) !== null) return 'html'
  return null
}

/** A mark (an SVG): shown large and at the sizes it will live at. */
export const isMark = (path: string): boolean => /\.svg$/i.test(path)

/** A phone's screen: a page made for a phone's width. */
export const isPhone = (f: Pick<CanvasFrame, 'kind' | 'width' | 'height'>): boolean => f.kind === 'html' && f.width <= 500 && f.height > f.width
