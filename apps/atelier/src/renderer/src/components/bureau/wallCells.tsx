import { useEffect, useRef } from 'react'

/** A cell and its gap, in CSS pixels: 10 px rounded squares, 3 px apart. */
const CELL = 10
const STEP = 13
/** Frames per second: the drift is slow, 15 is plenty. */
const FPS = 15
/** While an agent works, the field brightens a little every 2.4 s. */
const PULSE = 2400

/**
 * The Jarvis skin's wallpaper, « Cases vivantes »: small rounded cells barely lit, drifting slowly, over the scene's two
 * glows (bureau.css, `data-wall='cases'`). Cheap by construction: the canvas holds one pixel per cell (a hundred by
 * seventy, not millions), scaled up by the compositor without smoothing and cut into rounded squares by a static CSS
 * mask; it redraws 15 times a second, stops while the window is hidden, and stays still when the Mac asks for less
 * motion.
 */
export function WallCells({ working }: { working: boolean }): React.JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null)
  const busy = useRef(working)
  busy.current = working

  useEffect(() => {
    const c = canvas.current
    const g = c?.getContext('2d')
    if (!c || !g) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    let cols = 0
    let rows = 0
    let seed = new Float32Array(0)
    let image: ImageData | null = null
    let timer = 0
    let frame = 0

    const size = (): void => {
      const box = c.parentElement?.getBoundingClientRect()
      if (!box) return
      const nc = Math.ceil(box.width / STEP)
      const nr = Math.ceil(box.height / STEP)
      if (nc === cols && nr === rows) return
      cols = nc
      rows = nr
      c.width = cols
      c.height = rows
      c.style.width = `${cols * STEP}px`
      c.style.height = `${rows * STEP}px`
      seed = Float32Array.from({ length: cols * rows }, () => Math.random() * 40)
      image = g.createImageData(cols, rows)
      for (let i = 0; i < cols * rows; i++) {
        image.data[i * 4] = 235
        image.data[i * 4 + 1] = 238
        image.data[i * 4 + 2] = 245
      }
    }

    const draw = (t: number): void => {
      if (!image) return
      const pulse = busy.current && !still.matches ? Math.max(0, Math.sin((t / PULSE) * Math.PI * 2)) ** 3 * 0.035 : 0
      const d = image.data
      const k = t / 5200
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x
          const n = 0.5 + 0.5 * Math.sin(k + seed[i] + x * 0.12 - y * 0.08)
          d[i * 4 + 3] = (0.018 + n * n * 0.055 + pulse) * 255
        }
      }
      g.putImageData(image, 0, 0)
    }

    const tick = (): void => {
      frame = requestAnimationFrame((t) => {
        draw(t)
        if (!still.matches && document.visibilityState === 'visible') timer = window.setTimeout(tick, 1000 / FPS)
      })
    }
    const stop = (): void => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
    const restart = (): void => {
      stop()
      if (document.visibilityState === 'visible') tick()
    }

    size()
    restart()
    const observer = new ResizeObserver(() => {
      size()
      draw(performance.now())
    })
    if (c.parentElement) observer.observe(c.parentElement)
    document.addEventListener('visibilitychange', restart)
    still.addEventListener('change', restart)
    return () => {
      stop()
      observer.disconnect()
      document.removeEventListener('visibilitychange', restart)
      still.removeEventListener('change', restart)
    }
  }, [])

  return (
    <div className="bureau-cases pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <canvas
        ref={canvas}
        className="block [image-rendering:pixelated]"
        style={{
          maskImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${STEP}' height='${STEP}'%3E%3Crect width='${CELL}' height='${CELL}' rx='0'/%3E%3C/svg%3E")`,
          maskSize: `${STEP}px ${STEP}px`,
        }}
      />
    </div>
  )
}
