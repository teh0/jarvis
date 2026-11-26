// One frame of the design canvas: its title above it, what it holds, its note under it.
import { memo } from 'react'
import { cn } from 'cn'
import type { CanvasFrame as Frame } from '../../../../shared/canvas'
import { t } from '../../../../shared/i18n'
import { Prose } from '@/components/content/prose'
import { Pressable } from '@/components/ui/pressable'
import { Button } from '@/components/ui/button'
import { ImageIcon, Smartphone } from '@/components/ui/icons'
import { FlowThumb } from '@/components/flow/flowDrawing'
import { FrameActions } from './frameActions'

/**
 * A page shows as its picture (`snapshot`) — light enough for thirty at once — and, when the camera rests close on it
 * or it is chosen (`live`), as the page itself over its picture; the picture stays under it, so nothing flashes while
 * the page loads, and it is what shows while the canvas moves. An image, a video, a note are drawn as they are; a
 * diagram from its Mermaid source, fitted to the frame. An entry of the app's gallery shows its capture, a thumbnail of
 * the code — not taken yet, a frame that says so with the action that takes it —; a click opens it live. Under the
 * pointer or chosen, its label carries its actions (frameActions.tsx): copy, download, ⋯.
 */
export const CanvasFrame = memo(function CanvasFrame({
  frame: f,
  project,
  slug,
  url,
  snapshot,
  live,
  note,
  selected,
  marked = false,
  onChoose,
  onCapture,
}: {
  frame: Frame
  /** its project's folder, to take it out */
  project: string
  /** its project's, to read a diagram */
  slug: string
  url: string
  /** its picture's address; undefined while it is drawn, null when it can't be */
  snapshot: string | null | undefined
  live: boolean
  /** a note's text */
  note?: string
  selected: boolean
  /** asked about elsewhere (a question): ringed in the accent */
  marked?: boolean
  onChoose: (f: Frame) => void
  /** an entry's capture asked for */
  onCapture?: (f: Frame) => void
}): React.JSX.Element {
  return (
    <div
      data-frame={f.id}
      data-selected={selected || undefined}
      className={cn('absolute bg-surface-high', selected ? 'outline-solid outline-focus' : marked && 'outline-solid outline-accent')}
      style={{ left: f.x, top: f.y, width: f.width, height: f.height, outlineWidth: selected || marked ? `calc(${selected ? 2 : 3}px * var(--inv))` : undefined, outlineOffset: marked && !selected ? 'calc(6px * var(--inv))' : undefined }}
    >
      <div className="canvas-label flex items-end gap-2" style={{ width: `calc(${f.width}px * var(--z))` }}>
        <Pressable className={cn('flex min-w-0 items-center gap-1 truncate text-xs whitespace-nowrap', selected ? 'text-strong' : 'text-muted hover:text-default')} title={f.entry ? `${t('canvas.gallery.openLive')} · ${f.entry}` : f.file} onClick={() => onChoose(f)}>
          {f.entry && <Smartphone aria-hidden className="size-3 shrink-0" />}
          <span className="truncate">{f.title}</span>
        </Pressable>
        {!f.missing && <FrameActions project={project} slug={slug} frame={f} />}
      </div>
      <div className="absolute inset-0 overflow-hidden">{f.entry && f.missing ? notCaptured(f, onCapture) : <FrameBody frame={f} slug={slug} url={url} snapshot={snapshot} live={live} note={note} />}</div>
      {f.note && (
        <p className="canvas-note text-xs text-subtle" style={{ width: `calc(${f.width}px * var(--z))` }}>
          {f.note}
        </p>
      )}
    </div>
  )
})

/** An entry whose capture isn't taken yet: said, with the action that takes it; the frame still opens it live. */
function notCaptured(f: Frame, onCapture?: (f: Frame) => void): React.ReactNode {
  return (
    <div className={cn('flex h-full flex-col items-center justify-center gap-3 border border-dashed border-normal p-4 text-center', f.mode === 'dark' ? 'bg-base-lowest' : 'bg-surface-high')}>
      <span className="text-sm text-muted">{t('canvas.gallery.notCaptured')}</span>
      <code className="font-mono text-xs break-all text-faint">{f.entry}</code>
      {onCapture && (
        <Button variant="secondary" size="sm" onClick={() => onCapture(f)}>
          <ImageIcon />
          {t('canvas.gallery.capture')}
        </Button>
      )}
    </div>
  )
}

/**
 * What a frame holds, at the frame's own size: the canvas's one drawing of a design file, reused wherever one is shown
 * (a question's pictures, question/visuals.tsx).
 */
export function FrameBody({ frame: f, slug, url, snapshot, live, note }: { frame: Frame; slug: string; url: string; snapshot: string | null | undefined; live: boolean; note?: string }): React.ReactNode {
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
