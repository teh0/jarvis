// The gestures of a spatial view (the design canvas, a flow): they move the camera (camera.ts), and the camera writes
// one CSS transform on the world — no React render while it moves.
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { fitTo, wheelZoom, zoomAt, type Box, type Camera } from './camera'
import './canvas.css'

/** Where each view was left, by its key, for this launch: coming back to one lands where the person was. */
const CAMERAS = new Map<string, Camera>()
/** How long the camera must be still before it is said to rest. */
const REST = 160
const reduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

type Options = {
  /** the view's place, to come back to */
  key: string
  /** all there is to see: shown whole the first time */
  bounds: Box | null
  /** at each frame the camera moved: what the view writes besides the transform */
  onPaint?: (c: Camera) => void
  /** once the camera has been still a moment */
  onRest?: (c: Camera) => void
  /** ⌘0: all in view (a flow), or the true size (the canvas) */
  metaZero?: 'fit' | 'actual'
  /** false: shown whole each time it opens, never where it was left */
  remember?: boolean
}

/**
 * A trackpad's two fingers pan, its pinch — or ⌘ and the wheel — zooms around the pointer; a drag anywhere pans (space
 * or the middle button too); a click that didn't move stays a click. Keys: ⇧1 all in view, + and − zoom, ⌘0.
 */
export function useCamera({ key, bounds, onPaint, onRest, metaZero = 'actual', remember = true }: Options) {
  const root = useRef<HTMLDivElement | null>(null)
  const world = useRef<HTMLDivElement | null>(null)
  const cam = useRef<Camera>((remember && CAMERAS.get(key)) || { x: 0, y: 0, z: 1 })
  const view = useRef({ width: 0, height: 0 })
  const hooks = useRef({ onPaint, onRest })
  hooks.current = { onPaint, onRest }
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
    hooks.current.onPaint?.(c)
  }, [])

  const rest = useCallback(() => {
    root.current?.classList.remove('canvas-moving')
    if (remember) CAMERAS.set(key, cam.current)
    hooks.current.onRest?.(cam.current)
  }, [key, remember])

  /** The camera moved: drawn at the next frame of the screen, at rest a moment after. */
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

  const show = useCallback((box: Box | null, most = 1, pad = 80) => box && fly(fitTo(box, view.current, pad, most)), [fly])
  const zoomBy = useCallback((factor: number) => fly(zoomAt(cam.current, factor, view.current.width / 2, view.current.height / 2)), [fly])

  // The view's size followed; the first time a view shows, all of it in view.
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
  const placed = useRef(remember && CAMERAS.has(key))
  useLayoutEffect(() => {
    if (!placed.current && bounds && view.current.width > 0) {
      placed.current = true
      move(fitTo(bounds, view.current, 80, 1))
    } else move(cam.current)
  }, [bounds, move])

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
  /** The keys every spatial view knows; false for one it leaves to its view. */
  const onKey = (e: React.KeyboardEvent): boolean => {
    if (e.key === ' ') {
      space.current = true
      root.current?.classList.add('canvas-grab')
    } else if (e.key === '!' || (e.shiftKey && e.code === 'Digit1')) show(bounds)
    else if (e.key === '+' || e.key === '=') zoomBy(1.5)
    else if (e.key === '-') zoomBy(1 / 1.5)
    else if (e.key === '0' && (e.metaKey || e.ctrlKey))
      metaZero === 'fit' ? show(bounds) : fly(zoomAt(cam.current, 1 / cam.current.z, view.current.width / 2, view.current.height / 2))
    else return false
    e.preventDefault()
    return true
  }
  const onKeyUp = (e: React.KeyboardEvent): void => {
    if (e.key !== ' ') return
    space.current = false
    root.current?.classList.remove('canvas-grab')
  }

  return {
    root,
    world,
    cam,
    view,
    move,
    fly,
    show,
    zoomBy,
    onKey,
    /** a drag just ended: the click that follows is not one */
    dragged,
    gestures: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onClickCapture: (e: React.MouseEvent) => dragged.current && e.stopPropagation(),
      onKeyUp,
    },
  }
}
