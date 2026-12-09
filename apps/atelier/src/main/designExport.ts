import { app, BrowserWindow, clipboard, dialog, ipcMain, nativeImage, shell, type NativeImage, type WebContents } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { defaultSize, frameUrl, kindOf, type FrameKind } from '../shared/canvas.js'
import { actionsOf, allows, exportName, linkedFiles, scaleOf, zipPlan, type Drawing, type ExportFormat, type ExportResult } from '../shared/designExport.js'
import { cleanSvg, isHex, logoPlan, logoSvg, svgSize, withSize, type LogoColours } from '../shared/logoExport.js'
import { pageSize } from './assetSize.js'
import { declaredProjects } from './db.js'
import { readDesignIndex } from './designCanvas.js'
import { designBytes, designFile } from './designFiles.js'
import { printPage, rasterSvg, renderPage, renderSvgSheet } from './designRender.js'
import { icoFile, opaquePng } from './iconFiles.js'
import { zipFile, type ZipEntry } from './zipFile.js'
import { tokensToCss } from './designTokens.js'

/**
 * Taking the design out (docs/design/canvas.md, « Taking it out »; the owner, 2026-11-23: « ça manque de pouvoir
 * télécharger les assets »): an item of the canvas saved in a format its kind has, or copied; a deliverable whole as a
 * zip; the logo's variants for the app's code. Every save goes through the Mac's save dialog, its name proposed —
 * never written silently —; every file read is inside the project's `.jarvis/design/` (designFiles.ts).
 * `ATELIER_SAVE_TO`, for a test Jarvis only, answers the dialog with that folder.
 */

const projectOf = (project: unknown): { path: string; slug: string } | null =>
  typeof project === 'string' ? (declaredProjects().find((p) => p.path === project) ?? null) : null

/** The place to save `name`: asked in the save dialog, in the Downloads folder first. */
export async function saveTo(sender: WebContents, name: string, folder = false): Promise<string | null> {
  const forced = process.env.ATELIER_SAVE_TO
  if (forced) {
    mkdirSync(forced, { recursive: true })
    return join(forced, name)
  }
  const win = BrowserWindow.fromWebContents(sender)
  const options = { defaultPath: join(app.getPath('downloads'), name), ...(folder && { buttonLabel: 'Exporter', properties: ['createDirectory' as const] }) }
  const r = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
  return r.canceled || !r.filePath ? null : r.filePath
}

const drawingOf = (d: unknown): Drawing | null => {
  const x = d as Drawing
  return x && typeof x.svg === 'string' && x.svg.length < 8 * 1024 * 1024 && /^\s*<svg\b/i.test(x.svg) && x.width > 0 && x.height > 0 ? { svg: x.svg, width: Math.min(x.width, 8000), height: Math.min(x.height, 8000) } : null
}

/** A page's size as the canvas lays it out: the one the screen gives, else its viewport. */
function pageBox(full: string, size?: { width?: unknown; height?: unknown }): { width: number; height: number } {
  const ok = (n: unknown): n is number => typeof n === 'number' && n > 0 && n <= 20000
  if (size && ok(size.width) && ok(size.height)) return { width: size.width, height: size.height }
  return defaultSize('html', pageSize(readFileSync(full).subarray(0, 4096).toString('utf8')) ?? undefined)
}

const pageUrl = (slug: string, file: string, kind: FrameKind = 'html'): string => frameUrl(slug, { file, kind, stamp: `export-${Date.now()}` })

/** An SVG drawn as a PNG at its size times `scale`, transparent. */
async function svgPng(full: string, scale: number): Promise<NativeImage> {
  const svg = withSize(readFileSync(full, 'utf8'))
  const { width, height } = svgSize(svg)
  const [img] = await rasterSvg(svg, [{ width: width * scale, height: height * scale }])
  return img
}

/** What a format of an item is made of: bytes to save. */
async function itemBytes(p: { path: string; slug: string }, file: string, full: string, kind: FrameKind, format: ExportFormat, size?: { width?: unknown; height?: unknown }, drawing?: Drawing | null): Promise<Buffer> {
  switch (format) {
    case 'file':
    case 'tokens-json':
      return readFileSync(full)
    case 'tokens-css':
      return designBytes(p.path, join(dirname(file), 'tokens.css')) ?? Buffer.from(tokensToCss(JSON.parse(readFileSync(full, 'utf8'))))
    case 'png1':
    case 'png2':
    case 'png3':
      return (await svgPng(full, scaleOf(format))).toPNG()
    case 'page-png': {
      const box = pageBox(full, size)
      return renderPage(pageUrl(p.slug, file, kind), box.width, box.height, 2)
    }
    case 'pdf': {
      const box = pageBox(full, size)
      return printPage(pageUrl(p.slug, file, kind), box.width, box.height)
    }
    case 'diagram-svg':
      if (!drawing) throw new Error('no drawing')
      return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>\n${drawing.svg}`)
    case 'diagram-png':
      if (!drawing) throw new Error('no drawing')
      return renderSvgSheet(drawing.svg, drawing.width, drawing.height, 2)
  }
}

const failed = (e: unknown): { error: string } => ({ error: e instanceof Error ? e.message : String(e) })

/** An item saved in `format`. */
async function exportItem(sender: WebContents, project: unknown, file: unknown, format: ExportFormat, size?: { width?: unknown; height?: unknown }, drawing?: unknown): Promise<ExportResult> {
  const p = projectOf(project)
  const full = p && designFile(p.path, file)
  const kind = full ? kindOf(String(file)) : null
  if (!p || !full || !kind || !allows(String(file), kind, format)) return { error: 'refused' }
  const to = await saveTo(sender, exportName(String(file), format))
  if (!to) return { canceled: true }
  try {
    writeFileSync(to, await itemBytes(p, String(file), full, kind, format, size, drawingOf(drawing)))
    return { saved: to }
  } catch (e) {
    return failed(e)
  }
}

/** An item on the clipboard, as its kind copies: a picture (an image, a page or a drawing rendered at 2x), or its text. */
async function copyItem(project: unknown, file: unknown, size?: { width?: unknown; height?: unknown }, drawing?: unknown): Promise<{ copied: 'image' | 'text' } | { error: string }> {
  const p = projectOf(project)
  const full = p && designFile(p.path, file)
  const kind = full ? kindOf(String(file)) : null
  const as = kind ? actionsOf(String(file), kind).copy : null
  if (!p || !full || !kind || !as) return { error: 'refused' }
  try {
    if (kind === 'tokens') clipboard.writeText((await itemBytes(p, String(file), full, kind, 'tokens-css')).toString('utf8'))
    else if (kind === 'markdown') clipboard.writeText(readFileSync(full, 'utf8'))
    else {
      let image: NativeImage
      if (kind === 'html') {
        const box = pageBox(full, size)
        image = nativeImage.createFromBuffer(await renderPage(pageUrl(p.slug, String(file)), box.width, box.height, 2))
      }
      else if (kind === 'diagram') {
        const d = drawingOf(drawing)
        if (!d) return { error: 'no drawing' }
        image = nativeImage.createFromBuffer(await renderSvgSheet(d.svg, d.width, d.height, 2))
      } else if (/\.svg$/i.test(full)) image = await svgPng(full, 2)
      else image = nativeImage.createFromPath(full)
      if (image.isEmpty()) return { error: 'unreadable' }
      clipboard.writeImage(image)
    }
    return { copied: as === 'image' ? 'image' : 'text' }
  } catch (e) {
    return failed(e)
  }
}

/**
 * A deliverable whole (or the notes, the others), as a zip: its files where they are in `.jarvis/design/`, what its
 * pages link, each page's picture at 2x beside it (shared/designExport.ts `zipPlan`). Pages are drawn one after the
 * other.
 */
async function exportDeliverable(sender: WebContents, project: unknown, id: unknown): Promise<ExportResult> {
  const p = projectOf(project)
  if (!p || typeof id !== 'string') return { error: 'refused' }
  const index = await readDesignIndex(p.path)
  const card = [...index.phases.flatMap((x) => x.deliverables), index.notes, index.others].find((c) => c?.id === id)
  if (!card || card.files.length === 0) return { error: 'empty' }
  const pages = card.files.filter((f) => kindOf(f) === 'html')
  const linked = pages.flatMap((f) => {
    const full = designFile(p.path, f)
    return full ? linkedFiles(f, readFileSync(full, 'utf8')) : []
  })
  // The token sheet's stylesheet goes with the tokens: it is what the code links.
  const extra = card.files.filter((f) => kindOf(f) === 'tokens').map((f) => join(dirname(f), 'tokens.css').replace(/^\.\//, ''))
  const to = await saveTo(sender, `${basename(p.path)}-${card.id}.zip`)
  if (!to) return { canceled: true }
  try {
    const entries: ZipEntry[] = []
    for (const e of zipPlan(card.files, [...linked, ...extra])) {
      if (e.render) {
        const full = designFile(p.path, e.from)
        if (!full) continue
        const box = pageBox(full)
        entries.push({ path: e.path, data: await renderPage(pageUrl(p.slug, e.from), box.width, box.height, 2) })
        continue
      }
      const data = designBytes(p.path, e.from)
      if (data) entries.push({ path: e.path, data })
    }
    writeFileSync(to, zipFile(entries))
    return { saved: to }
  } catch (e) {
    return failed(e)
  }
}

/** The marks the logo export can start from: the SVGs of `logo/`, `logo.svg` (the skill's chosen mark) first. */
async function logoMarks(project: unknown): Promise<string[]> {
  const p = projectOf(project)
  if (!p) return []
  const index = await readDesignIndex(p.path)
  const logo = index.phases.flatMap((x) => x.deliverables).find((d) => d.id === 'logo')
  const svgs = (logo?.files ?? []).filter((f) => /\.svg$/i.test(f))
  return svgs.sort((a, b) => Number(basename(b) === 'logo.svg') - Number(basename(a) === 'logo.svg') || a.localeCompare(b))
}

/** The logo's variants (shared/logoExport.ts `logoPlan`) from the mark `file`, in a zip or a folder the person names. */
async function exportLogo(sender: WebContents, project: unknown, o: { file?: unknown; mark?: unknown; ground?: unknown; as?: unknown }): Promise<ExportResult> {
  const p = projectOf(project)
  const full = p && designFile(p.path, o?.file)
  if (!p || !full || !/\.svg$/i.test(full) || !isHex(o.ground) || (o.mark !== null && !isHex(o.mark))) return { error: 'refused' }
  const colours: LogoColours = { mark: (o.mark as string | null) ?? null, ground: o.ground }
  const asFolder = o.as === 'folder'
  const to = await saveTo(sender, `${basename(p.path)}-logo-declinaisons${asFolder ? '' : '.zip'}`, asFolder)
  if (!to) return { canceled: true }
  try {
    const source = readFileSync(full, 'utf8')
    const svg = withSize(cleanSvg(source))
    const plan = logoPlan(colours)
    const entries: ZipEntry[] = []
    const drawn = await rasterSvg(svg, [
      ...plan.rasters.map((r) => ({ width: r.size, height: r.size, fit: r.fit, ground: r.ground ? colours.ground : undefined, round: r.round, tint: colours.mark })),
      ...plan.icos.flatMap((i) => i.sizes.map((s) => ({ width: s, height: s, fit: i.fit, ground: colours.ground, tint: colours.mark }))),
    ])
    plan.rasters.forEach((r, i) => {
      const img = drawn[i]
      const { width, height } = img.getSize()
      entries.push({ path: r.path, data: r.opaque ? opaquePng(img.toBitmap(), width, height) : img.toPNG() })
    })
    let k = plan.rasters.length
    for (const ico of plan.icos) entries.push({ path: ico.path, data: icoFile(ico.sizes.map(() => drawn[k++].toPNG())) })
    for (const t of plan.texts) entries.push({ path: t.path, data: Buffer.from(t.text) })
    for (const s of plan.svgs) entries.push({ path: s.path, data: Buffer.from(logoSvg(source, colours, s.icon)) })
    if (asFolder)
      for (const e of entries) {
        mkdirSync(dirname(join(to, e.path)), { recursive: true })
        writeFileSync(join(to, e.path), e.data)
      }
    else writeFileSync(to, zipFile(entries))
    return { saved: to }
  } catch (e) {
    return failed(e)
  }
}

/** The files this run's exports saved: the only ones « Afficher dans le Finder » shows from a result. */
const saved = new Set<string>()
const remember = async (r: Promise<ExportResult>): Promise<ExportResult> => {
  const done = await r
  if ('saved' in done) saved.add(done.saved)
  return done
}

export function initDesignExport(): void {
  ipcMain.handle('design:exportItem', (e, project, file, format: ExportFormat, size, drawing) => remember(exportItem(e.sender, project, file, format, size, drawing)))
  ipcMain.handle('design:copyItem', (_e, project, file, size, drawing) => copyItem(project, file, size, drawing))
  ipcMain.handle('design:exportDeliverable', (e, project, id) => remember(exportDeliverable(e.sender, project, id)))
  ipcMain.handle('design:logoMarks', (_e, project) => logoMarks(project))
  ipcMain.handle('design:exportLogo', (e, project, o) => remember(exportLogo(e.sender, project, o)))
  // A file of the design, or a file an export just saved, shown in the Finder; nothing else.
  ipcMain.on('design:reveal', (_e, project, file) => {
    const p = projectOf(project)
    const full = p && designFile(p.path, file)
    if (full) shell.showItemInFolder(full)
  })
  ipcMain.on('design:revealSaved', (_e, path: unknown) => {
    if (typeof path === 'string' && saved.has(path)) shell.showItemInFolder(path)
  })
}
