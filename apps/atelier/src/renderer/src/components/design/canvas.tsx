import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Maximize2, Minus, Plus } from '@/components/design/icons'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'

type View = { zoom: number; x: number; y: number }

const MIN = 0.3
const MAX = 2
const PAD = 32
/** The smallest zoom it opens at. */
const READABLE = 0.75
/** A tall drawing in a wide room opens a little bigger than its size, to be read from afar. */
const ROOMY = 1.3

/**
 * A board to move around in, the way Figma shows a frame (Theo, 2026-10-14): what it holds keeps
 * its size whatever the window — nothing squeezes —, and one moves inside it. Drag or scroll to
 * pan, pinch or ⌘ + scroll to zoom; « Ajuster » brings the drawing back into view. It opens fitted
 * (never under 75 %), and follows the window's size until the person moves it. A tall drawing, read
 * top to bottom, fits its width only (a little bigger than its size when there's room) and opens on its
 * top: one scrolls down it.
 */
export function Canvas({
  width,
  height,
  children,
  className,
  tall = false,
}: {
  /** the drawing's own size, in pixels */
  width: number
  height: number
  /** read top to bottom: fitted to the width, opened on its top */
  tall?: boolean
  children: React.ReactNode
  className?: string
}): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>({ zoom: 1, x: PAD, y: PAD })
  // Moved by the person: a resize no longer refits it.
  const moved = useRef(false)
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null)

  const fit = (): void => {
    const el = box.current
    if (!el) return
    // Fitted, but never so small it can't be read: past that, it opens on its start and one moves.
    const fits = [(el.clientWidth - 2 * PAD) / width, ...(tall ? [] : [(el.clientHeight - 2 * PAD) / height])]
    const z = Math.max(READABLE, Math.min(tall ? ROOMY : 1, ...fits))
    const centered = (room: number, size: number): number => (size * z <= room - 2 * PAD ? (room - size * z) / 2 : PAD)
    setView({ zoom: z, x: centered(el.clientWidth, width), y: tall ? PAD : centered(el.clientHeight, height) })
  }

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      if (!moved.current) fit()
    })
    ro.observe(el)
    fit()
    return () => ro.disconnect()
  }, [width, height, tall])

  // The wheel, held by hand: React's onWheel is passive and couldn't stop the page from scrolling.
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault()
      moved.current = true
      const r = el.getBoundingClientRect()
      setView((v) => {
        if (e.ctrlKey || e.metaKey) {
          // Pinch, or ⌘ + scroll: zoom around the pointer.
          const zoom = Math.min(MAX, Math.max(MIN, v.zoom * Math.exp(-e.deltaY / 400)))
          const px = e.clientX - r.left
          const py = e.clientY - r.top
          return { zoom, x: px - ((px - v.x) * zoom) / v.zoom, y: py - ((py - v.y) * zoom) / v.zoom }
        }
        return { ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const zoomBy = (f: number): void => {
    const el = box.current
    if (!el) return
    moved.current = true
    const cx = el.clientWidth / 2
    const cy = el.clientHeight / 2
    setView((v) => {
      const zoom = Math.min(MAX, Math.max(MIN, v.zoom * f))
      return { zoom, x: cx - ((cx - v.x) * zoom) / v.zoom, y: cy - ((cy - v.y) * zoom) / v.zoom }
    })
  }

  return (
    <div
      ref={box}
      className={cn('relative cursor-grab overflow-hidden select-none active:cursor-grabbing', className)}
      // A dotted board, like a design tool's: the eye knows it can move.
      style={{
        backgroundImage: 'radial-gradient(circle, color-mix(in oklab, var(--foreground) 14%, transparent) 1px, transparent 1px)',
        backgroundSize: `${20 * view.zoom}px ${20 * view.zoom}px`,
        backgroundPosition: `${view.x}px ${view.y}px`,
      }}
      onPointerDown={(e) => {
        // A button or a link inside keeps its click.
        if ((e.target as HTMLElement).closest('button, a')) return
        drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        moved.current = true
        setView((v) => ({ ...v, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y }))
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}
      >
        {children}
      </div>
      <div className="absolute right-3 bottom-3 flex items-center gap-0.5 rounded-md border bg-surface-raised p-0.5 shadow-sm">
        <Button variant="ghost" size="icon" className="size-6" onClick={() => zoomBy(1 / 1.2)} aria-label={t('canvas.zoomOut')}>
          <Minus className="size-3" />
        </Button>
        <span className="w-10 text-center font-mono text-caption tabular-nums text-muted-foreground">{Math.round(view.zoom * 100)} %</span>
        <Button variant="ghost" size="icon" className="size-6" onClick={() => zoomBy(1.2)} aria-label={t('canvas.zoomIn')}>
          <Plus className="size-3" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 gap-1 px-2 text-small"
          onClick={() => {
            moved.current = false
            fit()
          }}
        >
          <Maximize2 className="size-3" />
          {t('canvas.fit')}
        </Button>
      </div>
    </div>
  )
}
