// The design canvas: every frame a session put in `.jarvis/design/`, on one surface the person moves through.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { boundsOf, frameUrl, type CanvasFrame as Frame, type CanvasSection, type DesignCanvas } from '../../../../shared/canvas'
import { GAP } from '../../../../shared/canvasLayout'
import { t } from '../../../../shared/i18n'
import { Layers, ZoomFit, ZoomIn, ZoomOut } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { fitTo, pickLive, wheelZoom, zoomAt, type Box, type Camera } from './camera'
import { CanvasFrame } from './canvasFrame'
import { useSnapshots } from './useSnapshots'
import './canvas.css'

/** Where each project's canvases were left, one per deliverable, for this launch: coming back to one lands where the person was. */
const CAMERAS = new Map<string, Camera>()
/** How long the camera must be still before live pages come back. */
const REST = 160
const reduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The person's gestures move the camera (camera.ts), and the camera writes one CSS transform on the world: no React
 * render while it moves. A trackpad's two fingers pan, its pinch — or ⌘ and the wheel — zooms around the pointer; a
 * drag anywhere pans (space or the middle button too). A click on a frame chooses it and opens it beside, where it is
 * interactive; a double click comes close to it; a section's title brings the whole section in view.
 */
export function CanvasView({ slug, room, canvas, onOpen }: { slug: string; room: string; canvas: DesignCanvas; onOpen: (f: Frame) => void }): React.JSX.Element {
  const where = `${slug}#${room}`
  const root = useRef<HTMLDivElement | null>(null)
  const world = useRef<HTMLDivElement | null>(null)
  const zoomText = useRef<HTMLSpanElement | null>(null)
  const cam = useRef<Camera>(CAMERAS.get(where) ?? { x: 0, y: 0, z: 1 })
  const view = useRef({ width: 0, height: 0 })
  const [live, setLive] = useState<string[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const frames = useMemo(() => canvas.sections.flatMap((s) => s.frames), [canvas])
  const bounds = useMemo(() => boundsOf(canvas.sections), [canvas])
  const shots = useSnapshots(slug, frames)

  const latest = useRef({ frames, selected })
  latest.current = { frames, selected }
  const frame = useRef(0)
  const resting = useRef<number | undefined>(undefined)
  const flight = useRef(0)

  const paint = useCallback(() => {
    frame.current = 0
    const c = cam.current
    const w = world.current
    if (!w) return
    w.style.transform = `translate3d(${c.x}px, ${c.y}px, 0) scale(${c.z})`
    w.style.setProperty('--z', String(c.z))
    w.style.setProperty('--inv', String(1 / c.z))
    root.current?.classList.toggle('canvas-far', c.z < 0.15)
    if (zoomText.current) zoomText.current.textContent = `${Math.round(c.z * 100)} %`
  }, [])

  const rest = useCallback(() => {
    root.current?.classList.remove('canvas-moving')
    CAMERAS.set(where, cam.current)
    const { frames: all, selected: chosen } = latest.current
    const next = pickLive(all.filter((f) => (f.kind === 'html' || f.kind === 'tokens') && !f.missing), cam.current, view.current, chosen)
    setLive((was) => (was.length === next.length && was.every((id, i) => id === next[i]) ? was : next))
  }, [where])

  /** The camera moved: drawn at the next frame of the screen, the live pages back once it rests. */
  const move = useCallback(
    (next: Camera) => {
      cam.current = next
      root.current?.classList.add('canvas-moving')
      if (!frame.current) frame.current = requestAnimationFrame(paint)
      clearTimeout(resting.current)
      resting.current = window.setTimeout(rest, REST)
    },
    [paint, rest],
  )

  /** Flown to a camera in 280 ms, eased; at once if the Mac asks for less motion. */
  const fly = useCallback(
    (to: Camera) => {
      cancelAnimationFrame(flight.current)
      const from = cam.current
      if (reduced()) return move(to)
      const start = performance.now()
      const step = (now: number): void => {
        const k = Math.min(1, (now - start) / 280)
        const e = 1 - (1 - k) ** 3
        // The zoom eased in its logarithm, so a far jump doesn't rush through the close zooms.
        const z = Math.exp(Math.log(from.z) + (Math.log(to.z) - Math.log(from.z)) * e)
        const p = (a: number, b: number): number => a + (b - a) * e
        move({ x: p(from.x, to.x), y: p(from.y, to.y), z })
        if (k < 1) flight.current = requestAnimationFrame(step)
      }
      flight.current = requestAnimationFrame(step)
    },
    [move],
  )

  const show = useCallback((box: Box | null, most = 1) => box && fly(fitTo(box, view.current, 80, most)), [fly])
  const zoomBy = useCallback((factor: number) => fly(zoomAt(cam.current, factor, view.current.width / 2, view.current.height / 2)), [fly])

  // The view's size followed; the first time a canvas shows, all of it in view.
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const measure = (): void => {
      view.current = { width: el.clientWidth, height: el.clientHeight }
    }
    measure()
    const ro = new ResizeObserver(() => {
      measure()
      move(cam.current)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [move])
  const placed = useRef(CAMERAS.has(where))
  useLayoutEffect(() => {
    if (!placed.current && bounds && view.current.width > 0) {
      placed.current = true
      move(fitTo(bounds, view.current, 80, 1))
    } else move(cam.current)
  }, [bounds, move])
  // A change of choice or of the frames brings the live pages up to date.
  useEffect(() => rest(), [selected, frames, rest])

  // The wheel: pinch or ⌘ zooms around the pointer, the rest pans. Not passive, so the page itself never scrolls.
  useEffect(() => {
    const el = root.current
    if (!el) return
    const wheel = (e: WheelEvent): void => {
      e.preventDefault()
      cancelAnimationFrame(flight.current)
      const unit = e.deltaMode === 1 ? 16 : 1
      const r = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) move(zoomAt(cam.current, wheelZoom(e.deltaY * unit), e.clientX - r.left, e.clientY - r.top))
      else move({ ...cam.current, x: cam.current.x - e.deltaX * unit, y: cam.current.y - e.deltaY * unit })
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [move])

  // A drag pans: from anywhere with the left button, or the middle one; a click that didn't move stays a click.
  const drag = useRef<{ x: number; y: number; from: Camera; moved: boolean } | null>(null)
  const dragged = useRef(false)
  const space = useRef(false)
  const onPointerDown = (e: React.PointerEvent): void => {
    if (e.button !== 0 && e.button !== 1) return
    if (e.button === 1) e.preventDefault()
    cancelAnimationFrame(flight.current)
    root.current?.focus({ preventScroll: true })
    drag.current = { x: e.clientX, y: e.clientY, from: cam.current, moved: false }
    dragged.current = false
  }
  const onPointerMove = (e: React.PointerEvent): void => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) < 4 && !space.current) return
    if (!d.moved) {
      d.moved = true
      root.current?.setPointerCapture(e.pointerId)
      root.current?.classList.add('canvas-dragging')
    }
    move({ ...d.from, x: d.from.x + dx, y: d.from.y + dy })
  }
  const onPointerUp = (e: React.PointerEvent): void => {
    dragged.current = drag.current?.moved ?? false
    drag.current = null
    root.current?.classList.remove('canvas-dragging')
    if (root.current?.hasPointerCapture(e.pointerId)) root.current.releasePointerCapture(e.pointerId)
  }

  const choose = useCallback(
    (f: Frame) => {
      setSelected(f.id)
      onOpen(f)
    },
    [onOpen],
  )
  const frameAt = (target: EventTarget): Frame | undefined => {
    const id = (target as HTMLElement).closest?.('[data-frame]')?.getAttribute('data-frame')
    return id ? frames.find((f) => f.id === id) : undefined
  }
  const onClick = (e: React.MouseEvent): void => {
    if (dragged.current || (e.target as HTMLElement).closest('button')) return
    const f = frameAt(e.target)
    if (f) choose(f)
    else setSelected(null)
  }
  const onDoubleClick = (e: React.MouseEvent): void => {
    const f = frameAt(e.target)
    if (f) show(f, 2)
  }
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === ' ') {
      space.current = true
      root.current?.classList.add('canvas-grab')
      e.preventDefault()
    } else if (e.key === '!' || (e.shiftKey && e.code === 'Digit1')) show(bounds)
    else if (e.key === '@' || (e.shiftKey && e.code === 'Digit2')) show(frames.find((f) => f.id === selected) ?? null, 2)
    else if (e.key === '+' || e.key === '=') zoomBy(1.5)
    else if (e.key === '-') zoomBy(1 / 1.5)
    else if (e.key === '0' && (e.metaKey || e.ctrlKey)) fly(zoomAt(cam.current, 1 / cam.current.z, view.current.width / 2, view.current.height / 2))
    else if (e.key === 'Escape') setSelected(null)
    else return
    e.preventDefault()
  }
  const onKeyUp = (e: React.KeyboardEvent): void => {
    if (e.key !== ' ') return
    space.current = false
    root.current?.classList.remove('canvas-grab')
  }

  const titled = canvas.sections.filter((s) => s.title)
  return (
    <div
      ref={root}
      tabIndex={0}
      className="relative min-h-0 flex-1 touch-none overflow-hidden bg-base-lowest outline-none select-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={(e) => dragged.current && e.stopPropagation()}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
    >
      <div ref={world} className="canvas-world">
        {canvas.sections.map((s, i) => s.title && <SectionTitle key={`${i}:${s.title}`} section={s} onShow={() => show(s)} />)}
        {frames.map((f) => (
          <CanvasFrame key={f.id} frame={f} url={frameUrl(slug, f)} snapshot={shots[f.id]} live={live.includes(f.id)} note={canvas.notes[f.file]} selected={selected === f.id} onChoose={choose} />
        ))}
      </div>
      <div className="absolute right-3 bottom-3 flex items-center gap-0.5 rounded-control border border-subtle bg-surface-high p-1 shadow-float">
        <Button variant="quiet" size="icon-sm" title={t('canvas.zoomOut')} aria-label={t('canvas.zoomOut')} onClick={() => zoomBy(1 / 1.5)}>
          <ZoomOut />
        </Button>
        <span ref={zoomText} className="w-12 text-center font-mono text-xs text-muted tabular-nums" />
        <Button variant="quiet" size="icon-sm" title={t('canvas.zoomIn')} aria-label={t('canvas.zoomIn')} onClick={() => zoomBy(1.5)}>
          <ZoomIn />
        </Button>
        <Button variant="quiet" size="icon-sm" title={`${t('canvas.fit')} (⇧1)`} aria-label={t('canvas.fit')} onClick={() => show(bounds)}>
          <ZoomFit />
        </Button>
        {titled.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="quiet" size="icon-sm" title={t('canvas.sections')} aria-label={t('canvas.sections')}>
                <Layers />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top">
              {titled.map((s, i) => (
                <DropdownMenuItem key={`${i}:${s.title}`} onSelect={() => show(s)}>
                  {s.title}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  )
}

/** A section's name, large, above its frames, at its size on screen; a click brings the section in view. */
function SectionTitle({ section: s, onShow }: { section: CanvasSection; onShow: () => void }): React.JSX.Element {
  return (
    <div className="absolute" style={{ left: s.x, top: s.y + GAP.title }}>
      <div className="canvas-section flex w-max max-w-xl flex-col gap-0.5">
        <Pressable className="text-left text-lg font-semibold text-strong hover:text-default" onClick={onShow}>
          {s.title}
        </Pressable>
        {s.note && <p className="text-sm text-muted">{s.note}</p>}
      </div>
    </div>
  )
}
