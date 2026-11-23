/**
 * Taking the design out of Jarvis (docs/design/canvas.md, « Taking it out »): what a file of the canvas can be saved as
 * and copied as, by its kind, and the names it is saved under. The owner, 2026-11-23: « ça manque de pouvoir
 * télécharger les assets (moodboard, planche de logo etc.) », « retravailler cette UX pour nous devs ». Pure: main
 * makes the files (main/designExport.ts), the canvas offers them (components/canvas/frameActions.tsx).
 */

import type { FrameKind } from './canvas.js'

/**
 * A way to save a file: `file` as it is; an SVG drawn at its size once, twice, three times (`png1` … `png3`); a page
 * drawn at its size, twice as dense (`page-png`), or printed (`pdf`); a `tokens.json` and the stylesheet derived from
 * it; a diagram's drawing (`diagram-svg`, `diagram-png`).
 */
export type ExportFormat = 'file' | 'png1' | 'png2' | 'png3' | 'page-png' | 'pdf' | 'tokens-json' | 'tokens-css' | 'diagram-svg' | 'diagram-png'

/** What « Copier » puts on the clipboard: a picture (an image, a page or a drawing rendered), a text, or nothing. */
export type CopyAs = 'image' | 'text' | null

/** What an item of the canvas offers: its downloads in order, the first the main one, and what it copies as. */
export type ItemActions = { download: ExportFormat[]; copy: CopyAs }

const isSvg = (file: string): boolean => /\.svg$/i.test(file)

/** An item's actions by its kind; an SVG is an image that can also be drawn as PNG. */
export function actionsOf(file: string, kind: FrameKind): ItemActions {
  switch (kind) {
    case 'image':
      return isSvg(file) ? { download: ['file', 'png1', 'png2', 'png3'], copy: 'image' } : { download: ['file'], copy: 'image' }
    case 'video':
      return { download: ['file'], copy: null }
    case 'html':
      return { download: ['page-png', 'pdf', 'file'], copy: 'image' }
    case 'tokens':
      return { download: ['tokens-json', 'tokens-css'], copy: 'text' }
    case 'markdown':
      return { download: ['file'], copy: 'text' }
    case 'diagram':
      return { download: ['diagram-svg', 'diagram-png', 'file'], copy: 'image' }
  }
}

/** The formats a kind can be saved as: what main accepts for it. */
export const allows = (file: string, kind: FrameKind, format: ExportFormat): boolean => actionsOf(file, kind).download.includes(format)

/** The name a format is offered under in the save dialog: `logo@2x.png`, `moodboard@2x.png`, `moodboard.pdf`, `flow.svg`. */
export function exportName(file: string, format: ExportFormat): string {
  const base = file.split('/').pop() ?? file
  const stem = base.replace(/\.[^.]+$/, '')
  switch (format) {
    case 'file':
      return base
    case 'png1':
      return `${stem}.png`
    case 'png2':
    case 'page-png':
    case 'diagram-png':
      return `${stem}@2x.png`
    case 'png3':
      return `${stem}@3x.png`
    case 'pdf':
      return `${stem}.pdf`
    case 'tokens-json':
      return 'tokens.json'
    case 'tokens-css':
      return 'tokens.css'
    case 'diagram-svg':
      return `${stem}.svg`
  }
}

/** What an export says back: where it was saved, or that the person closed the dialog, or why it failed. */
export type ExportResult = { saved: string } | { canceled: true } | { error: string }
/** A diagram's drawing, made by the screen (Mermaid draws there): its SVG and its size. */
export type Drawing = { svg: string; width: number; height: number }

/** How much denser than its size a PNG format draws. */
export const scaleOf = (format: ExportFormat): number => (format === 'png1' ? 1 : format === 'png3' ? 3 : 2)

/**
 * A deliverable's zip: its files where they are in `.jarvis/design/`, what its pages link beside them (`../tokens.css`,
 * an image of another folder), and each page's picture beside it (`board.html` → `board.png`; `board.html.png` when a
 * `board.png` is already there). Returns each entry's path in the zip and what it is made from.
 */
export function zipPlan(files: string[], linked: string[]): { path: string; from: string; render?: true }[] {
  const all = [...new Set([...files, ...linked])].sort((a, b) => a.localeCompare(b))
  const taken = new Set(all)
  const pictures = files
    .filter((f) => /\.html?$/i.test(f))
    .map((f) => {
      const png = f.replace(/\.html?$/i, '.png')
      const path = taken.has(png) ? `${f}.png` : png
      taken.add(path)
      return { path, from: f, render: true as const }
    })
  return [...all.map((f) => ({ path: f, from: f })), ...pictures]
}

/**
 * The files a page links by a relative address (`href`, `src`, a stylesheet's `url()`), from `.jarvis/design/`: what
 * it needs beside it to open the same once taken out. Addresses with a scheme, absolute ones and anchors are not files;
 * a link leaving the folder is dropped.
 */
export function linkedFiles(page: string, html: string): string[] {
  const dir = page.split('/').slice(0, -1)
  const out = new Set<string>()
  const refs = [...html.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi), ...html.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)].map((m) => m[1].trim())
  for (const ref of refs) {
    if (!ref || /^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith('/') || ref.startsWith('#') || ref.startsWith('//')) continue
    const parts = [...dir]
    let escapes = false
    for (const p of ref.replace(/[?#].*$/, '').split('/')) {
      if (p === '' || p === '.') continue
      if (p === '..') {
        if (parts.length === 0) escapes = true
        parts.pop()
      } else parts.push(decodeURIComponent(p))
    }
    if (!escapes && parts.length) out.add(parts.join('/'))
  }
  return [...out]
}
