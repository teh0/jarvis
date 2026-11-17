// A deliverable's canvas: its files of `.jarvis/design/` read when they change, drawn, and a frame opened beside.
import { useCallback, useRef, useState } from 'react'
import type { Project } from '../../../../shared/types'
import type { CanvasFrame, DesignCanvas } from '../../../../shared/canvas'
import { t } from '../../../../shared/i18n'
import { Loader2, TriangleAlert } from '@/components/ui/icons'
import { PAGE_ICON } from '@/components/shell/placeIcon'
import { EmptyState } from '@/components/ui/empty-state'
import type { Panel } from '@/components/shell/place'
import { useGitWatch } from '@/lib/gitWatch'
import { CanvasView } from './canvasView'
import { GalleryActions, GalleryNotice, useGalleryStatus } from './galleryBar'

const DIR = '.jarvis/design'

/**
 * `empty`: what it says when the deliverable has nothing drawable yet. Read again each time the project's folder moves (lib/gitWatch.ts: the system's file events, not a timer), so a page
 * a session writes shows as it lands. A frame opens beside where it is interactive: a page, an image or a video in the
 * browser panel, a note read as Markdown, the token sheet as the page it is; a diagram opens its flow view; an entry of
 * the app's gallery opens live in the Simulateur panel (main/designGallery.ts), where Jarvis is with it said over the
 * canvas.
 */
export function CanvasPane({
  project,
  deliverable,
  empty: nothing,
  onOpen,
  onFlow,
}: {
  project: Project
  deliverable: string
  empty: string
  onOpen: (p: Panel) => void
  /** a diagram chosen: its flow view opens in place of the canvas */
  onFlow: (file: string) => void
}): React.JSX.Element {
  const [canvas, setCanvas] = useState<DesignCanvas | null>(null)
  // Laid out to the view's shape, so « Tout voir » fills it; the shape of its first read kept, so a panel opened beside
  // doesn't move the frames under the person's eyes at the next write.
  const box = useRef<HTMLDivElement | null>(null)
  const shape = useRef(0)
  const aspect = (): number => (shape.current ||= box.current && box.current.clientHeight > 0 ? box.current.clientWidth / box.current.clientHeight : 1.6)
  useGitWatch(project.path, () => void window.atelier.designCanvas(project.path, deliverable, aspect()).then(setCanvas).catch(() => undefined))
  const gallery = useGalleryStatus(project.path)
  const open = useCallback(
    (f: CanvasFrame) => {
      if (f.entry) return void window.atelier.designGallery.open(project.path, f.entry, f.mode)
      if (f.missing) return
      if (f.kind === 'diagram') return onFlow(f.file)
      const page = (path: string): void => onOpen({ kind: 'page', url: `file://${path}`, project: project.path, title: f.title, ...((f.kind === 'html' || f.kind === 'tokens') && { width: f.width }) })
      if (f.kind === 'tokens') void window.atelier.designSheet(project.path, f.file).then((path) => path && page(path))
      // A note at the folder's first level reads as the foundation's texts do; deeper, as its file.
      else if (f.kind === 'markdown' && /^[a-z0-9-]+\.md$/.test(f.file)) onOpen({ kind: 'doc', project: project.path, file: `${DIR}/${f.file}`, title: f.title })
      else page(`${project.path}/${DIR}/${f.file}`)
    },
    [project.path, onOpen, onFlow],
  )
  const capture = useCallback((f: CanvasFrame) => void window.atelier.designGallery.capture(project.path, f.entry), [project.path])
  const working = !!gallery.status && !['ready', 'captured', 'failed'].includes(gallery.status.phase)
  const empty = canvas?.sections.every((s) => s.frames.length === 0)
  return (
    <div ref={box} className="relative flex min-h-0 flex-1 flex-col">
      {!canvas ? <EmptyState icon={Loader2}>{t('canvas.loading')}</EmptyState> : empty ? <EmptyState icon={PAGE_ICON.design}>{nothing}</EmptyState> : <CanvasView slug={project.slug} room={deliverable} canvas={canvas} onOpen={open} onCapture={canvas.gallery ? capture : undefined} />}
      {/* What is said over the canvas on the left, the gallery's actions on the right: side by side, never one over the other. */}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2 *:pointer-events-auto">
          {canvas && (canvas.error || canvas.problems.length > 0) && (
            <div className="flex max-w-xl items-start gap-2 rounded-control border border-subtle bg-surface-high px-3 py-2 text-sm text-default shadow-float" title={canvas.problems.join('\n')}>
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger-text" />
              <span>{canvas.error ? t('canvas.invalid', { error: canvas.error }) : t('canvas.problems', { count: canvas.problems.length })}</span>
            </div>
          )}
          {gallery.status && (
            <GalleryNotice
              status={gallery.status}
              onDismiss={gallery.dismiss}
              onLog={(path) => onOpen({ kind: 'page', url: `file://${path}`, project: project.path, title: t('canvas.gallery.logTitle') })}
            />
          )}
        </div>
        {canvas?.gallery && canvas.sections.some((s) => s.frames.some((f) => f.entry)) && (
          <div className="pointer-events-auto">
            <GalleryActions busy={working} onOpenAll={() => void window.atelier.designGallery.open(project.path, '/')} onCaptureAll={() => void window.atelier.designGallery.capture(project.path)} />
          </div>
        )}
      </div>
    </div>
  )
}
