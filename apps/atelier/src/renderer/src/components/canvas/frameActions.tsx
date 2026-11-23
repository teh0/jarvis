// An item of the canvas taken out: the bar on its label — its file, « Copier », download, ⋯.
import { useState } from 'react'
import type { CanvasFrame } from '../../../../shared/canvas'
import { actionsOf, exportName, type ExportFormat } from '../../../../shared/designExport'
import { t, type MessageKey } from '../../../../shared/i18n'
import { Copy, Download, FolderOpen, Link, MoreHorizontal } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { OpenWithItems } from '@/components/ui/open-with'
import { copy, copyPath, designPath, download } from './exportActions'

/** A format's name in a menu. */
const FORMAT_LABEL: Record<ExportFormat, MessageKey> = {
  file: 'canvas.export.format.file',
  png1: 'canvas.export.format.png1',
  png2: 'canvas.export.format.png2',
  png3: 'canvas.export.format.png3',
  'page-png': 'canvas.export.format.pagePng',
  pdf: 'canvas.export.format.pdf',
  'tokens-json': 'canvas.export.format.tokensJson',
  'tokens-css': 'canvas.export.format.tokensCss',
  'diagram-svg': 'canvas.export.format.diagramSvg',
  'diagram-png': 'canvas.export.format.diagramPng',
}

/** What « Copier » says it copies, by kind. */
const copyLabel = (f: CanvasFrame): string => (f.kind === 'tokens' ? t('canvas.export.copyCss') : f.kind === 'markdown' ? t('canvas.export.copyText') : t('canvas.export.copyImage'))

/** Stops a gesture in the bar reaching the canvas (its pan, its choice, its keys) — menus included, React bubbling through their portal. */
const stop = (e: React.SyntheticEvent): void => e.stopPropagation()

/**
 * The bar of an item (Theo, 2026-11-23, « pour nous devs »), on its label, shown under the pointer or chosen: its file
 * name when its title is another, « Copier » (its picture — an image, the page or the drawing rendered — or its text,
 * to paste in Figma, Slack or a ticket), download — at once when its kind has one format, else a menu of them, each
 * with the name it will be saved under —, and ⋯: « Afficher dans le Finder », the editor, « Copier le chemin ». `shown`:
 * always there (a diagram's flow view, its head), not only under the pointer.
 */
export function FrameActions({ project, slug, frame: f, shown = false }: { project: string; slug: string; frame: CanvasFrame; shown?: boolean }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const { download: formats, copy: copyAs } = actionsOf(f.file, f.kind)
  const name = f.file.split('/').pop()!
  const save = (format: ExportFormat): void => void download(project, slug, f, format)
  return (
    <span className="canvas-actions ml-auto flex shrink-0 items-center gap-0.5" data-open={open || undefined} data-shown={shown || undefined} onPointerDown={stop} onClick={stop} onDoubleClick={stop} onKeyDown={stop}>
      {name !== f.title && <code className="mr-1 truncate font-mono text-xs text-faint">{name}</code>}
      {copyAs && (
        <Tooltip label={copyLabel(f)} side="top">
          <Button variant="quiet" size="xs" onClick={() => void copy(project, slug, f)}>
            <Copy />
            {t('canvas.export.copy')}
          </Button>
        </Tooltip>
      )}
      {formats.length === 1 ? (
        <Tooltip label={t('canvas.export.downloadAs', { name: exportName(f.file, formats[0]) })} side="top">
          <Button variant="quiet" size="icon-xs" aria-label={t('canvas.export.download')} onClick={() => save(formats[0])}>
            <Download />
          </Button>
        </Tooltip>
      ) : (
        <DropdownMenu onOpenChange={setOpen}>
          <Tooltip label={t('canvas.export.download')} side="top">
            <DropdownMenuTrigger asChild>
              <Button variant="quiet" size="icon-xs" aria-label={t('canvas.export.download')}>
                <Download />
              </Button>
            </DropdownMenuTrigger>
          </Tooltip>
          <DropdownMenuContent align="end" className="min-w-56">
            {formats.map((format) => (
              <DropdownMenuItem key={format} onSelect={() => save(format)}>
                <span className="flex-1">{t(FORMAT_LABEL[format])}</span>
                <span className="font-mono text-xs text-faint">{exportName(f.file, format)}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <DropdownMenu onOpenChange={setOpen}>
        <Tooltip label={t('canvas.export.more')} side="top">
          <DropdownMenuTrigger asChild>
            <Button variant="quiet" size="icon-xs" aria-label={t('canvas.export.more')}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuLabel className="max-w-72 truncate font-mono text-xs font-normal text-muted">{f.file}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => window.atelier.designExport.reveal(project, f.file)}>
            <FolderOpen className="size-3.5" />
            {t('canvas.export.reveal')}
          </DropdownMenuItem>
          <OpenWithItems path={designPath(project, f.file)} />
          <DropdownMenuItem onSelect={() => copyPath(project, f.file)}>
            <Link className="size-3.5" />
            {t('canvas.export.copyPath')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  )
}
