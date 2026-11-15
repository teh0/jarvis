// The Design page's canvas: `.jarvis/design/` read when it changes, drawn, and a frame opened beside.
import { useCallback, useState } from 'react'
import type { Project } from '../../../../shared/types'
import type { CanvasFrame, DesignCanvas } from '../../../../shared/canvas'
import { t } from '../../../../shared/i18n'
import { Loader2, TriangleAlert } from '@/components/ui/icons'
import { PAGE_ICON } from '@/components/shell/placeIcon'
import { EmptyState } from '@/components/ui/empty-state'
import type { Panel } from '@/components/shell/place'
import { useGitWatch } from '@/lib/gitWatch'
import { CanvasView } from './canvasView'

const DIR = '.jarvis/design'

/**
 * Read again each time the project's folder moves (lib/gitWatch.ts: the system's file events, not a timer), so a page
 * a session writes shows as it lands. A frame opens beside where it is interactive: a page, an image or a video in the
 * browser panel, a note read as Markdown, the token sheet as the page it is.
 */
export function CanvasPane({ project, onOpen }: { project: Project; onOpen: (p: Panel) => void }): React.JSX.Element {
  const [canvas, setCanvas] = useState<DesignCanvas | null>(null)
  useGitWatch(project.path, () => void window.atelier.designCanvas(project.path).then(setCanvas).catch(() => undefined))
  const open = useCallback(
    (f: CanvasFrame) => {
      if (f.missing) return
      const page = (path: string): void => onOpen({ kind: 'page', url: `file://${path}`, project: project.path, title: f.title, ...((f.kind === 'html' || f.kind === 'tokens') && { width: f.width }) })
      if (f.kind === 'tokens') void window.atelier.designSheet(project.path, f.file).then((path) => path && page(path))
      // A note at the folder's first level reads as the foundation's texts do; deeper, as its file.
      else if (f.kind === 'markdown' && /^[a-z0-9-]+\.md$/.test(f.file)) onOpen({ kind: 'doc', project: project.path, file: `${DIR}/${f.file}`, title: f.title })
      else page(`${project.path}/${DIR}/${f.file}`)
    },
    [project.path, onOpen],
  )
  if (!canvas) return <EmptyState icon={Loader2}>{t('canvas.loading')}</EmptyState>
  const empty = canvas.sections.every((s) => s.frames.length === 0)
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {empty ? <EmptyState icon={PAGE_ICON.design}>{t('canvas.empty')}</EmptyState> : <CanvasView slug={project.slug} canvas={canvas} onOpen={open} />}
      {(canvas.error || canvas.problems.length > 0) && (
        <div className="absolute top-3 left-3 flex max-w-xl items-start gap-2 rounded-control border border-subtle bg-surface-high px-3 py-2 text-sm text-default shadow-float" title={canvas.problems.join('\n')}>
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger-text" />
          <span>{canvas.error ? t('canvas.invalid', { error: canvas.error }) : t('canvas.problems', { count: canvas.problems.length })}</span>
        </div>
      )}
    </div>
  )
}
