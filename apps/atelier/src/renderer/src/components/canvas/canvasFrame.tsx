// One frame of the design canvas: its title above it, what it holds, its note under it.
import { memo } from 'react'
import { cn } from 'cn'
import type { CanvasFrame as Frame } from '../../../../shared/canvas'
import { t } from '../../../../shared/i18n'
import { Prose } from '@/components/content/prose'
import { Pressable } from '@/components/ui/pressable'
import { FlowThumb } from '@/components/flow/flowDrawing'

/**
 * A page shows as its picture (`snapshot`) — light enough for thirty at once — and, when the camera rests close on it
 * or it is chosen (`live`), as the page itself over its picture; the picture stays under it, so nothing flashes while
 * the page loads, and it is what shows while the canvas moves. An image, a video, a note are drawn as they are; a
 * diagram from its Mermaid source, fitted to the frame.
 */
export const CanvasFrame = memo(function CanvasFrame({
  frame: f,
  slug,
  url,
  snapshot,
  live,
  note,
  selected,
  onChoose,
}: {
  frame: Frame
  /** its project's, to read a diagram */
  slug: string
  url: string
  /** its picture's address; undefined while it is drawn, null when it can't be */
  snapshot: string | null | undefined
  live: boolean
  /** a note's text */
  note?: string
  selected: boolean
  onChoose: (f: Frame) => void
}): React.JSX.Element {
  return (
    <div
      data-frame={f.id}
      className={cn('absolute bg-surface-high', selected && 'outline-solid outline-focus')}
      style={{ left: f.x, top: f.y, width: f.width, height: f.height, outlineWidth: selected ? 'calc(2px * var(--inv))' : undefined }}
    >
      <div className="canvas-label flex items-end" style={{ maxWidth: `calc(${f.width}px * var(--z))` }}>
        <Pressable className={cn('truncate text-xs whitespace-nowrap', selected ? 'text-strong' : 'text-muted hover:text-default')} title={f.file} onClick={() => onChoose(f)}>
          {f.title}
        </Pressable>
      </div>
      <div className="absolute inset-0 overflow-hidden">{body(f, slug, url, snapshot, live, note)}</div>
      {f.note && (
        <p className="canvas-note text-xs text-subtle" style={{ width: `calc(${f.width}px * var(--z))` }}>
          {f.note}
        </p>
      )}
    </div>
  )
})

function body(f: Frame, slug: string, url: string, snapshot: string | null | undefined, live: boolean, note?: string): React.ReactNode {
  if (f.missing)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-1 border border-dashed border-normal p-4 text-center">
        <span className="text-sm text-muted">{t('canvas.missing')}</span>
        <code className="font-mono text-xs text-faint">{f.file}</code>
      </div>
    )
  switch (f.kind) {
    case 'image':
      return <img src={url} alt={f.title} draggable={false} decoding="async" className="h-full w-full object-cover" />
    case 'video':
      return <video src={url} muted loop playsInline autoPlay preload="metadata" className="h-full w-full object-cover" />
    case 'diagram':
      return <FlowThumb slug={slug} file={f.file} stamp={f.stamp} />
    case 'markdown':
      return (
        <div className="h-full bg-surface-higher px-8 py-7">
          <Prose text={note ?? ''} wrapped />
        </div>
      )
    default:
      return (
        <>
          {snapshot && <img src={snapshot} alt={f.title} draggable={false} decoding="async" className="h-full w-full" />}
          {live && <iframe src={url} title={f.title} tabIndex={-1} className="canvas-live" style={{ width: f.width, height: f.height }} sandbox="allow-scripts allow-same-origin" />}
        </>
      )
  }
}
