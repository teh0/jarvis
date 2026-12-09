// Taking the design out, on the screen's side (main/designExport.ts does the files): each action run, what it did said
// in the kit's toast.
import { toast } from 'sonner'
import type { CanvasFrame } from '../../../../shared/canvas'
import type { Drawing, ExportFormat, ExportResult } from '../../../../shared/designExport'
import { t } from '../../../../shared/i18n'
import { DesktopToast } from '@/components/ui/toast'
import { decorate, drawFlow } from '@/components/flow/drawFlow'

const DIR = '.jarvis/design'

/** A file of the design's full path on the disk. */
export const designPath = (project: string, file: string): string => `${project}/${DIR}/${file}`

/** A toast that says it, kept a few seconds; a click does `onOpen`, else closes it. */
export function tell(title: string, line: string, tone: 'success' | 'attention' | 'neutral', onOpen?: () => void): void {
  toast.custom(
    (id) => (
      <DesktopToast
        tone={tone}
        title={title}
        line={line}
        onOpen={() => {
          toast.dismiss(id)
          onOpen?.()
        }}
        onClose={() => toast.dismiss(id)}
      />
    ),
    { unstyled: true, duration: tone === 'attention' ? 8000 : 5000 },
  )
}

/** What a slow export says while it works (a page drawn, a zip made): dismissed when it ends. */
function working(line: string): () => void {
  const id = toast.custom(() => <DesktopToast title={t('canvas.export.working')} line={line} onOpen={() => undefined} onClose={() => toast.dismiss(id)} />, { unstyled: true, duration: Infinity })
  return () => toast.dismiss(id)
}

/** An export done: where it went, a click showing it in the Finder; or why it failed. Closing the dialog says nothing. */
function told(r: ExportResult): void {
  if ('saved' in r) tell(t('canvas.export.saved'), r.saved.split('/').pop() ?? r.saved, 'success', () => window.atelier.designExport.revealSaved(r.saved))
  else if ('error' in r) tell(t('canvas.export.failed'), r.error, 'attention')
}

/** Run an export, saying it works while it takes long. */
export async function run(line: string, slow: boolean, job: () => Promise<ExportResult>): Promise<void> {
  const done = slow ? working(line) : () => undefined
  try {
    told(await job())
  } catch (e) {
    told({ error: e instanceof Error ? e.message : String(e) })
  } finally {
    done()
  }
}

/**
 * A diagram drawn as the canvas draws it (drawFlow.ts, decorated in the page: its numbers' tags need its layout), its
 * SVG read back whole; null when its source doesn't draw.
 */
async function drawingOf(slug: string, file: string): Promise<Drawing | null> {
  const source = await window.atelier.designRead(slug, file)
  if (!source) return null
  const drawn = await drawFlow(source)
  const box = document.createElement('div')
  box.style.cssText = 'position:fixed;left:-100000px;top:0;pointer-events:none'
  box.innerHTML = drawn.svg
  document.body.append(box)
  try {
    const svg = box.querySelector('svg')
    if (!svg) return null
    decorate(svg, drawn)
    return { svg: new XMLSerializer().serializeToString(svg), width: drawn.width, height: drawn.height }
  } finally {
    box.remove()
  }
}

const sizeOf = (f: CanvasFrame): { width: number; height: number } => ({ width: f.width, height: f.height })
/** The formats that draw something first, a moment's work. */
const SLOW = new Set<ExportFormat>(['page-png', 'pdf', 'diagram-png', 'png1', 'png2', 'png3'])

/** An item of the canvas saved in `format`. */
export function download(project: string, slug: string, f: CanvasFrame, format: ExportFormat): Promise<void> {
  return run(f.file, SLOW.has(format), async () => {
    const drawing = format === 'diagram-svg' || format === 'diagram-png' ? await drawingOf(slug, f.file) : undefined
    if (drawing === null) return { error: t('canvas.export.noDrawing') }
    return window.atelier.designExport.item(project, f.file, format, sizeOf(f), drawing)
  })
}

/** An item on the clipboard: its picture or its text. */
export async function copy(project: string, slug: string, f: CanvasFrame): Promise<void> {
  // A page or a drawing is drawn first: a moment's work, said.
  const done = f.kind === 'html' || f.kind === 'diagram' || /\.svg$/i.test(f.file) ? working(f.file) : () => undefined
  try {
    const drawing = f.kind === 'diagram' ? await drawingOf(slug, f.file) : undefined
    if (drawing === null) return tell(t('canvas.export.copyFailed'), t('canvas.export.noDrawing'), 'attention')
    const r = await window.atelier.designExport.copy(project, f.file, sizeOf(f), drawing)
    if ('copied' in r) tell(t('canvas.export.copied'), r.copied === 'image' ? t('canvas.export.copiedImage') : t('canvas.export.copiedText'), 'success')
    else tell(t('canvas.export.copyFailed'), r.error, 'attention')
  } finally {
    done()
  }
}

/** A file's path on the clipboard. */
export function copyPath(project: string, file: string): void {
  window.atelier.copyToClipboard(designPath(project, file))
  tell(t('canvas.export.copied'), t('canvas.export.copiedPath'), 'success')
}

/** A deliverable whole as a zip, its pages drawn beside them. */
export const downloadAll = (project: string, id: string, name: string): Promise<void> => run(t('canvas.export.zipping', { name }), true, () => window.atelier.designExport.deliverable(project, id))
